import type { ProjectAsset, SaveRequest, SavedProject } from '../projects/api'
import { toComposition } from './composition'
import { ID_PREFIX } from './media'
import type {
  Asset,
  AssetType,
  CanvasNode,
  CommandRecord,
  EditorProject,
  Folder,
  RefKind,
  Segment,
  TimelineClip,
  TrackId,
} from './types'

/**
 * Saving and reopening an editor project (KNAR-402).
 *
 * A save carries two separate things: the Composition, which defines the
 * rendered result and which the backend validates, and the editor state
 * (canvas, folders, segments, timeline lanes, command history), which only the
 * editor understands. Media bytes are never saved here: `blob:` URLs die with
 * the tab and `data:` posters are large, so both are dropped. Until media is
 * uploaded (KNAR-502), an asset whose URL did not survive reopens as missing.
 */

export const EDITOR_STATE_VERSION = 1

const MAX_NAME_LENGTH = 255
const FALLBACK_TITLE = 'Untitled project'

/** A URL that only lives as long as the tab (or is too large to store). */
const isEphemeral = (url: string | null) => url === null || url.startsWith('blob:') || url.startsWith('data:')

const keepUrl = (url: string | null): string | null => (url && !isEphemeral(url) ? url : null)

const nonNegativeInt = (value: number | null): number | null =>
  value !== null && Number.isFinite(value) && value >= 0 ? Math.round(value) : null

const positiveInt = (value: number | null): number | null =>
  value !== null && Number.isFinite(value) && value >= 1 ? Math.round(value) : null

function catalogEntry(asset: Asset & { type: ProjectAsset['kind'] }): ProjectAsset {
  const name = asset.name.trim().slice(0, MAX_NAME_LENGTH) || asset.referenceId || 'Untitled'
  return {
    id: asset.id,
    kind: asset.type,
    name,
    durationMs: asset.type === 'image' ? null : nonNegativeInt(asset.durationMs),
    width: asset.type === 'audio' ? null : positiveInt(asset.width),
    height: asset.type === 'audio' ? null : positiveInt(asset.height),
    // The browser cannot tell whether a video has sound; the server measures
    // it when the media is uploaded (KNAR-502) and its value then wins.
    hasAudio: asset.type !== 'image',
  }
}

const isMedia = (asset: Asset): asset is Asset & { type: ProjectAsset['kind'] } =>
  asset.type === 'image' || asset.type === 'video' || asset.type === 'audio'

/** The editor state as saved: everything but media URLs that will not survive. */
export function toEditorState(project: EditorProject): Record<string, unknown> {
  return {
    version: EDITOR_STATE_VERSION,
    instructions: project.instructions,
    assets: project.assets.map((asset) => ({
      ...asset,
      src: keepUrl(asset.src) ?? '',
      thumbnail: keepUrl(asset.thumbnail),
      poster: keepUrl(asset.poster),
    })),
    folders: project.folders,
    canvasNodes: project.canvasNodes,
    timelineClips: project.timelineClips,
    segments: project.segments,
    commands: project.commands,
  }
}

/** Builds the save request for the backend, based on the revision the editor holds. */
export function toSaveRequest(project: EditorProject, expectedRevision: number): SaveRequest {
  return {
    expectedRevision,
    title: project.title.trim().slice(0, 200) || FALLBACK_TITLE,
    composition: toComposition(project).composition,
    editorState: toEditorState(project),
    assets: project.assets.filter(isMedia).map(catalogEntry),
  }
}

/* ---------- reading saved state back (untrusted) ---------- */

type Json = Record<string, unknown>

const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value)
const isString = (value: unknown): value is string => typeof value === 'string'
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const isNullableNumber = (value: unknown): value is number | null => value === null || isNumber(value)
const isNullableString = (value: unknown): value is string | null => value === null || isString(value)
const isStringArray = (value: unknown): value is string[] => Array.isArray(value) && value.every(isString)

const ASSET_TYPES: AssetType[] = ['image', 'video', 'audio', 'other']
const TRACK_IDS: TrackId[] = ['video', 'overlay', 'audio']

function readAsset(value: unknown): Asset | null {
  if (!isObject(value)) return null
  const { id, referenceId, name, type, role, src, thumbnail, poster, durationMs, width, height } = value
  if (!isString(id) || !isString(referenceId) || !isString(name)) return null
  if (!isString(type) || !ASSET_TYPES.includes(type as AssetType)) return null
  if (role !== 'source' && role !== 'reference') return null
  if (!isString(src) || !isNullableString(thumbnail) || !isNullableString(poster)) return null
  if (!isNullableNumber(durationMs) || !isNullableNumber(width) || !isNullableNumber(height)) return null

  const url = keepUrl(src)
  const metadata = isObject(value.metadata) ? readMetadata(value.metadata) : {}
  return {
    id,
    referenceId,
    name,
    type: type as AssetType,
    role,
    src: url ?? '',
    thumbnail: url ? keepUrl(thumbnail) : null,
    poster: url ? keepUrl(poster) : null,
    durationMs,
    width,
    height,
    mimeType: isString(value.mimeType) ? value.mimeType : '',
    size: isNumber(value.size) ? value.size : 0,
    folderId: isString(value.folderId) ? value.folderId : null,
    // Without a URL there is nothing to show or export until it is imported again.
    status: url ? (value.status === 'error' ? 'error' : 'ready') : 'missing',
    metadata,
  }
}

function readMetadata(value: Json): Asset['metadata'] {
  const metadata: Asset['metadata'] = {}
  for (const key of ['imageDurationMs', 'speed', 'volume', 'brightness', 'contrast', 'saturation'] as const) {
    if (isNumber(value[key])) metadata[key] = value[key]
  }
  if (isNullableString(value.sourceRef)) metadata.sourceRef = value.sourceRef
  return metadata
}

function readFolder(value: unknown): Folder | null {
  if (!isObject(value)) return null
  const { id, referenceId, name, assetIds, createdAt } = value
  if (!isString(id) || !isString(referenceId) || !isString(name) || !isStringArray(assetIds)) return null
  return { id, referenceId, name, assetIds, createdAt: isNumber(createdAt) ? createdAt : 0 }
}

function readNode(value: unknown): CanvasNode | null {
  if (!isObject(value)) return null
  const { id, x, y, width, height } = value
  if (!isString(id) || !isNumber(x) || !isNumber(y) || !isNumber(width) || !isNumber(height)) return null
  const node: CanvasNode = {
    id,
    x,
    y,
    width,
    height,
    scale: isNumber(value.scale) ? value.scale : 1,
    rotation: isNumber(value.rotation) ? value.rotation : 0,
    zIndex: isNumber(value.zIndex) ? value.zIndex : 1,
    groupId: isString(value.groupId) ? value.groupId : null,
  }
  if (isString(value.assetId)) node.assetId = value.assetId
  if (isString(value.folderId)) node.folderId = value.folderId
  if (isString(value.segmentId)) node.segmentId = value.segmentId
  return node.assetId || node.folderId || node.segmentId ? node : null
}

function readClip(value: unknown): TimelineClip | null {
  if (!isObject(value)) return null
  const { id, assetId, referenceId, trackId, sourceStartMs, sourceEndMs, timelineStartMs, durationMs, speed, volume } =
    value
  if (!isString(id) || !isString(assetId) || !isString(referenceId)) return null
  if (!isString(trackId) || !TRACK_IDS.includes(trackId as TrackId)) return null
  const numbers = [sourceStartMs, sourceEndMs, timelineStartMs, durationMs, speed, volume]
  if (!numbers.every(isNumber)) return null
  const effects: Record<string, number> = {}
  if (isObject(value.effects)) {
    for (const [key, effect] of Object.entries(value.effects)) if (isNumber(effect)) effects[key] = effect
  }
  return {
    id,
    assetId,
    referenceId,
    trackId: trackId as TrackId,
    sourceStartMs: sourceStartMs as number,
    sourceEndMs: sourceEndMs as number,
    timelineStartMs: timelineStartMs as number,
    durationMs: durationMs as number,
    speed: speed as number,
    volume: volume as number,
    effects,
  }
}

function readSegment(value: unknown): Segment | null {
  if (!isObject(value)) return null
  const { id, referenceId, assetId, startMs, endMs, label } = value
  if (!isString(id) || !isString(referenceId) || !isString(assetId) || !isString(label)) return null
  if (!isNumber(startMs) || !isNumber(endMs)) return null
  return { id, referenceId, assetId, startMs, endMs, label }
}

function readCommand(value: unknown): CommandRecord | null {
  if (!isObject(value)) return null
  const { id, prompt, createdAt, proposedPlan, appliedOperations } = value
  if (!isString(id) || !isString(prompt) || !isNumber(createdAt)) return null
  if (!isObject(proposedPlan) || !Array.isArray(proposedPlan.operations) || !Array.isArray(appliedOperations)) return null
  // Command history is display-only; its plans are never re-applied.
  return {
    id,
    prompt,
    status: 'applied',
    proposedPlan: proposedPlan as CommandRecord['proposedPlan'],
    appliedOperations: appliedOperations as CommandRecord['appliedOperations'],
    createdAt,
  }
}

function readList<T>(value: unknown, read: (entry: unknown) => T | null): T[] {
  if (!Array.isArray(value)) return []
  return value.map(read).filter((entry): entry is T => entry !== null)
}

/**
 * Rebuilds an editor project from what the backend returned. The editor state
 * is untrusted (it was written by a browser): every entry is checked, entries
 * that do not have the expected shape are dropped, and references to dropped
 * assets or folders are removed so the editor never meets a dangling ID.
 */
export function fromSavedProject(saved: SavedProject): EditorProject {
  const state = isObject(saved.editorState) && saved.editorState.version === EDITOR_STATE_VERSION ? saved.editorState : {}

  const assets = readList(state.assets, readAsset)
  const assetIds = new Set(assets.map((asset) => asset.id))
  const folders = readList(state.folders, readFolder).map((folder) => ({
    ...folder,
    assetIds: folder.assetIds.filter((id) => assetIds.has(id)),
  }))
  const folderIds = new Set(folders.map((folder) => folder.id))
  const segments = readList(state.segments, readSegment).filter((segment) => assetIds.has(segment.assetId))
  const segmentIds = new Set(segments.map((segment) => segment.id))

  const canvasNodes = readList(state.canvasNodes, readNode).filter(
    (node) =>
      (node.assetId === undefined || assetIds.has(node.assetId)) &&
      (node.folderId === undefined || folderIds.has(node.folderId)) &&
      (node.segmentId === undefined || segmentIds.has(node.segmentId)),
  )

  return {
    id: saved.id,
    title: saved.title,
    instructions: isString(state.instructions) ? state.instructions : '',
    assets: assets.map((asset) =>
      asset.folderId && !folderIds.has(asset.folderId) ? { ...asset, folderId: null } : asset,
    ),
    folders,
    canvasNodes,
    timelineClips: readList(state.timelineClips, readClip).filter((clip) => assetIds.has(clip.assetId)),
    segments,
    commands: readList(state.commands, readCommand),
    createdAt: Date.parse(saved.createdAt) || Date.now(),
    updatedAt: Date.parse(saved.updatedAt) || Date.now(),
  }
}

/**
 * The highest reference number used so far for each kind (V3 → video: 3), so
 * that media imported after reopening continues the numbering instead of
 * reusing @V1.
 */
export function referenceCounters(project: EditorProject): Record<RefKind, number> {
  const counters: Record<RefKind, number> = { image: 0, video: 0, audio: 0, reference: 0, folder: 0, other: 0 }
  const kinds = Object.entries(ID_PREFIX) as [RefKind, string][]
  const references = [...project.assets.map((asset) => asset.referenceId), ...project.folders.map((f) => f.referenceId)]
  for (const reference of references) {
    for (const [kind, prefix] of kinds) {
      const match = new RegExp(`^${prefix}(\\d+)$`).exec(reference)
      if (match) counters[kind] = Math.max(counters[kind], Number(match[1]))
    }
  }
  return counters
}

/** The media a project's timeline uses that is not available in this tab. */
export function missingTimelineMedia(project: EditorProject): Asset[] {
  const used = new Set(project.timelineClips.map((clip) => clip.assetId))
  return project.assets.filter((asset) => used.has(asset.id) && asset.status === 'missing')
}
