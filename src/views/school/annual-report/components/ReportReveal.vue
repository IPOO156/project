<script setup lang="ts">
import { ref } from 'vue'
import { useReveal } from '../composables/useReveal'

const props = withDefaults(defineProps<{ delay?: number }>(), { delay: 0 })
const root = ref<HTMLElement | null>(null)
const { isVisible } = useReveal(root)
</script>

<template>
  <div
    ref="root"
    class="report-reveal"
    :class="{ 'is-visible': isVisible }"
    :style="{ '--reveal-delay': `${props.delay}ms` }"
  >
    <slot :visible="isVisible" />
  </div>
</template>

<style scoped lang="scss">
.report-reveal {
  opacity: 0;
  transform: translateY(16px);
  transition:
    opacity 0.55s ease,
    transform 0.55s cubic-bezier(0.22, 0.61, 0.36, 1);
  transition-delay: var(--reveal-delay, 0ms);
  will-change: opacity, transform;
}

.report-reveal.is-visible {
  opacity: 1;
  transform: none;
}
</style>
