import { afterEach, describe, expect, it, vi } from 'vitest'
import { toCard, formatDuration } from '../workspace/data'
import {
  ProjectApiError,
  createProject,
  deleteProject,
  getProject,
  listProjects,
  renameProject,
  saveProject,
  type SavedProject,
} from './api'

type Call = { url: string; init: RequestInit }

/** Replaces fetch with queued responses and records every request. */
function mockFetch(...responses: (Response | Error)[]): Call[] {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      calls.push({ url, init })
      const next = responses.shift()
      if (!next) throw new Error('unexpected request')
      if (next instanceof Error) throw next
      return next
    }),
  )
  return calls
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const saved: SavedProject = {
  id: 'p-1',
  title: 'Lagos trip',
  revision: 4,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-09T00:00:00.000Z',
  composition: { schemaVersion: 1, id: 'p-1' },
  editorState: { version: 1 },
  assets: [
    { id: 'a-1', kind: 'video', name: 'clip.mp4', durationMs: 1000, width: 2, height: 2, hasAudio: true, verified: false },
    { id: 'a-2', kind: 'image', name: 'up.png', durationMs: null, width: 2, height: 2, hasAudio: false, verified: true },
  ],
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('project API client', () => {
  it('lists projects', async () => {
    const calls = mockFetch(json(200, { projects: [{ id: 'p-1', title: 'A' }] }))

    expect(await listProjects()).toEqual([{ id: 'p-1', title: 'A' }])
    expect(calls[0].url).toBe('/api/projects')
  })

  it('creates a project with only a title', async () => {
    const calls = mockFetch(json(201, { project: saved }))

    expect((await createProject('Lagos trip')).id).toBe('p-1')
    expect(calls[0].init.method).toBe('POST')
    expect(JSON.parse(calls[0].init.body as string)).toEqual({ title: 'Lagos trip' })
  })

  it('encodes the project ID in the URL', async () => {
    const calls = mockFetch(json(200, { project: saved }))

    await getProject('../x?y')
    expect(calls[0].url).toBe('/api/projects/..%2Fx%3Fy')
  })

  it('reports a refused save as stale, with the current revision', async () => {
    mockFetch(json(409, { error: 'The project has changed.', currentRevision: 6 }))

    const error = await saveProject('p-1', {
      expectedRevision: 4,
      title: 'A',
      composition: {},
      editorState: {},
      assets: [],
    }).catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(ProjectApiError)
    expect(error).toMatchObject({ status: 409, stale: true, currentRevision: 6, message: 'The project has changed.' })
  })

  it('shows the first validation issue when there is one', async () => {
    mockFetch(json(422, { error: 'Invalid', issues: [{ message: 'Title must not be empty.' }] }))

    await expect(createProject('')).rejects.toMatchObject({ status: 422, message: 'Title must not be empty.' })
  })

  it('explains a missing database, using the server message', async () => {
    mockFetch(json(503, { error: 'Project storage is not configured on this server.' }))

    await expect(listProjects()).rejects.toMatchObject({
      status: 503,
      message: 'Project storage is not configured on this server.',
    })
  })

  it('explains an unreachable server and a body that is not JSON', async () => {
    mockFetch(new TypeError('Failed to fetch'), new Response('<html>Bad gateway</html>', { status: 502 }))

    await expect(listProjects()).rejects.toMatchObject({ status: 0, message: expect.stringContaining('backend') })
    await expect(listProjects()).rejects.toMatchObject({ status: 502, message: 'Could not load your projects (502)' })
  })

  it('renames by saving the current state with the new title, based on the revision just read', async () => {
    const calls = mockFetch(json(200, { project: saved }), json(200, { project: { ...saved, title: 'New', revision: 5 } }))

    const renamed = await renameProject('p-1', 'New')

    expect(renamed.title).toBe('New')
    expect(calls.map((call) => call.init.method ?? 'GET')).toEqual(['GET', 'PUT'])
    const body = JSON.parse(calls[1].init.body as string)
    expect(body).toMatchObject({ expectedRevision: 4, title: 'New', composition: saved.composition })
    // Uploaded (verified) assets are kept by the server; only browser-reported ones are sent back, without the flag.
    expect(body.assets).toEqual([
      { id: 'a-1', kind: 'video', name: 'clip.mp4', durationMs: 1000, width: 2, height: 2, hasAudio: true },
    ])
  })

  it('deletes a project', async () => {
    const calls = mockFetch(new Response(null, { status: 204 }))

    await deleteProject('p-1')
    expect(calls[0]).toMatchObject({ url: '/api/projects/p-1', init: { method: 'DELETE' } })
  })
})

describe('Dashboard cards', () => {
  it('shows a backend project with its real title, dates, asset count, and duration', () => {
    const card = toCard({
      id: 'p-1',
      title: 'Lagos trip',
      revision: 3,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-09T00:00:00.000Z',
      assetCount: 4,
      durationMs: 68_000,
    })

    expect(card).toEqual({
      id: 'p-1',
      title: 'Lagos trip',
      status: 'draft',
      editedAt: Date.parse('2026-12-09T00:00:00.000Z'),
      createdAt: Date.parse('2026-12-01T00:00:00.000Z'),
      assets: 4,
      duration: '01:08',
      ratio: '9:16',
      kind: 'placeholder',
    })
  })

  it('formats durations as minutes and seconds', () => {
    expect(formatDuration(0)).toBe('00:00')
    expect(formatDuration(8000)).toBe('00:08')
    expect(formatDuration(4_500_000)).toBe('75:00')
  })
})
