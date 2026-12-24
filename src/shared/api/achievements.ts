import request from './request'

/* ===================== 成果墙（12.1~12.5） ===================== */

export type AchievementCategory =
  'all' | 'honor' | 'contest' | 'practice' | 'research' | 'completion' | 'other'

export type AchievementSort = 'date_desc' | 'date_asc' | 'updated_desc'

export interface AchievementListItem {
  id: string
  title: string
  category: Exclude<AchievementCategory, 'all'>
  categoryLabel: string
  level: string | null
  issuer: string | null
  certificateNo?: string | null
  eventAt: string | null
  thumbnailUrl: string | null
  fileCount: number
  updatedAt: string
}

export interface AchievementCounts {
  all: number
  honor: number
  contest: number
  practice: number
  research: number
  completion: number
  other: number
}

export interface AchievementPagination {
  page: number
  per_page: number
  total: number
  total_pages: number
}

export interface AchievementListResult {
  list: AchievementListItem[]
  counts: AchievementCounts
  pagination: AchievementPagination
}

export interface AchievementQuery {
  category?: AchievementCategory
  semesterId?: string
  keyword?: string
  sort?: AchievementSort
  page?: number
  per_page?: number
}

export interface AchievementAttachment {
  fileId: string
  fileName: string
  mimeType: string
  size: number
  url: string
  previewUrl: string | null
  uploadedAt: string
  isPrimary: boolean
  sortOrder: number
}

/** 申报预填字段：key 与申报请求体一致，value 为原始编码/原文。 */
export type AchievementExtra = Record<string, unknown>

export interface AchievementDetail {
  id: string
  title: string
  category: Exclude<AchievementCategory, 'all'>
  categoryLabel: string
  level: string | null
  issuer: string | null
  certificateNo: string | null
  participantRole: string | null
  eventAt: string | null
  semester: { id: string; name: string } | null
  evidenceFileIds: number[]
  extra: AchievementExtra
  attachments: AchievementAttachment[]
  fields: Array<{ label: string; value: string }>
  updatedAt: string
}

export interface PickedAchievementFile {
  achievementId: string
  achievementTitle: string
  fileId: string
  fileName: string
  mimeType: string
  url: string
  previewUrl: string | null
}

export interface PickedAchievement {
  id: string
  title: string
  extra: AchievementExtra
  files: PickedAchievementFile[]
}

export interface AchievementDownloadTicket {
  url: string
  fileName: string
  mimeType: string
  size: number
  expiresAt: string
}

export const ACHIEVEMENT_MAX_PAGES = 6
export const ACHIEVEMENT_MAX_PAGE_SIZE = 10 * 1024 * 1024

/** 12.3/12.4 证书写入参数；evidenceFileIds 为当前用户上传后的暂存文件。 */
export interface AchievementWriteInput {
  title: string
  category?: Exclude<AchievementCategory, 'all'>
  eventAt?: string
  semesterId?: number
  issuer?: string
  certificateNo?: string
  awardLevel?: string
  participantRole?: string
  evidenceFileIds?: number[]
}

export function getAchievements(
  params: AchievementQuery,
  signal?: AbortSignal,
): Promise<AchievementListResult> {
  return request.get('/achievements', { params, signal })
}

export function getAchievementDetail(id: string, signal?: AbortSignal): Promise<AchievementDetail> {
  return request.get(`/achievements/${encodeURIComponent(id)}`, { signal })
}

export function createAchievement(input: AchievementWriteInput): Promise<AchievementDetail> {
  return request.post('/achievements', input)
}

/** 字段补丁语义：未传字段保持原值；evidenceFileIds 为增量绑定。 */
export function updateAchievement(
  id: string,
  input: Partial<AchievementWriteInput>,
): Promise<AchievementDetail> {
  return request.put(`/achievements/${encodeURIComponent(id)}`, input)
}

export function getAchievementFileDownload(
  achievementId: string,
  fileId: string,
  signal?: AbortSignal,
): Promise<AchievementDownloadTicket> {
  return request.get(
    `/achievements/${encodeURIComponent(achievementId)}/files/${encodeURIComponent(fileId)}/download`,
    { signal },
  )
}
