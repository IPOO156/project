<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = withDefaults(
  defineProps<{
    value: number
    decimals?: number
    duration?: number
  }>(),
  { decimals: 0, duration: 1100 },
)

const root = ref<HTMLElement | null>(null)
const display = ref(0)
let observer: IntersectionObserver | null = null
let raf = 0
let started = false

function run() {
  if (started) return
  started = true
  const target = Number.isFinite(props.value) ? props.value : 0
  if (typeof window === 'undefined' || !('requestAnimationFrame' in window)) {
    display.value = target
    return
  }
  const begin = performance.now()
  const step = (now: number) => {
    const progress = Math.min(1, (now - begin) / props.duration)
    const eased = 1 - (1 - progress) ** 3
    display.value = target * eased
    if (progress < 1) {
      raf = requestAnimationFrame(step)
    } else {
      display.value = target
    }
  }
  raf = requestAnimationFrame(step)
}

onMounted(() => {
  if (!('IntersectionObserver' in window)) {
    display.value = props.value
    return
  }
  const rootEl =
    (root.value?.closest('[data-report-scroll]') as HTMLElement | null) ??
    (document.querySelector('.layout__content') as HTMLElement | null)
  observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      run()
      observer?.disconnect()
      observer = null
    },
    { threshold: 0.25, root: rootEl },
  )
  window.setTimeout(() => {
    if (observer && root.value) observer.observe(root.value)
  }, 60)
})

watch(
  () => props.value,
  (value) => {
    if (!started) return
    cancelAnimationFrame(raf)
    display.value = Number.isFinite(value) ? value : 0
  },
)

onBeforeUnmount(() => {
  observer?.disconnect()
  observer = null
  cancelAnimationFrame(raf)
})

const text = computed(() => {
  const value = Number.isFinite(display.value) ? display.value : 0
  return props.decimals > 0 ? value.toFixed(props.decimals) : String(Math.round(value))
})
</script>

<template>
  <span ref="root" class="count-up">{{ text }}</span>
</template>

<style scoped lang="scss">
.count-up {
  font-variant-numeric: tabular-nums;
}
</style>
