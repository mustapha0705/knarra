import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ProjectApiError, saveProject } from '../projects/api'
import { toSaveRequest } from './persistence'
import type { EditorProject } from './types'

export type SaveStatus = 'saved' | 'saving' | 'failed' | 'stale'

export const SAVE_LABELS: Record<SaveStatus, string> = {
  saved: 'Saved',
  saving: 'Saving…',
  failed: 'Not saved',
  stale: 'Not saved',
}

/** The request without its revision: two equal keys mean nothing changed. */
export const contentKey = (project: EditorProject) =>
  JSON.stringify({ ...toSaveRequest(project, 1), expectedRevision: 0 })

type Phase = 'idle' | 'saving' | 'failed' | 'stale'

type Options = {
  projectId: string
  project: EditorProject
  /** The revision the editor was opened at. */
  initialRevision: number
  /** Called once per failed save with a message that is safe to show. */
  onError: (message: string) => void
  delayMs?: number
}

/**
 * Saves the project a short while after it stops changing (KNAR-402).
 *
 * Any change counts, including undo, redo, and metadata that arrives after an
 * import. One save runs at a time; changes made during a save are saved after
 * it, based on the revision it returned. If the backend refuses a save because
 * the project changed elsewhere (409), autosave stops for good: continuing
 * would either fail forever or overwrite someone else's work.
 */
export function useAutosave({ projectId, project, initialRevision, onError, delayMs = 1200 }: Options) {
  // The state the editor opened with is already saved.
  const [openedKey] = useState(() => contentKey(project))
  const [savedKey, setSavedKey] = useState(openedKey)
  const [phase, setPhase] = useState<Phase>('idle')

  const key = useMemo(() => contentKey(project), [project])

  const revision = useRef(initialRevision)
  const latest = useRef({ project, key })
  const lastSaved = useRef(openedKey)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const inFlight = useRef<Promise<boolean> | null>(null)
  const stale = useRef(false)
  const reportError = useRef(onError)

  useEffect(() => {
    reportError.current = onError
  }, [onError])

  useEffect(() => {
    latest.current = { project, key }
  }, [project, key])

  const save = useCallback(
    async function run(): Promise<boolean> {
      if (stale.current) return false
      if (inFlight.current) {
        await inFlight.current
        return run()
      }

      const { project: snapshot, key: snapshotKey } = latest.current
      if (snapshotKey === lastSaved.current) {
        setPhase('idle')
        return true
      }

      setPhase('saving')
      const attempt = (async () => {
        try {
          const saved = await saveProject(projectId, toSaveRequest(snapshot, revision.current))
          revision.current = saved.revision
          lastSaved.current = snapshotKey
          setSavedKey(snapshotKey)
          return true
        } catch (error) {
          if (error instanceof ProjectApiError && error.stale) {
            stale.current = true
            setPhase('stale')
            reportError.current(
              'This project was changed in another tab or window. Reload the page to see the latest version; changes made here since then were not saved.',
            )
          } else {
            setPhase('failed')
            reportError.current(
              error instanceof ProjectApiError ? `Not saved: ${error.message}` : 'Not saved. Check the Knarra server.',
            )
          }
          return false
        } finally {
          inFlight.current = null
        }
      })()

      inFlight.current = attempt
      if (!(await attempt)) return false
      // Saves again if the project changed while this save was running.
      return run()
    },
    [projectId],
  )

  // Debounce: every change restarts the countdown.
  useEffect(() => {
    if (stale.current || key === lastSaved.current) return
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      timer.current = null
      void save()
    }, delayMs)
  }, [key, delayMs, save])

  /** Saves now, without waiting for the countdown. Resolves false if the save failed. */
  const flush = useCallback(async () => {
    if (timer.current) {
      clearTimeout(timer.current)
      timer.current = null
    }
    return save()
  }, [save])

  // Warn before the tab closes with unsaved changes; save what is pending
  // when the editor closes inside the app (for example through Back).
  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!stale.current && latest.current.key !== lastSaved.current) event.preventDefault()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload)
      if (timer.current) {
        clearTimeout(timer.current)
        timer.current = null
        void save()
      }
    }
  }, [save])

  const status: SaveStatus =
    phase === 'stale' || phase === 'saving' || phase === 'failed'
      ? phase
      : key !== savedKey
        ? 'saving'
        : 'saved'

  return { status, label: SAVE_LABELS[status], flush }
}
