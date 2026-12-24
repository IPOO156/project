<script setup lang="ts">
import type { AnnualReportSection } from '@/shared/api/annual-report'
import { Sparkles } from 'lucide-vue-next'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

type DeckSection = AnnualReportSection & { color: string }

const props = defineProps<{ sections: DeckSection[] }>()

const stageRef = ref<HTMLElement | null>(null)
const viewportRef = ref<HTMLElement | null>(null)
const position = ref(0)
let scrollEl: HTMLElement | null = null
let raf = 0
let resizeObserver: ResizeObserver | null = null

const maxIndex = computed(() => Math.max(0, props.sections.length - 1))
const activeIndex = computed(() =>
  Math.min(maxIndex.value, Math.max(0, Math.round(position.value))),
)
const activeLabel = computed(() => {
  const section = props.sections[activeIndex.value]
  return `${String(activeIndex.value + 1).padStart(2, '0')} / ${String(props.sections.length).padStart(2, '0')}${
    section ? ` · ${section.name}` : ''
  }`
})
const progressPercent = computed(() =>
  maxIndex.value > 0 ? Math.min(100, Math.max(0, (position.value / maxIndex.value) * 100)) : 100,
)

function chapterIndex(index: number): string {
  return String(index + 1).padStart(2, '0')
}

function panelStyle(section: DeckSection, index: number) {
  const distance = Math.min(1, Math.abs(position.value - index))
  return {
    '--section-color': section.color,
    '--dist': distance.toFixed(3),
  }
}

function stickyOffset(): number {
  const viewport = viewportRef.value
  if (!viewport) return 16
  const top = Number.parseFloat(window.getComputedStyle(viewport).top)
  return Number.isFinite(top) ? top : 16
}

function updatePosition() {
  const stage = stageRef.value
  const viewport = viewportRef.value
  if (!scrollEl || !stage || !viewport) return
  const viewRect = scrollEl.getBoundingClientRect()
  const stageRect = stage.getBoundingClientRect()
  const offset = stickyOffset()
  const total = Math.max(1, stage.offsetHeight - viewport.offsetHeight)
  const scrolled = Math.min(Math.max(viewRect.top + offset - stageRect.top, 0), total)
  const progress = total > 0 ? scrolled / total : 0
  position.value = progress * maxIndex.value
}

function onScroll() {
  cancelAnimationFrame(raf)
  raf = requestAnimationFrame(updatePosition)
}

function jumpTo(index: number) {
  const stage = stageRef.value
  const viewport = viewportRef.value
  if (!scrollEl || !stage || !viewport || maxIndex.value <= 0) return
  const viewRect = scrollEl.getBoundingClientRect()
  const stageRect = stage.getBoundingClientRect()
  const offset = stickyOffset()
  const total = Math.max(1, stage.offsetHeight - viewport.offsetHeight)
  const stageTopInScroll = scrollEl.scrollTop + (stageRect.top - viewRect.top)
  const target =
    stageTopInScroll -
    offset +
    (Math.min(Math.max(index, 0), maxIndex.value) / maxIndex.value) * total
  scrollEl.scrollTo({ top: target, behavior: 'smooth' })
}

function bind() {
  scrollEl =
    (stageRef.value?.closest('[data-report-scroll]') as HTMLElement | null) ??
    (document.querySelector('[data-report-scroll]') as HTMLElement | null) ??
    (document.querySelector('.layout__content') as HTMLElement | null)
  scrollEl?.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onScroll, { passive: true })
  if (typeof ResizeObserver !== 'undefined' && stageRef.value) {
    resizeObserver = new ResizeObserver(() => onScroll())
    resizeObserver.observe(stageRef.value)
  }
  updatePosition()
}

function unbind() {
  scrollEl?.removeEventListener('scroll', onScroll)
  window.removeEventListener('resize', onScroll)
  resizeObserver?.disconnect()
  resizeObserver = null
  cancelAnimationFrame(raf)
}

onMounted(() => {
  void nextTick(bind)
})

watch(
  () => props.sections.length,
  () => {
    void nextTick(updatePosition)
  },
)

onBeforeUnmount(unbind)
</script>

<template>
  <section class="chapters-deck" aria-label="成长篇章">
    <div class="chapters-deck__head">
      <div>
        <span class="chapters-deck__eyebrow">CHAPTERS</span>
        <div class="chapters-deck__head-row">
          <h2 class="chapters-deck__title">成长篇章</h2>
          <span class="chapters-deck__sub">往下滑，看看你今年都干了些什么</span>
        </div>
      </div>
      <span class="chapters-deck__counter">{{ activeLabel }}</span>
    </div>

    <div ref="stageRef" class="chapters-deck__stage" :style="{ '--deck-count': sections.length }">
      <div ref="viewportRef" class="chapters-deck__viewport">
        <div class="chapters-deck__clip">
          <div class="chapters-deck__track" :style="{ '--position': position }">
            <article
              v-for="(section, index) in sections"
              :key="section.code"
              class="deck-panel"
              :class="{ 'is-active': index === activeIndex }"
              :style="panelStyle(section, index)"
            >
              <span class="deck-panel__watermark" aria-hidden="true">{{
                chapterIndex(index)
              }}</span>

              <div class="deck-panel__intro">
                <span class="deck-panel__english">{{ section.englishName }}</span>
                <div class="deck-panel__title-row">
                  <h3 class="deck-panel__name">{{ section.name }}</h3>
                  <span class="deck-panel__count">{{ section.count }} 件</span>
                </div>
                <p v-if="section.tagline" class="deck-panel__tagline">{{ section.tagline }}</p>
                <p class="deck-panel__summary">{{ section.summary }}</p>
              </div>

              <ul class="deck-panel__items">
                <li
                  v-for="(item, itemIndex) in section.items.slice(0, 3)"
                  :key="item.id"
                  class="deck-item"
                  :class="{ 'is-highlight': item.highlight }"
                  :style="{ '--item-index': itemIndex }"
                >
                  <div class="deck-item__top">
                    <span class="deck-item__date">
                      {{ item.dateLabel || item.period || item.date || '—' }}
                    </span>
                    <span v-if="item.typeLabel" class="deck-item__type">{{ item.typeLabel }}</span>
                    <Sparkles
                      v-if="item.highlight"
                      :size="11"
                      class="deck-item__spark"
                      aria-hidden="true"
                    />
                  </div>
                  <h4 class="deck-item__title">{{ item.title }}</h4>
                  <p v-if="item.subtitle || item.metric" class="deck-item__meta">
                    <span v-if="item.subtitle">{{ item.subtitle }}</span>
                    <span v-if="item.metric" class="deck-item__metric">{{ item.metric }}</span>
                  </p>
                  <p v-if="item.description" class="deck-item__desc">{{ item.description }}</p>
                </li>
              </ul>

              <p v-if="section.items.length > 3" class="deck-panel__more">
                还有 {{ section.items.length - 3 }} 件 · 完整明细见「完整报告」
              </p>
            </article>
          </div>
        </div>

        <div class="chapters-deck__pager" role="tablist" aria-label="篇章切换">
          <button
            v-for="(section, index) in sections"
            :key="section.code"
            type="button"
            role="tab"
            class="deck-pager__btn"
            :class="{ 'is-active': index === activeIndex }"
            :aria-selected="index === activeIndex"
            :style="{ '--section-color': section.color }"
            @click="jumpTo(index)"
          >
            <span class="deck-pager__num">{{ chapterIndex(index) }}</span>
            <span class="deck-pager__label">{{ section.name }}</span>
          </button>
          <span class="deck-pager__line" aria-hidden="true">
            <i :style="{ width: `${progressPercent}%` }" />
          </span>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped lang="scss">
.chapters-deck {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.chapters-deck__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.chapters-deck__eyebrow {
  display: block;
  color: var(--mc-accent);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.2em;
}

.chapters-deck__head-row {
  display: flex;
  align-items: baseline;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 4px;
}

.chapters-deck__title {
  margin: 0;
  color: var(--mc-text-primary);
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: 22px;
  font-weight: 700;
}

.chapters-deck__sub {
  color: var(--mc-text-secondary);
  font-size: 12px;
}

.chapters-deck__counter {
  color: var(--mc-text-secondary);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.08em;
}

.chapters-deck__stage {
  height: calc(var(--deck-count, 5) * 62vh + 42vh);
}

.chapters-deck__viewport {
  position: sticky;
  top: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: calc(100vh - 150px);
  min-height: 480px;
  max-height: 620px;
}

.chapters-deck__clip {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  border-radius: $radius-2xl;
}

.chapters-deck__track {
  display: flex;
  height: 100%;
  transform: translate3d(calc(var(--position, 0) * -100%), 0, 0);
  will-change: transform;
}

.deck-panel {
  position: relative;
  display: grid;
  grid-template-columns: minmax(240px, 0.86fr) minmax(0, 1.6fr);
  grid-template-rows: 1fr auto;
  flex: 0 0 100%;
  gap: 12px 32px;
  min-width: 0;
  height: 100%;
  padding: 30px 36px 22px;
  overflow: hidden;
  border: 1px solid var(--mc-border);
  border-top: 3px solid var(--section-color);
  border-radius: $radius-2xl;
  background:
    radial-gradient(
      90% 120% at 100% 0%,
      color-mix(in srgb, var(--section-color) 13%, transparent) 0%,
      transparent 58%
    ),
    var(--mc-bg-card);
  opacity: calc(1 - var(--dist, 0) * 0.85);
  transform: scale(calc(1 - var(--dist, 0) * 0.035));
  transform-origin: center;
  will-change: transform, opacity;
}

.deck-panel__watermark {
  position: absolute;
  top: 6px;
  right: 26px;
  color: color-mix(in srgb, var(--section-color) 15%, transparent);
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: 168px;
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.03em;
  user-select: none;
  pointer-events: none;
}

.deck-panel__intro {
  position: relative;
  grid-column: 1;
  grid-row: 1 / span 2;
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
}

.deck-panel__english {
  color: var(--section-color);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.2em;
}

.deck-panel__title-row {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin-top: 4px;
}

.deck-panel__name {
  margin: 0;
  color: var(--mc-text-primary);
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: 30px;
  font-weight: 700;
  line-height: 1.2;
}

.deck-panel__count {
  color: var(--mc-text-secondary);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.deck-panel__tagline {
  margin: 6px 0 0;
  color: var(--mc-text-secondary);
  font-size: 12px;
  letter-spacing: 0.02em;
}

.deck-panel__summary {
  margin: 10px 0 0;
  color: var(--mc-text-primary);
  font-size: 13px;
  line-height: 1.85;
}

.deck-panel__items {
  position: relative;
  grid-column: 2;
  grid-row: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 10px;
  min-height: 0;
  margin: 0;
  padding: 0;
  list-style: none;
}

.deck-item {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 12px 16px;
  border: 1px solid var(--mc-border);
  border-radius: $radius-lg;
  background: color-mix(in srgb, var(--mc-bg-card) 86%, transparent);
  backdrop-filter: blur(2px);

  &.is-highlight {
    border-color: color-mix(in srgb, var(--section-color) 46%, var(--mc-border));
    background: color-mix(in srgb, var(--section-color) 7%, var(--mc-bg-card));
  }
}

.deck-item__top {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.deck-item__date {
  color: var(--mc-text-secondary);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.deck-item__type {
  padding: 1px 6px;
  border: 1px solid var(--mc-border);
  border-radius: 4px;
  color: var(--mc-text-secondary);
  font-size: 10px;
  line-height: 1.6;
}

.deck-item__spark {
  margin-left: auto;
  color: var(--section-color);
}

.deck-item__title {
  margin: 8px 0 0;
  color: var(--mc-text-primary);
  font-size: 14px;
  font-weight: 600;
  line-height: 1.5;
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.deck-item__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 8px;
  margin: 6px 0 0;
  color: var(--mc-text-secondary);
  font-size: 11px;
  line-height: 1.5;
}

.deck-item__metric {
  color: var(--mc-primary);
  font-weight: 500;
}

.deck-item__desc {
  margin: 6px 0 0;
  color: var(--mc-text-secondary);
  font-size: 11px;
  line-height: 1.65;
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.deck-panel__more {
  position: relative;
  grid-column: 2;
  grid-row: 2;
  margin: 0;
  color: var(--mc-text-secondary);
  font-size: 11px;
  text-align: right;
}

.chapters-deck__pager {
  position: relative;
  display: flex;
  align-items: center;
  gap: 4px;
  padding-bottom: 8px;
}

.deck-pager__btn {
  display: inline-flex;
  align-items: baseline;
  gap: 5px;
  padding: 5px 10px;
  border: 0;
  border-radius: $radius-base;
  background: transparent;
  color: var(--mc-text-secondary);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  transition:
    color 0.2s ease,
    background-color 0.2s ease;

  &:hover {
    color: var(--mc-text-primary);
    background: var(--el-fill-color-light);
  }

  &:focus-visible {
    outline: 2px solid var(--mc-primary);
    outline-offset: 1px;
  }

  &.is-active {
    color: var(--mc-text-primary);
    background: color-mix(in srgb, var(--section-color) 10%, transparent);
    font-weight: 600;
  }
}

.deck-pager__num {
  color: var(--section-color);
  font-size: 10px;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.06em;
}

.deck-pager__line {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  height: 2px;
  overflow: hidden;
  border-radius: 999px;
  background: color-mix(in srgb, var(--mc-border) 70%, transparent);

  i {
    display: block;
    height: 100%;
    border-radius: 999px;
    background: var(--mc-accent);
    transition: width 0.12s linear;
  }
}

@media (max-height: 780px) and (min-width: 960px) {
  .deck-panel {
    gap: 12px;
    padding: 20px 26px 18px;
  }

  .deck-panel__watermark {
    font-size: 120px;
  }

  .deck-panel__name {
    font-size: 24px;
  }

  .deck-panel__summary {
    margin-top: 6px;
    line-height: 1.7;
  }

  .deck-item {
    padding: 10px 12px;
  }

  .deck-item__desc {
    -webkit-line-clamp: 1;
  }
}
</style>
