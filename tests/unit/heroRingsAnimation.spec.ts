import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRafLoop } from '@/views/school/growth-timeline/composables/heroRingsAnimation'

let callbacks: Map<number, FrameRequestCallback>
let nextId: number

beforeEach(() => {
  callbacks = new Map()
  nextId = 1
  vi.stubGlobal(
    'requestAnimationFrame',
    vi.fn((callback: FrameRequestCallback) => {
      const id = nextId++
      callbacks.set(id, callback)
      return id
    }),
  )
  vi.stubGlobal(
    'cancelAnimationFrame',
    vi.fn((id: number) => {
      callbacks.delete(id)
    }),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function runFrame(id: number, time = 16) {
  const callback = callbacks.get(id)
  callbacks.delete(id)
  callback?.(time)
}

describe('createRafLoop', () => {
  it('重复 start 只注册一个 RAF，stop 后不再调度下一帧', () => {
    const update = vi.fn()
    const loop = createRafLoop(update)

    loop.start()
    loop.start()
    expect(requestAnimationFrame).toHaveBeenCalledTimes(1)
    expect(loop.isRunning()).toBe(true)

    runFrame(1)
    expect(update).toHaveBeenCalledTimes(1)
    expect(requestAnimationFrame).toHaveBeenCalledTimes(2)

    loop.stop()
    expect(cancelAnimationFrame).toHaveBeenCalledWith(2)
    expect(loop.isRunning()).toBe(false)

    runFrame(2)
    expect(update).toHaveBeenCalledTimes(1)
    expect(requestAnimationFrame).toHaveBeenCalledTimes(2)
  })

  it('stop 后可重新 start；旧帧不会重启第二条循环', () => {
    const loop = createRafLoop(vi.fn())
    loop.start()
    const staleFrame = callbacks.get(1)

    loop.stop()
    loop.start()
    expect(requestAnimationFrame).toHaveBeenCalledTimes(2)

    staleFrame?.(0)
    expect(requestAnimationFrame).toHaveBeenCalledTimes(2)

    loop.stop()
    loop.stop()
    expect(cancelAnimationFrame).toHaveBeenCalledTimes(2)
  })
})
