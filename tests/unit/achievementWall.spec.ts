import type {
  AchievementDetail,
  AchievementListItem,
  AchievementListResult,
} from '@/shared/api/achievements'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  CATEGORY_OPTIONS,
  categoryLabelOf,
  formatEventDate,
  formatEventMonth,
  PAGE_SIZE,
  useAchievementWall,
} from '@/views/school/achievements/composables/useAchievementWall'

const api = vi.hoisted(() => ({
  getAchievements: vi.fn(),
  getAchievementDetail: vi.fn(),
}))

vi.mock('@/shared/api/achievements', () => ({
  getAchievements: api.getAchievements,
  getAchievementDetail: api.getAchievementDetail,
}))

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

function item(over: Partial<AchievementListItem> = {}): AchievementListItem {
  return {
    id: '1',
    title: '蓝桥杯',
    category: 'contest',
    categoryLabel: '',
    level: '国家级',
    issuer: '',
    eventAt: '2026-09-21',
    thumbnailUrl: null,
    fileCount: 1,
    updatedAt: '',
    ...over,
  }
}

function listResult(over: Partial<AchievementListResult> = {}): AchievementListResult {
  return {
    list: [item()],
    counts: { all: 5, honor: 2, contest: 1, practice: 1, research: 0, completion: 1, other: 0 },
    pagination: { page: 1, per_page: PAGE_SIZE, total: 5, total_pages: 1 },
    ...over,
  }
}

function detail(over: Partial<AchievementDetail> = {}): AchievementDetail {
  return {
    id: 'a1',
    title: '蓝桥杯',
    category: 'contest',
    categoryLabel: '竞赛',
    level: '',
    issuer: '',
    certificateNo: null,
    participantRole: null,
    eventAt: '2026-09-21',
    semester: null,
    evidenceFileIds: [501],
    extra: {},
    attachments: [],
    fields: [],
    updatedAt: '',
    ...over,
  }
}

beforeEach(() => {
  api.getAchievements.mockReset()
  api.getAchievementDetail.mockReset()
})

describe('成果墙展示辅助', () => {
  it('每页 8 张，分类包含文档全部六类及全部', () => {
    expect(PAGE_SIZE).toBe(8)
    expect(CATEGORY_OPTIONS.map((option) => option.value)).toEqual([
      'all',
      'honor',
      'contest',
      'practice',
      'research',
      'completion',
      'other',
    ])
  })

  it('日期格式化与分类文案兜底', () => {
    expect(formatEventMonth('2026-09-21T10:00:00')).toBe('2026.09')
    expect(formatEventDate('2026-09-21T10:00:00')).toBe('2026.09.21')
    expect(formatEventDate(null)).toBe('')
    expect(categoryLabelOf({ category: 'honor', categoryLabel: '' })).toBe('荣誉')
    expect(categoryLabelOf({ category: 'other', categoryLabel: '其他证书' })).toBe('其他证书')
  })
})

describe('useAchievementWall', () => {
  it('首屏只发送文档支持的筛选参数，不发送 status/tag', async () => {
    api.getAchievements.mockResolvedValue(listResult())
    const wall = useAchievementWall()
    wall.refresh()
    await flush()

    expect(api.getAchievements).toHaveBeenCalledWith(
      {
        category: 'all',
        keyword: undefined,
        sort: 'date_desc',
        page: 1,
        per_page: PAGE_SIZE,
      },
      expect.any(AbortSignal),
    )
    expect(wall.items.value).toHaveLength(1)
    expect(wall.totalCount.value).toBe(5)
    expect(wall.hasMore.value).toBe(false)
    expect(wall.isEmpty.value).toBe(false)
  })

  it('关键词与分类变化都重置到第一页', async () => {
    api.getAchievements.mockResolvedValue(listResult())
    const wall = useAchievementWall()
    wall.setCategory('research')
    wall.setKeyword(' 数学建模 ')
    await flush()

    expect(api.getAchievements).toHaveBeenLastCalledWith(
      expect.objectContaining({ category: 'research', keyword: '数学建模', page: 1 }),
      expect.any(AbortSignal),
    )
  })

  it('空列表进入空态；请求失败进入可重试错误态', async () => {
    api.getAchievements.mockResolvedValue(
      listResult({ list: [], pagination: { page: 1, per_page: 8, total: 0, total_pages: 0 } }),
    )
    const wall = useAchievementWall()
    wall.refresh()
    await flush()
    expect(wall.isEmpty.value).toBe(true)

    api.getAchievements.mockRejectedValue(new Error('network'))
    wall.refresh()
    await flush()
    expect(wall.error.value).toBe(true)
    expect(wall.errorMode.value).toBe('reset')
    expect(wall.isEmpty.value).toBe(false)
  })

  it('详情保存 evidenceFileIds/extra，404 时关闭并提示', async () => {
    api.getAchievementDetail.mockResolvedValue(
      detail({ extra: { certificateName: '蓝桥杯', evidenceFileIds: [501] } }),
    )
    const wall = useAchievementWall()
    wall.openDetail('a1')
    await flush()
    expect(wall.detail.value?.evidenceFileIds).toEqual([501])
    expect(wall.detail.value?.extra.certificateName).toBe('蓝桥杯')

    api.getAchievementDetail.mockRejectedValue({ response: { status: 404 } })
    wall.openDetail('missing')
    await flush()
    expect(wall.detailId.value).toBeNull()
    expect(wall.notice.value).toContain('不存在')
  })
})
