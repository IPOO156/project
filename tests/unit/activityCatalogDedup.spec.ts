// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ getActivities: vi.fn() }))

vi.mock('@/shared/api/activities', () => ({ getActivities: api.getActivities }))

const { getSubmissionRecords } = await import('@/shared/api/submission/record-query')
const { useFormRecords } = await import('@/shared/composables/useFormRecords')
const { getActivityCatalog, resetActivityCatalog } =
  await import('@/shared/api/submission/activity-catalog')
const { invalidateActivityCatalog } = await import('@/shared/api/submission/activityCatalogState')

describe('全量活动目录共享加载', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    localStorage.setItem('user_info_cache', JSON.stringify({ id: 2 }))
    api.getActivities.mockReset().mockResolvedValue({ list: [], total: 0 })
    resetActivityCatalog()
  })

  it('申报中心汇总与当前分类同时加载时，只请求一轮全量活动', async () => {
    const formRecords = useFormRecords('competition')
    const submissionRecordsPromise = getSubmissionRecords()

    await submissionRecordsPromise
    await vi.waitFor(() => expect(formRecords.loading.value).toBe(false))

    expect(api.getActivities).toHaveBeenCalledTimes(1)
  })

  it('写操作推进目录版本后，下一次普通加载也回源，不使用旧快照', async () => {
    await getSubmissionRecords()
    expect(api.getActivities).toHaveBeenCalledTimes(1)

    invalidateActivityCatalog()
    await getSubmissionRecords()

    expect(api.getActivities).toHaveBeenCalledTimes(2)
  })

  it('旧的强制刷新晚到时不得覆盖最新目录快照', async () => {
    const resolvers: Array<(value: { list: unknown[]; total: number }) => void> = []
    api.getActivities.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvers.push(resolve)
        }),
    )
    const oldRequest = getActivityCatalog(true)
    const newRequest = getActivityCatalog(true)
    await vi.waitFor(() => expect(resolvers).toHaveLength(2))

    resolvers[1]({ list: [{ id: 'new' }], total: 1 })
    await newRequest
    resolvers[0]({ list: [{ id: 'old' }], total: 1 })
    await oldRequest

    await expect(getActivityCatalog()).resolves.toEqual([{ id: 'new' }])
    expect(api.getActivities).toHaveBeenCalledTimes(2)
  })
})
