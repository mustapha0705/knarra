import { describe, expect, it } from 'vitest'
import type { SavedProject } from '../projects/api'
import {
  EDITOR_STATE_VERSION,
  fromSavedProject,
  missingTimelineMedia,
  referenceCounters,
  toEditorState,
  toSaveRequest,
} from './persistence'
import { contentKey } from './useAutosave'
import type { Asset, AssetType, CanvasNode, EditorProject, TimelineClip, TrackId } from './types'

const PROJECT_ID = '3f2b8c1e-5d4a-4f6b-9c7d-1a2b3c4d5e6f'

function asset(id: string, type: AssetType, overrides: Partial<Asset> = {}): Asset {
  return {
    id,
    referenceId: `${{ image: 'I', video: 'V', audio: 'A', other: 'X' }[type]}1`,
    name: `${id}.bin`,
    type,
    role: 'source',
    src: `blob:http://localhost:5173/${id}`,
    thumbnail: type === 'image' ? `blob:http://localhost:5173/${id}` : null,
    poster: type === 'video' ? 'data:image/jpeg;base64,AAAA' : null,
    durationMs: type === 'image' ? null : 60_000,
    width: type === 'audio' ? null : 1280,
    height: type === 'audio' ? null : 720,
    mimeType: 'application/octet-stream',
    size: 10,
    folderId: null,
    status: 'ready',
    metadata: {},
    ...overrides,
  }
}

function clip(id: string, assetId: string, trackId: TrackId, overrides: Partial<TimelineClip> = {}): TimelineClip {
  return {
    id,
    assetId,
    referenceId: 'V1',
    trackId,
    sourceStartMs: 0,
    sourceEndMs: 5000,
    timelineStartMs: 0,
    durationMs: 5000,
    speed: 1,
    volume: 1,
    effects: {},
    ...overrides,
  }
}

function node(id: string, target: Partial<CanvasNode>): CanvasNode {
  return { id, x: 10, y: 20, width: 168, height: 168, scale: 1, rotation: 0, zIndex: 1, groupId: null, ...target }
}

const vid = asset('asset_vid', 'video', { referenceId: 'V1' })
const img = asset('asset_img', 'image', { referenceId: 'I2', folderId: 'folder_1' })
const aud = asset('asset_aud', 'audio', { referenceId: 'A1' })
const bundled = asset('asset_lib', 'image', {
  referenceId: 'I3',
  src: '/assets/boardmates-feed.png',
  thumbnail: '/assets/boardmates-feed.png',
})

function editorProject(overrides: Partial<EditorProject> = {}): EditorProject {
  return {
    id: PROJECT_ID,
    title: 'Lagos trip',
    instructions: '',
    assets: [vid, img, aud, bundled],
    folders: [{ id: 'folder_1', referenceId: 'F1', name: 'Stills', assetIds: ['asset_img'], createdAt: 5 }],
    canvasNodes: [node('node_1', { assetId: 'asset_vid' }), node('node_2', { folderId: 'folder_1', x: 200 })],
    timelineClips: [
      clip('clip_1', 'asset_vid', 'video'),
      clip('clip_2', 'asset_img', 'overlay', { timelineStartMs: 5000, durationMs: 3000, sourceEndMs: 3000 }),
      clip('clip_3', 'asset_aud', 'audio', { volume: 0.5 }),
    ],
    segments: [{ id: 'seg_1', referenceId: 'V1-S1', assetId: 'asset_vid', startMs: 1000, endMs: 2000, label: 'Intro' }],
    commands: [],
    createdAt: 0,
    updatedAt: 0,
    ...overrides,
  }
}

/** What the backend would return after saving `project`. */
function savedFrom(project: EditorProject, overrides: Partial<SavedProject> = {}): SavedProject {
  const request = toSaveRequest(project, 1)
  return {
    id: project.id,
    title: request.title,
    revision: 2,
    createdAt: '2026-12-09T10:00:00.000Z',
    updatedAt: '2026-12-09T11:00:00.000Z',
    composition: request.composition,
    // A JSON round trip, as through the database.
    editorState: JSON.parse(JSON.stringify(request.editorState)) as Record<string, unknown>,
    assets: request.assets.map((entry) => ({ ...entry, verified: false })),
    ...overrides,
  }
}

describe('toSaveRequest', () => {
  it('carries the revision, the title, the Composition, the editor state, and the asset catalog', () => {
    const request = toSaveRequest(editorProject(), 7)

    expect(request.expectedRevision).toBe(7)
    expect(request.title).toBe('Lagos trip')
    expect(request.composition).toMatchObject({ schemaVersion: 1, id: PROJECT_ID })
    expect(request.editorState).toMatchObject({ version: EDITOR_STATE_VERSION })
    expect(request.assets.map((entry) => entry.id)).toEqual(['asset_vid', 'asset_img', 'asset_aud', 'asset_lib'])
  })

  it('describes assets with catalog fields only: no URLs, sizes, or UI state', () => {
    const [video, image, audio] = toSaveRequest(editorProject(), 1).assets

    expect(video).toEqual({
      id: 'asset_vid',
      kind: 'video',
      name: 'asset_vid.bin',
      durationMs: 60_000,
      width: 1280,
      height: 720,
      hasAudio: true,
    })
    expect(image).toMatchObject({ kind: 'image', durationMs: null, hasAudio: false })
    expect(audio).toMatchObject({ kind: 'audio', width: null, height: null })
  })

  it('leaves out unsupported files and makes catalog values acceptable to the backend', () => {
    const odd = asset('asset_odd', 'video', { name: '   ', referenceId: 'V9', durationMs: 1234.6, width: 0, height: NaN })
    const request = toSaveRequest(editorProject({ assets: [odd, asset('asset_txt', 'other')] }), 1)

    expect(request.assets).toEqual([
      { id: 'asset_odd', kind: 'video', name: 'V9', durationMs: 1235, width: null, height: null, hasAudio: true },
    ])
  })

  it('never sends an empty or overlong title', () => {
    expect(toSaveRequest(editorProject({ title: '   ' }), 1).title).toBe('Untitled project')
    expect(toSaveRequest(editorProject({ title: 'x'.repeat(300) }), 1).title).toHaveLength(200)
  })
})

describe('toEditorState', () => {
  it('drops blob: and data: URLs but keeps bundled media URLs', () => {
    const state = toEditorState(editorProject())
    const json = JSON.stringify(state)

    expect(json).not.toContain('blob:')
    expect(json).not.toContain('data:')
    expect(json).toContain('/assets/boardmates-feed.png')
  })
})

describe('fromSavedProject', () => {
  it('restores the canvas, folders, timeline, segments, and title', () => {
    const original = editorProject()
    const reopened = fromSavedProject(savedFrom(original))

    expect(reopened.id).toBe(PROJECT_ID)
    expect(reopened.title).toBe('Lagos trip')
    expect(reopened.canvasNodes).toEqual(original.canvasNodes)
    expect(reopened.folders).toEqual(original.folders)
    expect(reopened.timelineClips).toEqual(original.timelineClips)
    expect(reopened.segments).toEqual(original.segments)
    expect(reopened.createdAt).toBe(Date.parse('2026-12-09T10:00:00.000Z'))
  })

  it('marks media whose URL did not survive as missing, and keeps bundled media', () => {
    const reopened = fromSavedProject(savedFrom(editorProject()))
    const byId = Object.fromEntries(reopened.assets.map((entry) => [entry.id, entry]))

    expect(byId.asset_vid).toMatchObject({ status: 'missing', src: '', thumbnail: null, poster: null })
    expect(byId.asset_vid.durationMs).toBe(60_000)
    expect(byId.asset_lib).toMatchObject({ status: 'ready', src: '/assets/boardmates-feed.png' })
  })

  it('saves the reopened project as the same Composition', () => {
    const original = editorProject()
    const reopened = fromSavedProject(savedFrom(original))

    expect(toSaveRequest(reopened, 1).composition).toEqual(toSaveRequest(original, 1).composition)
  })

  it('is unchanged by a second save and reopen', () => {
    const once = fromSavedProject(savedFrom(editorProject()))
    const twice = fromSavedProject(savedFrom(once))

    expect(contentKey(twice)).toBe(contentKey(once))
  })

  it('drops malformed entries and anything that refers to them', () => {
    const saved = savedFrom(editorProject())
    const state = saved.editorState as { assets: unknown[]; canvasNodes: unknown[]; timelineClips: unknown[] }
    state.assets[0] = { ...(state.assets[0] as object), type: 'script' } // asset_vid is now invalid
    state.canvasNodes.push({ id: 'node_x', x: 'left', y: 0, width: 1, height: 1, assetId: 'asset_img' })
    state.canvasNodes.push({ id: 'node_y', x: 0, y: 0, width: 1, height: 1 })
    state.timelineClips.push({ id: 'clip_x', assetId: 'asset_img', referenceId: 'I2', trackId: 'sideways' })

    const reopened = fromSavedProject(saved)

    expect(reopened.assets.map((entry) => entry.id)).toEqual(['asset_img', 'asset_aud', 'asset_lib'])
    expect(reopened.canvasNodes.map((entry) => entry.id)).toEqual(['node_2'])
    expect(reopened.timelineClips.map((entry) => entry.id)).toEqual(['clip_2', 'clip_3'])
    expect(reopened.segments).toEqual([])
  })

  it('opens a new or unrecognised editor state as an empty project', () => {
    for (const editorState of [{}, { version: 99, assets: [vid] }, { version: 1, assets: 'nope' }]) {
      const reopened = fromSavedProject(savedFrom(editorProject(), { editorState }))

      expect(reopened.assets).toEqual([])
      expect(reopened.canvasNodes).toEqual([])
      expect(reopened.timelineClips).toEqual([])
      expect(reopened.title).toBe('Lagos trip')
    }
  })

  it('never brings back a blob: or data: URL, even if one was stored', () => {
    const saved = savedFrom(editorProject())
    const state = saved.editorState as { assets: { src: string; thumbnail: string | null }[] }
    state.assets[0].src = 'blob:http://localhost:5173/stale'
    state.assets[1].thumbnail = 'data:image/png;base64,AAAA'

    const json = JSON.stringify(fromSavedProject(saved))

    expect(json).not.toContain('blob:')
    expect(json).not.toContain('data:')
  })
})

describe('referenceCounters', () => {
  it('continues numbering after the highest reference of each kind', () => {
    expect(referenceCounters(editorProject())).toEqual({
      image: 3,
      video: 1,
      audio: 1,
      reference: 0,
      folder: 1,
      other: 0,
    })
  })
})

describe('missingTimelineMedia', () => {
  it('lists missing media that the timeline uses, and nothing else', () => {
    const reopened = fromSavedProject(savedFrom(editorProject()))

    expect(missingTimelineMedia(reopened).map((entry) => entry.id)).toEqual(['asset_vid', 'asset_img', 'asset_aud'])
    expect(missingTimelineMedia(editorProject())).toEqual([])
  })
})
