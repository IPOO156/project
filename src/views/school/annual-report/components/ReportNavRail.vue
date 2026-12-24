<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

interface RailSection {
  id: string
  label: string
}

const SECTIONS: RailSection[] = [
  { id: 'report-cover', label: '封面' },
  { id: 'report-prologue', label: '序章' },
  { id: 'report-numbers', label: '年度数字' },
  { id: 'report-persona', label: 'AI 年度画像' },
  { id: 'report-highlights', label: '高光时刻' },
  { id: 'report-seasons', label: '四季篇章' },
  { id: 'report-chapters', label: '成长篇章' },
  { id: 'report-certificates', label: '证书与荣誉' },
  { id: 'report-footprints', label: '年度足迹' },
  { id: 'report-learning', label: '学业收获' },
  { id: 'report-keywords', label: '年度关键词' },
  { id: 'report-closing', label: '写在最后' },
  { id: 'report-full', label: '完整报告' },
]

const rootRef = ref<HTMLElement | null>(null)
const activeId = ref(SECTIONS[0]!.id)
const visibleSections = ref<RailSection[]>([...SECTIONS])
const progress = ref(0)
let scrollEl: HTMLElement | null = null
let raf = 0
let sectionObserver: IntersectionObserver | null = null

const activeIndex = computed(() =>
  Math.max(
    0,
    visibleSections.value.findIndex((item) => item.id === activeId.value),
  ),
)
const progressPercent = computed(() => `${Math.round(progress.value * 100)}%`)

function updateProgress() {
  if (!scrollEl) return
  const top = scrollEl.scrollTop
  const max = Math.max(1, scrollEl.scrollHeight - scrollEl.clientHeight)
  progress.value = Math.min(1, Math.max(0, top / max))
}

function onScroll() {
  cancelAnimationFrame(raf)
  raf = requestAnimationFrame(updateProgress)
}

function jumpTo(id: string) {
  const target = document.getElementById(id)
  if (!target) return
  activeId.value = id
  target.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

onMounted(() => {
  const host = rootRef.value?.closest('.ar-dialog') as HTMLElement | null
  scrollEl =
    (host?.querySelector('[data-report-scroll]') as HTMLElement | null) ??
    (document.querySelector('[data-report-scroll]') as HTMLElement | null) ??
    (document.querySelector('.layout__content') as HTMLElement | null)
  scrollEl?.addEventListener('scroll', onScroll, { passive: true })
  updateProgress()

  if (!('IntersectionObserver' in window)) return
  const elements = SECTIONS.map((item) => document.getElementById(item.id)).filter(
    (el): el is HTMLElement => Boolean(el),
  )
  if (elements.length === 0) return
  visibleSections.value = SECTIONS.filter((item) => elements.some((el) => el.id === item.id))
  if (!visibleSections.value.some((item) => item.id === activeId.value)) {
    activeId.value = visibleSections.value[0]?.id ?? activeId.value
  }
  sectionObserver = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]
      if (visible?.target.id) activeId.value = visible.target.id
    },
    {
      root: scrollEl,
      rootMargin: '-18% 0px -55% 0px',
      threshold: [0, 0.15, 0.4, 0.75],
    },
  )
  elements.forEach((el) => sectionObserver?.observe(el))
})

onBeforeUnmount(() => {
  scrollEl?.removeEventListener('scroll', onScroll)
  sectionObserver?.disconnect()
  sectionObserver = null
  cancelAnimationFrame(raf)
})
</script>

<template>
  <nav
    ref="rootRef"
    class="report-rail"
    :class="{ 'is-on-cover': activeId === 'report-cover' }"
    aria-label="报告章节导航"
  >
    <span class="report-rail__percent" aria-hidden="true">{{ progressPercent }}</span>
    <div class="report-rail__track" aria-hidden="true">
      <span class="report-rail__fill" :style="{ height: progressPercent }" />
    </div>
    <ul class="report-rail__list">
      <li v-for="(item, index) in visibleSections" :key="item.id" class="report-rail__item">
        <button
          type="button"
          class="report-rail__dot"
          :class="{ 'is-active': item.id === activeId, 'is-passed': index < activeIndex }"
          :aria-label="`跳转到${item.label}`"
          :aria-current="item.id === activeId ? 'true' : undefined"
          @click="jumpTo(item.id)"
        >
          <span class="report-rail__label">{{ item.label }}</span>
        </button>
      </li>
    </ul>
  </nav>
</template>

<style scoped lang="scss">
.report-rail {
  position: absolute;
  top: 50%;
  right: max(10px, calc((100vw - 1160px) / 2 - 38px));
  z-index: 6;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  transform: translateY(-50%);
  transition:
    opacity 0.35s ease,
    visibility 0.35s ease;

  &.is-on-cover {
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
  }
}

.report-rail__percent {
  color: var(--mc-text-secondary);
  font-size: 10px;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.04em;
  opacity: 0.75;
}

.report-rail__track {
  position: relative;
  width: 2px;
  height: 46px;
  overflow: hidden;
  border-radius: 999px;
  background: color-mix(in srgb, var(--mc-border) 80%, transparent);
}

.report-rail__fill {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  border-radius: 999px;
  background: var(--mc-accent);
  transition: height 0.18s linear;
}

.report-rail__list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.report-rail__item {
  position: relative;
  display: flex;
  justify-content: center;
}

.report-rail__dot {
  position: relative;
  width: 10px;
  height: 10px;
  padding: 0;
  border: 1.5px solid color-mix(in srgb, var(--mc-text-secondary) 55%, transparent);
  border-radius: 50%;
  background: var(--mc-bg-page);
  cursor: pointer;
  transition:
    border-color 0.22s ease,
    background-color 0.22s ease,
    transform 0.22s ease;

  &::after {
    position: absolute;
    inset: -6px;
    content: '';
  }

  &:hover,
  &:focus-visible {
    border-color: var(--mc-accent);
    transform: scale(1.18);
    outline: none;
  }

  &.is-passed {
    border-color: color-mix(in srgb, var(--mc-accent) 70%, transparent);
    background: color-mix(in srgb, var(--mc-accent) 55%, var(--mc-bg-page));
  }

  &.is-active {
    border-color: var(--mc-accent);
    background: var(--mc-accent);
    box-shadow: 0 0 0 4px color-mix(in srgb, var(--mc-accent) 18%, transparent);
    transform: scale(1.15);
  }
}

.report-rail__label {
  position: absolute;
  top: 50%;
  right: 18px;
  padding: 4px 9px;
  border: 1px solid var(--mc-border);
  border-radius: $radius-base;
  background: var(--mc-bg-card);
  color: var(--mc-text-primary);
  font-size: 11px;
  line-height: 1.4;
  white-space: nowrap;
  opacity: 0;
  pointer-events: none;
  transform: translate(6px, -50%);
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
  box-shadow: $shadow-sm;
}

.report-rail__dot:hover .report-rail__label,
.report-rail__dot:focus-visible .report-rail__label {
  opacity: 1;
  transform: translate(0, -50%);
}

@media (max-width: 1240px) {
  .report-rail {
    display: none;
  }
}
</style>
