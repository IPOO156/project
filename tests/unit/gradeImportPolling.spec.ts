import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createLatestRequestGate,
  createPollingTimers,
} from '@/views/teacher/archive/gradeImportPolling'

afterEach(() => {
  vi.useRealTimers()
})

describe('createLatestRequestGate', () => {
  it('关闭或失效后，旧请求即使晚到也不能提交或启动轮询', () => {
    const gate = createLatestRequestGate()
    const first = gate.begin()
    expect(gate.canCommit(first, true)).toBe(true)

    gate.invalidate()
    const second = gate.begin()

    expect(gate.canCommit(first, true)).toBe(false)
    expect(gate.canCommit(second, false)).toBe(false)
    expect(gate.canCommit(second, true)).toBe(true)
  })
})

describe('createPollingTimers', () => {
  it('同一轮询重复 start 不叠加定时器，stopAll 可重复调用', () => {
    vi.useFakeTimers()
    const timers = createPollingTimers()
    const loadHistory = vi.fn()

    expect(timers.start('history', loadHistory, 3000)).toBe(true)
    expect(timers.start('history', loadHistory, 3000)).toBe(false)
    expect(timers.has('history')).toBe(true)

    vi.advanceTimersByTime(9000)
    expect(loadHistory).toHaveBeenCalledTimes(3)

    timers.stopAll()
    expect(timers.has('history')).toBe(false)
    expect(() => timers.stopAll()).not.toThrow()

    vi.advanceTimersByTime(9000)
    expect(loadHistory).toHaveBeenCalledTimes(3)
  })

  it('详情与列表定时器互不影响，可分别停止', () => {
    vi.useFakeTimers()
    const timers = createPollingTimers()
    const loadHistory = vi.fn()
    const loadDetail = vi.fn()

    timers.start('history', loadHistory, 3000)
    timers.start('detail', loadDetail, 3000)
    timers.stop('detail')
    timers.stop('detail')

    vi.advanceTimersByTime(3000)
    expect(loadHistory).toHaveBeenCalledTimes(1)
    expect(loadDetail).not.toHaveBeenCalled()
  })
})
