/** 单实例 RAF 循环：重复 start 幂等，stop 后旧帧也不能重新调度。 */
export function createRafLoop(update: () => void) {
  let rafId: number | null = null
  let running = false
  let generation = 0

  function frame(expectedGeneration: number) {
    if (!running || expectedGeneration !== generation) return
    update()
    if (!running || expectedGeneration !== generation) return
    rafId = requestAnimationFrame(() => frame(expectedGeneration))
  }

  return {
    start(): void {
      if (running) return
      running = true
      const currentGeneration = ++generation
      rafId = requestAnimationFrame(() => frame(currentGeneration))
    },
    stop(): void {
      running = false
      generation += 1
      if (rafId != null) cancelAnimationFrame(rafId)
      rafId = null
    },
    isRunning(): boolean {
      return running
    },
  }
}
