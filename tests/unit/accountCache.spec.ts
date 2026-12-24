// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readAccountCache, writeAccountCache } from '@/shared/utils/accountCache'

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('accountCache 存储异常隔离', () => {
  it('清理旧 localStorage 失败时仍返回 sessionStorage 中的值', () => {
    sessionStorage.setItem('identity', 'session-value')
    const originalRemove = Storage.prototype.removeItem
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(function (
      this: Storage,
      key: string,
    ) {
      if (this === localStorage) throw new Error('local unavailable')
      return originalRemove.call(this, key)
    })

    expect(readAccountCache('identity')).toBe('session-value')
  })

  it('目标 sessionStorage 写入失败时，仍清除旧 localStorage 身份', () => {
    localStorage.setItem('identity', 'old-local')
    const originalSet = Storage.prototype.setItem
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
      this: Storage,
      key: string,
      value: string,
    ) {
      if (this === sessionStorage) throw new Error('session quota exceeded')
      return originalSet.call(this, key, value)
    })

    expect(() => writeAccountCache('identity', 'new-session', false)).not.toThrow()
    expect(localStorage.getItem('identity')).toBeNull()
  })

  it('删除另一处旧副本失败时，仍写入目标 sessionStorage', () => {
    localStorage.setItem('identity', 'old-local')
    const originalRemove = Storage.prototype.removeItem
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(function (
      this: Storage,
      key: string,
    ) {
      if (this === localStorage) throw new Error('local unavailable')
      return originalRemove.call(this, key)
    })

    expect(() => writeAccountCache('identity', 'new-session', false)).not.toThrow()
    expect(sessionStorage.getItem('identity')).toBe('new-session')
  })
})
