import { useEffect, useState } from 'react'
import { useBodySurface } from '../../lib/hooks'
import { ProjectApiError, getProject, type SavedProject } from '../projects/api'
import { ProjectEditor } from './ProjectEditor'
import styles from './Editor.module.css'

type OpenProjectProps = {
  projectId: string
  onHome: () => void
}

type Load = { state: 'loading' } | { state: 'failed'; message: string } | { state: 'ready'; saved: SavedProject }

/**
 * Loads a saved project from the backend, then hands it to the editor. The
 * editor starts from what was saved, so it is only mounted once the project
 * has arrived (KNAR-402).
 */
export function OpenProject({ projectId, onHome }: OpenProjectProps) {
  useBodySurface('editor')
  const [load, setLoad] = useState<Load>({ state: 'loading' })

  useEffect(() => {
    let cancelled = false
    getProject(projectId).then(
      (saved) => {
        if (!cancelled) setLoad({ state: 'ready', saved })
      },
      (error: unknown) => {
        if (cancelled) return
        const message =
          error instanceof ProjectApiError
            ? error.status === 404
              ? 'This project does not exist. It may have been deleted.'
              : error.message
            : 'The project could not be opened.'
        setLoad({ state: 'failed', message })
      },
    )
    return () => {
      cancelled = true
    }
  }, [projectId])

  if (load.state === 'ready') return <ProjectEditor saved={load.saved} onHome={onHome} />

  return (
    <div className={styles.shell}>
      <div className={styles.openState} role="status">
        {load.state === 'loading' ? (
          <p>Opening project…</p>
        ) : (
          <>
            <p>{load.message}</p>
            <button type="button" className={styles.openStateButton} onClick={onHome}>
              Back to projects
            </button>
          </>
        )}
      </div>
    </div>
  )
}
