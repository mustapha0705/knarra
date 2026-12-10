import { useEffect, useMemo, useRef, useState } from 'react'
import { PlayFrameIcon, PlusIcon, SearchIcon } from '../../components/icons'
import { useBodySurface, useDismissOnOutsideClick, useEscapeKey } from '../../lib/hooks'
import { CreateProjectDialog } from './CreateProjectDialog'
import { InfoDialog } from './InfoDialog'
import { ProjectCard } from './ProjectCard'
import { ProjectList } from './ProjectList'
import { RenameProjectDialog } from './RenameProjectDialog'
import { SettingsDialog } from './SettingsDialog'
import { ToastStack } from './ToastStack'
import { WorkspaceHeader } from './WorkspaceHeader'
import { WorkspaceToolbar } from './WorkspaceToolbar'
import { createProject as createBackendProject, deleteProject, listProjects, renameProject, ProjectApiError } from '../projects/api'
import { DEFAULT_SETTINGS, toCard } from './data'
import type { ProjectActionHandlers } from './ProjectActionsMenu'
import { useToasts } from './useToasts'
import type {
  FilterKey,
  InfoDialogKind,
  Project,
  SortKey,
  ViewMode,
  WorkspaceSettings,
} from './types'
import styles from './Workspace.module.css'

type WorkspacePageProps = {
  productName?: string
  defaultView?: ViewMode
  /** Opens a project in the editor. Owned by the router so the URL can change. */
  onOpenProject: (projectId: string) => void
}

/** How long Undo is offered after Trash before the project is deleted on the server. */
const TRASH_UNDO_MS = 6000

const messageOf = (error: unknown, fallback: string) =>
  error instanceof ProjectApiError ? error.message : fallback

export function WorkspacePage({
  productName = 'Knarra',
  defaultView = 'grid',
  onOpenProject,
}: WorkspacePageProps) {
  useBodySurface('workspace')

  const [projects, setProjects] = useState<Project[]>([])
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  /** Projects in trash whose deletion waits for the Undo window to close. */
  const pendingDeletes = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<FilterKey>('All')
  const [sort, setSort] = useState<SortKey>('Last edited')
  const [view, setView] = useState<ViewMode>(defaultView)
  const [settings, setSettings] = useState<WorkspaceSettings>(DEFAULT_SETTINGS)

  const [sortOpen, setSortOpen] = useState(false)
  const [menuFor, setMenuFor] = useState<string | null>(null)
  const [helpOpen, setHelpOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)

  const [createOpen, setCreateOpen] = useState(false)
  const [renameFor, setRenameFor] = useState<Project | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [info, setInfo] = useState<InfoDialogKind | null>(null)

  const { toasts, toast, undo } = useToasts()

  // The project list comes from the backend (KNAR-402).
  useEffect(() => {
    let cancelled = false
    listProjects().then(
      (list) => {
        if (cancelled) return
        setProjects(list.map(toCard))
        setLoaded(true)
      },
      (error: unknown) => {
        if (cancelled) return
        setLoaded(true)
        toast(messageOf(error, 'Could not load your projects.'))
      },
    )
    return () => {
      cancelled = true
    }
  }, [toast])

  // Leaving the page ends the Undo window: delete what is in the trash now.
  useEffect(() => {
    const pending = pendingDeletes.current
    return () => {
      pending.forEach((timer, id) => {
        clearTimeout(timer)
        void deleteProject(id).catch(() => undefined)
      })
      pending.clear()
    }
  }, [])

  const anyPopoverOpen = sortOpen || menuFor !== null || helpOpen || accountOpen

  const closePopovers = () => {
    setSortOpen(false)
    setMenuFor(null)
    setHelpOpen(false)
    setAccountOpen(false)
  }

  useDismissOnOutsideClick(anyPopoverOpen, closePopovers)

  // Escape unwinds one layer at a time, deepest dialog first.
  useEscapeKey(true, () => {
    if (info) return setInfo(null)
    if (settingsOpen) return setSettingsOpen(false)
    if (renameFor) return setRenameFor(null)
    if (createOpen) return setCreateOpen(false)
    if (anyPopoverOpen) closePopovers()
  })

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const matched = projects.filter((project) => {
      if (needle && !project.title.toLowerCase().includes(needle)) return false
      if (filter === 'Drafts') return project.status === 'draft'
      if (filter === 'Rendering') return project.status === 'rendering'
      if (filter === 'Completed') return project.status === 'ready'
      return true
    })
    return matched.sort((a, b) => {
      if (sort === 'Name') return a.title.localeCompare(b.title)
      if (sort === 'Date created') return b.createdAt - a.createdAt
      return b.editedAt - a.editedAt
    })
  }, [projects, query, filter, sort])

  const hasResults = visible.length > 0
  const noProjects = loaded && projects.length === 0

  const openProject = (projectId: string) => {
    closePopovers()
    setCreateOpen(false)
    onOpenProject(projectId)
  }

  /**
   * Trash hides the project at once and deletes it on the server when the
   * Undo window closes, so Undo never has to recreate a deleted project.
   */
  const trashProject = (project: Project) => {
    const index = projects.findIndex((candidate) => candidate.id === project.id)
    if (index === -1) return
    setProjects((current) => current.filter((candidate) => candidate.id !== project.id))
    setMenuFor(null)

    const timer = setTimeout(() => {
      pendingDeletes.current.delete(project.id)
      deleteProject(project.id).catch((error: unknown) => {
        setProjects((current) => (current.some((p) => p.id === project.id) ? current : [project, ...current]))
        toast(messageOf(error, 'The project could not be deleted.'))
      })
    }, TRASH_UNDO_MS)
    pendingDeletes.current.set(project.id, timer)

    toast('Project moved to trash', () => {
      clearTimeout(timer)
      pendingDeletes.current.delete(project.id)
      setProjects((current) => {
        const next = current.slice()
        next.splice(Math.min(index, next.length), 0, project)
        return next
      })
      toast('Project restored')
    })
  }

  const actions: ProjectActionHandlers = {
    onOpen: (project) => openProject(project.id),
    onRename: (project) => {
      setRenameFor(project)
      setMenuFor(null)
    },
    onDuplicate: () => {
      setMenuFor(null)
      toast('Duplicating projects isn’t built yet.')
    },
    onArchive: () => {
      setMenuFor(null)
      toast('Archiving isn’t built yet.')
    },
    onTrash: trashProject,
  }

  // The dialog's aspect ratio is not stored yet: the only render preset is
  // vertical 9:16 (vertical-1080p30).
  const createProject = async (name: string) => {
    if (busy) return
    setBusy(true)
    try {
      const created = await createBackendProject(name)
      setCreateOpen(false)
      openProject(created.id)
    } catch (error) {
      toast(messageOf(error, 'The project could not be created.'))
    } finally {
      setBusy(false)
    }
  }

  const confirmInfo = (kind: InfoDialogKind) => {
    setInfo(null)
    if (kind === 'feedback') toast('Feedback sent')
    if (kind === 'signout') toast('Signed out')
  }

  const openSettings = () => {
    setSettingsOpen(true)
    closePopovers()
  }

  const toggleCardMenu = (id: string) => {
    setMenuFor((current) => (current === id ? null : id))
    setSortOpen(false)
  }

  return (
    <div className={styles.page}>
      <WorkspaceHeader
        productName={productName}
        helpOpen={helpOpen}
        accountOpen={accountOpen}
        onToggleHelp={() => {
          setHelpOpen((open) => !open)
          setAccountOpen(false)
          setMenuFor(null)
          setSortOpen(false)
        }}
        onToggleAccount={() => {
          setAccountOpen((open) => !open)
          setHelpOpen(false)
          setMenuFor(null)
          setSortOpen(false)
        }}
        onGoProjects={closePopovers}
        onOpenSettings={openSettings}
        onShowInfo={(kind) => {
          setInfo(kind)
          closePopovers()
        }}
      />

      <div className={styles.body}>
        <div className={styles.heading}>
          <div className={styles.headingText}>
            <h1 className={styles.title}>Projects</h1>
            <p className={styles.subtitle}>Create a new video or continue where you left off.</p>
          </div>
          <button
            type="button"
            className={styles.primaryButton}
            onClick={() => {
              setCreateOpen(true)
              closePopovers()
            }}
          >
            <PlusIcon size={18} />
            <span>New project</span>
          </button>
        </div>

        <WorkspaceToolbar
          query={query}
          filter={filter}
          sort={sort}
          sortOpen={sortOpen}
          view={view}
          onQueryChange={setQuery}
          onClearQuery={() => setQuery('')}
          onFilterChange={(next) => {
            setFilter(next)
            setMenuFor(null)
          }}
          onToggleSort={() => {
            setSortOpen((open) => !open)
            setMenuFor(null)
          }}
          onSortChange={(next) => {
            setSort(next)
            setSortOpen(false)
          }}
          onViewChange={(next) => {
            setView(next)
            setMenuFor(null)
          }}
        />

        {hasResults && (
          <div className={styles.sectionHeading}>
            <span className={styles.sectionTitle}>Recent projects</span>
            <span className={styles.sectionCount}>
              {visible.length} {visible.length === 1 ? 'project' : 'projects'}
            </span>
          </div>
        )}

        {hasResults && view === 'grid' && (
          <div className={styles.grid}>
            {visible.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                menuOpen={menuFor === project.id}
                onToggleMenu={() => toggleCardMenu(project.id)}
                actions={actions}
              />
            ))}
          </div>
        )}

        {hasResults && view === 'list' && (
          <ProjectList projects={visible} menuFor={menuFor} onToggleMenu={toggleCardMenu} actions={actions} />
        )}

        {noProjects && (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>
              <PlayFrameIcon size={27} />
            </div>
            <div className={styles.emptyTitle}>Create your first video project</div>
            <div className={styles.emptyBody}>
              Add your photos, videos, and music, then use AI to help turn them into a finished edit.
            </div>
            <button
              type="button"
              className={[styles.primaryButton, styles.emptyAction].join(' ')}
              onClick={() => setCreateOpen(true)}
            >
              <PlusIcon size={18} />
              <span>New project</span>
            </button>
          </div>
        )}

        {!noProjects && !hasResults && (
          <div className={[styles.emptyState, styles.noResults].join(' ')}>
            <div className={[styles.emptyIcon, styles.emptyIconSmall].join(' ')}>
              <SearchIcon size={23} />
            </div>
            <div className={[styles.emptyTitle, styles.emptyTitleSmall].join(' ')}>No projects found</div>
            <div className={styles.emptyBody}>Try a different search or clear your filters.</div>
            <button
              type="button"
              className={[styles.secondaryButton, styles.clearFilters].join(' ')}
              onClick={() => {
                setQuery('')
                setFilter('All')
              }}
            >
              Clear filters
            </button>
          </div>
        )}
      </div>

      {createOpen && (
        <CreateProjectDialog
          defaultRatio={settings.ratio}
          onCancel={() => setCreateOpen(false)}
          onCreate={createProject}
        />
      )}

      {renameFor && (
        <RenameProjectDialog
          initialName={renameFor.title}
          onCancel={() => setRenameFor(null)}
          onSave={(name) => {
            const id = renameFor.id
            setRenameFor(null)
            renameProject(id, name).then(
              (saved) => {
                setProjects((current) =>
                  current.map((project) =>
                    project.id === id
                      ? { ...project, title: saved.title, editedAt: Date.parse(saved.updatedAt) || Date.now() }
                      : project,
                  ),
                )
                toast('Project renamed')
              },
              (error: unknown) => toast(messageOf(error, 'The project could not be renamed.')),
            )
          }}
        />
      )}

      {settingsOpen && (
        <SettingsDialog
          settings={settings}
          onCancel={() => setSettingsOpen(false)}
          onSave={(next) => {
            setSettings(next)
            setSettingsOpen(false)
            toast('Settings saved')
          }}
        />
      )}

      {info && <InfoDialog kind={info} onClose={() => setInfo(null)} onConfirm={confirmInfo} />}

      <ToastStack toasts={toasts} onUndo={undo} />
    </div>
  )
}
