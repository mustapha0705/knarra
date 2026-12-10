/**
 * Client for the backend project API (`/api/projects`, KNAR-401). The backend
 * validates everything sent to it; this module only shapes requests and turns
 * failures into messages that are safe to show.
 */

export type ProjectListItem = {
  id: string
  title: string
  revision: number
  createdAt: string
  updatedAt: string
  assetCount: number
  /** Length of the timeline's visual track, in milliseconds. */
  durationMs: number
}

/** An asset as the backend stores it for a project: metadata only, never a path. */
export type ProjectAsset = {
  id: string
  kind: 'image' | 'video' | 'audio'
  name: string
  durationMs: number | null
  width: number | null
  height: number | null
  hasAudio: boolean
}

export type SavedProject = {
  id: string
  title: string
  revision: number
  createdAt: string
  updatedAt: string
  composition: unknown
  editorState: Record<string, unknown>
  assets: (ProjectAsset & { verified: boolean })[]
}

export type SaveRequest = {
  expectedRevision: number
  title: string
  composition: unknown
  editorState: Record<string, unknown>
  assets: ProjectAsset[]
}

/** A failed request with a message that is safe and useful to show the user. */
export class ProjectApiError extends Error {
  readonly status: number
  /** Set when a save was refused because the project changed (409). */
  readonly currentRevision: number | null

  constructor(message: string, status: number, currentRevision: number | null = null) {
    super(message)
    this.name = 'ProjectApiError'
    this.status = status
    this.currentRevision = currentRevision
  }

  get stale(): boolean {
    return this.status === 409
  }
}

type ErrorBody = { error?: unknown; issues?: { message?: unknown }[]; currentRevision?: unknown }

const BASE = '/api/projects'

const projectUrl = (id: string) => `${BASE}/${encodeURIComponent(id)}`

async function failure(response: Response, fallback: string): Promise<ProjectApiError> {
  const body = (await response.json().catch(() => null)) as ErrorBody | null
  const issue = body?.issues?.[0]?.message
  const message =
    typeof issue === 'string' ? issue : typeof body?.error === 'string' ? body.error : `${fallback} (${response.status})`
  const currentRevision = typeof body?.currentRevision === 'number' ? body.currentRevision : null
  return new ProjectApiError(message, response.status, currentRevision)
}

async function request<T>(url: string, init: RequestInit, fallback: string): Promise<T> {
  let response: Response
  try {
    response = await fetch(url, init)
  } catch {
    throw new ProjectApiError('Could not reach the Knarra server. Check that the backend is running.', 0)
  }
  if (!response.ok) throw await failure(response, fallback)
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

export async function listProjects(): Promise<ProjectListItem[]> {
  const body = await request<{ projects: ProjectListItem[] }>(BASE, {}, 'Could not load your projects')
  return body.projects
}

export async function createProject(title: string): Promise<SavedProject> {
  const body = await request<{ project: SavedProject }>(BASE, json('POST', { title }), 'Could not create the project')
  return body.project
}

export async function getProject(id: string): Promise<SavedProject> {
  const body = await request<{ project: SavedProject }>(projectUrl(id), {}, 'Could not open the project')
  return body.project
}

/** Saves the working state. Refused with a stale error if the project moved past `expectedRevision`. */
export async function saveProject(id: string, save: SaveRequest): Promise<SavedProject> {
  const body = await request<{ project: SavedProject }>(projectUrl(id), json('PUT', save), 'Could not save the project')
  return body.project
}

/**
 * Renames a project from the Dashboard: reads the current state and saves it
 * back with the new title, based on the revision just read, so a concurrent
 * edit is refused rather than overwritten.
 */
export async function renameProject(id: string, title: string): Promise<SavedProject> {
  const current = await getProject(id)
  return saveProject(id, {
    expectedRevision: current.revision,
    title,
    composition: current.composition,
    editorState: current.editorState,
    // Uploaded assets are kept by the server on every save; only the
    // browser-reported ones are sent back.
    assets: current.assets
      .filter((asset) => !asset.verified)
      .map(({ id, kind, name, durationMs, width, height, hasAudio }) => ({ id, kind, name, durationMs, width, height, hasAudio })),
  })
}

export async function deleteProject(id: string): Promise<void> {
  await request<void>(projectUrl(id), { method: 'DELETE' }, 'Could not delete the project')
}
