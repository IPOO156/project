import type {
  AchievementCategory,
  AchievementCounts,
  AchievementDetail,
  AchievementListItem,
  AchievementPagination,
  AchievementQuery,
} from '@/shared/api/achievements'
import { computed, ref } from 'vue'
import { getAchievementDetail, getAchievements } from '@/shared/api/achievements'

/** 与定稿原型一致：1440 下每页 4×2，避免首屏出现整行溢出。 */
export const PAGE_SIZE = 8

export const CATEGORY_LABELS: Record<Exclude<AchievementCategory, 'all'>, string> = {
  honor: '荣誉',
  contest: '竞赛',
  practice: '实践',
  research: '科研',
  completion: '结课',
  other: '其他',
}

export const CATEGORY_OPTIONS: Array<{ value: AchievementCategory; label: string }> = [
  { value: 'all', label: '全部' },
  { value: 'honor', label: '荣誉' },
  { value: 'contest', label: '竞赛' },
  { value: 'practice', label: '实践' },
  { value: 'research', label: '科研' },
  { value: 'completion', label: '结课' },
  { value: 'other', label: '其他' },
]

export function formatEventMonth(value: string | null | undefined): string {
  if (!value) return ''
  const [year, month] = value.slice(0, 10).split('-')
  return year && month ? `${year}.${month}` : ''
}

export function formatEventDate(value: string | null | undefined): string {
  if (!value) return ''
  const [year, month, day] = value.slice(0, 10).split('-')
  return year && month && day ? `${year}.${month}.${day}` : value
}

export function categoryLabelOf(
  item: Pick<AchievementListItem, 'category' | 'categoryLabel'>,
): string {
  return item.categoryLabel || CATEGORY_LABELS[item.category] || ''
}

function isCanceled(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: string }).code === 'ERR_CANCELED'
  )
}

function httpStatus(error: unknown): number | undefined {
  return (error as { response?: { status?: number } } | null)?.response?.status
}

export function useAchievementWall() {
  const category = ref<AchievementCategory>('all')
  const keyword = ref('')
  const items = ref<AchievementListItem[]>([])
  const counts = ref<AchievementCounts | null>(null)
  const pagination = ref<AchievementPagination | null>(null)
  const loading = ref(false)
  const loadingMore = ref(false)
  const switching = ref(false)
  const error = ref(false)
  const errorMode = ref<'reset' | 'more' | null>(null)
  const hasLoaded = ref(false)
  const page = ref(1)

  let listController: AbortController | null = null
  let listSeq = 0

  const hasMore = computed(() => {
    const pageInfo = pagination.value
    return Boolean(pageInfo) && pageInfo!.page < pageInfo!.total_pages
  })
  const isEmpty = computed(
    () => hasLoaded.value && !error.value && !loading.value && items.value.length === 0,
  )
  const totalCount = computed(() => counts.value?.all ?? pagination.value?.total ?? null)

  async function requestList(nextPage: number, mode: 'reset' | 'more', keepItems = false) {
    listController?.abort()
    const controller = new AbortController()
    listController = controller
    const seq = ++listSeq

    if (mode === 'reset') {
      error.value = false
      errorMode.value = null
      if (keepItems && items.value.length > 0) {
        switching.value = true
      } else {
        loading.value = true
        items.value = []
      }
    } else {
      loadingMore.value = true
    }

    const params: AchievementQuery = {
      category: category.value,
      keyword: keyword.value.trim() || undefined,
      sort: 'date_desc',
      page: nextPage,
      per_page: PAGE_SIZE,
    }

    try {
      const data = await getAchievements(params, controller.signal)
      if (seq !== listSeq) return
      const nextItems = Array.isArray(data.list) ? data.list : []
      items.value = mode === 'reset' ? nextItems : [...items.value, ...nextItems]
      counts.value = data.counts ?? null
      pagination.value = data.pagination ?? null
      page.value = nextPage
      hasLoaded.value = true
      error.value = false
      errorMode.value = null
    } catch (reason) {
      if (seq !== listSeq || isCanceled(reason)) return
      error.value = true
      errorMode.value = mode
    } finally {
      if (seq === listSeq) {
        loading.value = false
        loadingMore.value = false
        switching.value = false
      }
    }
  }

  function setCategory(next: AchievementCategory) {
    if (category.value === next) return
    category.value = next
    void requestList(1, 'reset', true)
  }

  function setKeyword(next: string) {
    keyword.value = next
    void requestList(1, 'reset', true)
  }

  function refresh() {
    void requestList(1, 'reset')
  }

  function retry() {
    void requestList(1, 'reset', items.value.length > 0)
  }

  function loadMore() {
    if (!hasMore.value || loading.value || loadingMore.value || switching.value) return
    void requestList(page.value + 1, 'more')
  }

  const detail = ref<AchievementDetail | null>(null)
  const detailId = ref<string | null>(null)
  const detailLoading = ref(false)
  const detailError = ref(false)
  const notice = ref('')
  let detailController: AbortController | null = null
  let detailSeq = 0
  let noticeTimer: ReturnType<typeof setTimeout> | null = null

  function setNotice(message: string) {
    notice.value = message
    if (noticeTimer) clearTimeout(noticeTimer)
    noticeTimer = setTimeout(() => {
      notice.value = ''
      noticeTimer = null
    }, 4000)
  }

  async function requestDetail(id: string) {
    detailController?.abort()
    const controller = new AbortController()
    detailController = controller
    const seq = ++detailSeq
    detailLoading.value = true
    detailError.value = false
    try {
      const data = await getAchievementDetail(id, controller.signal)
      if (seq === detailSeq) detail.value = data
    } catch (reason) {
      if (seq !== detailSeq || isCanceled(reason)) return
      if (httpStatus(reason) === 404) {
        closeDetail()
        setNotice('成果不存在或已删除')
        return
      }
      detailError.value = true
    } finally {
      if (seq === detailSeq) detailLoading.value = false
    }
  }

  function openDetail(id: string) {
    if (detailId.value === id && detail.value) return
    detailId.value = id
    detail.value = null
    detailError.value = false
    void requestDetail(id)
  }

  function retryDetail() {
    if (detailId.value) void requestDetail(detailId.value)
  }

  function closeDetail() {
    detailController?.abort()
    detailController = null
    detailSeq += 1
    detailId.value = null
    detail.value = null
    detailError.value = false
    detailLoading.value = false
  }

  function dispose() {
    listController?.abort()
    detailController?.abort()
    if (noticeTimer) clearTimeout(noticeTimer)
  }

  return {
    category,
    keyword,
    items,
    counts,
    pagination,
    loading,
    loadingMore,
    switching,
    error,
    errorMode,
    hasLoaded,
    hasMore,
    isEmpty,
    totalCount,
    refresh,
    retry,
    setCategory,
    setKeyword,
    loadMore,
    detail,
    detailId,
    detailLoading,
    detailError,
    notice,
    openDetail,
    retryDetail,
    closeDetail,
    setNotice,
    dispose,
  }
}
