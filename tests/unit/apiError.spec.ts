import { describe, expect, it } from 'vitest'
import { isApiEndpointMissing } from '@/shared/utils/apiError'

describe('isApiEndpointMissing', () => {
  it('仅把 404 且业务码 30001 识别为接口不存在', () => {
    expect(isApiEndpointMissing({ response: { status: 404, data: { code: 30001 } } })).toBe(true)
  })

  it('不把其他失败误判为接口不存在', () => {
    expect(isApiEndpointMissing({ response: { status: 404, data: { code: 40404 } } })).toBe(false)
    expect(isApiEndpointMissing({ response: { status: 403, data: { code: 30001 } } })).toBe(false)
    expect(isApiEndpointMissing(new Error('network'))).toBe(false)
    expect(isApiEndpointMissing(null)).toBe(false)
  })
})
