import type { ActivityListItem } from '../activities'
import { getStorageScope } from '@/shared/utils/storageScope'
import { getActivities } from '../activities'
import { getActivityCatalogVersion } from './activityCatalogState'

const PER_PAGE = 100
const MAX_PAGES = 20
const CACHE_TTL_MS = 60_000

interface CatalogSnapshot {
  items: ActivityListItem[]
  fetchedAt: number
  scope: string
  version: number
}

let snapshot: CatalogSnapshot | null = null
let requestSeq = 0
let latestRequestSeq = 0
let pending: {
  key: string
  forced: boolean
  promise: Promise<ActivityListItem[]>
} | null = null

async function fetchAllActivities(): Promise<ActivityListItem[]> {
  const items: ActivityListItem[] = []
  let total = 0
  for (let page = 1; page <= MAX_PAGES; page++) {
    const res = await getActivities({ page, perPage: PER_PAGE })
    const list = res?.list ?? []
    items.push(...list)
    total = res?.total ?? items.length
    if (list.length === 0 || items.length >= total) break
  }
  if (items.length < total) {
    console.warn(`[activityCatalog] 动态记录共 ${total} 条，仅加载前 ${items.length} 条`)
  }
  return items
}

/**
 * 全量活动原始目录：申报中心汇总与当前分类页共享同一次分页请求。
 * 只缓存原始列表，各调用方自行筛选/映射，避免草稿和本地 UI 状态互相污染。
 */
export async function getActivityCatalog(force = false): Promise<ActivityListItem[]> {
  const scope = getStorageScope()
  const version = getActivityCatalogVersion()
  if (
    !force &&
    snapshot?.scope === scope &&
    snapshot.version === version &&
    Date.now() - snapshot.fetchedAt < CACHE_TTL_MS
  ) {
    return snapshot.items
  }

  const key = `${scope}:${version}`
  // 写操作推进版本后，强制刷新不能加入写前发起的旧请求；不同账号也不得共享在途结果。
  if (!force && pending?.key === key) return pending.promise

  const seq = ++requestSeq
  latestRequestSeq = seq
  const request = fetchAllActivities()
    .then((items) => {
      if (
        seq === latestRequestSeq &&
        getStorageScope() === scope &&
        getActivityCatalogVersion() === version
      ) {
        snapshot = { items, fetchedAt: Date.now(), scope, version }
      }
      return items
    })
    .finally(() => {
      if (pending?.promise === request) pending = null
    })
  pending = { key, forced: force, promise: request }
  return request
}

/** 账号切换时丢弃内存快照，并使旧账号请求失去缓存资格。 */
export function resetActivityCatalog(): void {
  snapshot = null
  // 账号切换也视为新一代请求，旧账号响应不得再写回快照。
  latestRequestSeq = ++requestSeq
}
