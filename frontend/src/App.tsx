import { useEffect, useState } from 'react'
import { OpenProject } from './features/editor/OpenProject'
import { WorkspacePage } from './features/workspace/WorkspacePage'

type Route = { view: 'workspace' } | { view: 'editor'; projectId: string }

const PROJECT_HASH = /^#\/projects\/([A-Za-z0-9][A-Za-z0-9_-]{0,63})$/

/** `#/projects/<id>` opens that project, so a reload or a shared link reopens it. */
function routeFromHash(hash: string): Route {
  const match = PROJECT_HASH.exec(hash)
  return match ? { view: 'editor', projectId: match[1] } : { view: 'workspace' }
}

/**
 * Two screens, one history entry apart. Opening a project pushes its address
 * so the browser Back button returns to the workspace and a reload reopens it.
 */
export default function App() {
  const [route, setRoute] = useState<Route>(() => routeFromHash(window.location.hash))

  useEffect(() => {
    const onPopState = () => setRoute(routeFromHash(window.location.hash))
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const navigate = (next: Route) => {
    const hash = next.view === 'editor' ? `#/projects/${next.projectId}` : '#/projects'
    try {
      history.pushState(null, '', hash)
    } catch {
      // Some embedded contexts block history writes; navigate anyway.
    }
    setRoute(next)
  }

  if (route.view === 'editor') {
    // Keyed on the project so switching projects starts the editor clean.
    return (
      <OpenProject
        key={route.projectId}
        projectId={route.projectId}
        onHome={() => navigate({ view: 'workspace' })}
      />
    )
  }

  return <WorkspacePage onOpenProject={(projectId) => navigate({ view: 'editor', projectId })} />
}
