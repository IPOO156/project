import { describe, expect, it, vi } from 'vitest'

import { mapBackendEvent } from '@/views/school/growth-timeline/composables/useGrowthTimeline'

vi.mock('@/shared/api/archive', () => ({
  addTimelineEvent: vi.fn(),
  deleteTimelineEvent: vi.fn(),
  getTimelineEventDetail: vi.fn(),
  updateTimelineEvent: vi.fn(),
}))
vi.mock('@/shared/api/student', () => ({ getGrowthTimeline: vi.fn() }))

describe('成长时间轴来源失效状态', () => {
  it('保留 sourceInvalid、sourceStatus 与 sourceStatusLabel', () => {
    const event = mapBackendEvent({
      id: 9,
      eventName: '已失效的竞赛',
      sourceId: 168,
      sourceStatus: 4,
      sourceStatusLabel: '已撤销',
      sourceInvalid: true,
      statusLabel: '正常展示',
    })

    expect(event.sourceInvalid).toBe(true)
    expect(event.sourceStatus).toBe(4)
    expect(event.sourceStatusLabel).toBe('已撤销')
  })

  it('未失效节点不额外标记', () => {
    const event = mapBackendEvent({ id: 10, sourceInvalid: false, sourceStatusLabel: '已通过' })
    expect(event.sourceInvalid).toBe(false)
    expect(event.sourceStatusLabel).toBe('已通过')
  })
})
