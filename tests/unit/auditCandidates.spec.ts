import { describe, expect, it } from 'vitest'
import { isApiEndpointMissing } from '@/shared/utils/apiError'

describe('审批候选人接口状态', () => {
  it('404/30001 可判定为未开放，其他错误保持普通失败', () => {
    expect(isApiEndpointMissing({ response: { status: 404, data: { code: 30001 } } })).toBe(true)
    expect(isApiEndpointMissing({ response: { status: 403, data: { code: 20005 } } })).toBe(false)
    expect(isApiEndpointMissing(new Error('empty candidates'))).toBe(false)
  })
})
