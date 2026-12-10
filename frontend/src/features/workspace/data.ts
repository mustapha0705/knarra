import type { ProjectListItem } from '../projects/api'
import type { FilterKey, Project, ProjectStatus, SortKey, WorkspaceSettings } from './types'

export const MINUTE = 60_000
export const HOUR = 3_600_000
export const DAY = 86_400_000

export const ACCOUNT = { name: 'Mustapha Mohammed', initials: 'MM' }

export const SORTS: SortKey[] = ['Last edited', 'Date created', 'Name']
export const FILTERS: FilterKey[] = ['All', 'Drafts', 'Rendering', 'Completed']

export const STATUS: Record<ProjectStatus, { label: string; bg: string; fg: string }> = {
  draft: { label: 'Draft', bg: 'var(--ws-brand-soft)', fg: 'var(--ws-brand)' },
  rendering: { label: 'Rendering', bg: 'var(--ws-brand-soft)', fg: 'var(--ws-brand)' },
  ready: { label: 'Completed', bg: 'var(--ws-brand)', fg: '#ffffff' },
}

export const DEFAULT_SETTINGS: WorkspaceSettings = {
  ratio: '9:16',
  autosave: true,
  confirmTrash: true,
  imageDuration: '3s',
  transition: 'None',
  snapping: true,
}

/** "01:08" for 68 000 ms; hours are folded into minutes ("75:00"). */
export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.round(ms / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

/**
 * A backend project as a Dashboard card. Status, ratio, and thumbnail are not
 * stored yet: every project is a draft until render jobs exist (KNAR-602), and
 * `vertical-1080p30` is the only render preset, so the ratio is 9:16.
 */
export function toCard(project: ProjectListItem): Project {
  return {
    id: project.id,
    title: project.title,
    status: 'draft',
    editedAt: Date.parse(project.updatedAt) || Date.now(),
    createdAt: Date.parse(project.createdAt) || Date.now(),
    assets: project.assetCount,
    duration: formatDuration(project.durationMs),
    ratio: '9:16',
    kind: 'placeholder',
  }
}

/** "Edited 3 days ago" — coarse, human phrasing rather than a timestamp. */
export function editedAgo(timestamp: number): string {
  const delta = Date.now() - timestamp
  if (delta < 2 * MINUTE) return 'Edited just now'
  if (delta < HOUR) return `Edited ${Math.round(delta / MINUTE)} minutes ago`
  if (delta < DAY) {
    const hours = Math.round(delta / HOUR)
    return `Edited ${hours} ${hours === 1 ? 'hour' : 'hours'} ago`
  }
  const days = Math.round(delta / DAY)
  if (days === 1) return 'Edited yesterday'
  if (days < 7) return `Edited ${days} days ago`
  const weeks = Math.round(days / 7)
  return `Edited ${weeks} ${weeks === 1 ? 'week' : 'weeks'} ago`
}
