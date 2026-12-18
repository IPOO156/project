/** 仅允许当前代次且页面仍可见的请求写回状态、启动轮询。 */
export function createLatestRequestGate() {
  let generation = 0
  let active = true

  return {
    begin(): number {
      return ++generation
    },
    invalidate(): void {
      generation += 1
    },
    setActive(value: boolean): void {
      active = value
    },
    canCommit(requestId: number, visible: boolean): boolean {
      return active && visible && requestId === generation
    },
  }
}

export type GradePollingName = 'history' | 'detail'

/** 同名任务最多一个 interval；停止与卸载清理均可重复调用。 */
export function createPollingTimers() {
  const timers = new Map<GradePollingName, ReturnType<typeof setInterval>>()

  return {
    start(name: GradePollingName, callback: () => void, intervalMs: number): boolean {
      if (timers.has(name)) return false
      timers.set(name, setInterval(callback, intervalMs))
      return true
    },
    stop(name: GradePollingName): void {
      const timer = timers.get(name)
      if (timer == null) return
      clearInterval(timer)
      timers.delete(name)
    },
    stopAll(): void {
      for (const timer of timers.values()) clearInterval(timer)
      timers.clear()
    },
    has(name: GradePollingName): boolean {
      return timers.has(name)
    },
  }
}
