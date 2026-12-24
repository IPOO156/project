<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = withDefaults(
  defineProps<{
    /** 变为 true 时放一次礼花，放完自动停止（不做循环） */
    active: boolean
    count?: number
  }>(),
  { count: 120 },
)

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  gravity: number
  drag: number
  size: number
  rotation: number
  spin: number
  life: number
  decay: number
  color: string
  round: boolean
}

const COLORS = ['212,165,116', '248,250,252', '91,127,166', '232,203,166', '95,138,106']
const canvasRef = ref<HTMLCanvasElement | null>(null)
let ctx: CanvasRenderingContext2D | null = null
let particles: Particle[] = []
let frame = 0
let lastTime = 0
let width = 0
let height = 0

function resize() {
  const canvas = canvasRef.value
  if (!canvas) return
  const rect = canvas.getBoundingClientRect()
  width = Math.max(1, rect.width)
  height = Math.max(1, rect.height)
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
  canvas.width = Math.round(width * dpr)
  canvas.height = Math.round(height * dpr)
  ctx = canvas.getContext('2d')
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
}

function random(min: number, max: number) {
  return min + Math.random() * (max - min)
}

function fire() {
  resize()
  if (!ctx) return
  const total = window.innerWidth < 700 ? Math.round(props.count * 0.55) : props.count
  for (let i = 0; i < total; i += 1) {
    const fromLeft = i % 2 === 0
    particles.push({
      x: fromLeft ? width * 0.1 : width * 0.9,
      y: height * 0.72,
      vx: (fromLeft ? 1 : -1) * random(2.4, 9),
      vy: random(-15, -6),
      gravity: random(0.13, 0.2),
      drag: 0.986,
      size: random(3, 7),
      rotation: Math.random() * Math.PI,
      spin: random(-0.18, 0.18),
      life: 1,
      decay: random(0.0045, 0.0075),
      color: COLORS[i % COLORS.length] ?? COLORS[0]!,
      round: i % 4 === 0,
    })
  }
  lastTime = performance.now()
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(tick)
}

function tick(now: number) {
  if (!ctx) return
  const elapsed = Math.min(32, now - lastTime) / 16.667
  lastTime = now
  ctx.clearRect(0, 0, width, height)

  for (const particle of particles) {
    particle.vx *= particle.drag
    particle.vy = particle.vy * particle.drag + particle.gravity * elapsed
    particle.x += particle.vx * elapsed
    particle.y += particle.vy * elapsed
    particle.rotation += particle.spin * elapsed
    particle.life -= particle.decay * elapsed
  }
  particles = particles.filter((particle) => particle.life > 0 && particle.y < height + 30)

  for (const particle of particles) {
    ctx.save()
    ctx.translate(particle.x, particle.y)
    ctx.rotate(particle.rotation)
    ctx.globalAlpha = Math.max(0, Math.min(1, particle.life))
    ctx.fillStyle = `rgba(${particle.color},0.92)`
    if (particle.round) {
      ctx.beginPath()
      ctx.arc(0, 0, particle.size / 2, 0, Math.PI * 2)
      ctx.fill()
    } else {
      ctx.fillRect(-particle.size / 2, -particle.size / 4, particle.size, particle.size / 2)
    }
    ctx.restore()
  }

  if (particles.length > 0) {
    frame = requestAnimationFrame(tick)
  } else {
    ctx.clearRect(0, 0, width, height)
    frame = 0
  }
}

function stop() {
  cancelAnimationFrame(frame)
  frame = 0
  particles = []
  if (ctx) ctx.clearRect(0, 0, width, height)
}

watch(
  () => props.active,
  (active) => {
    if (active) {
      window.setTimeout(() => {
        if (props.active) fire()
      }, 120)
    } else {
      stop()
    }
  },
)

onMounted(() => {
  resize()
  window.addEventListener('resize', resize, { passive: true })
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', resize)
  stop()
})
</script>

<template>
  <canvas ref="canvasRef" class="report-confetti" aria-hidden="true" />
</template>

<style scoped lang="scss">
.report-confetti {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
</style>
