<script setup lang="ts">
import type { AnnualReportSection } from '@/shared/api/annual-report'
import { ChevronDown, ChevronUp, Sparkles } from 'lucide-vue-next'
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import ChapterDeck from './ChapterDeck.vue'
import ReportReveal from './ReportReveal.vue'

const props = defineProps<{ sections: AnnualReportSection[] }>()

/** 每个篇章默认展示前 4 条明细，其余折叠，避免年报页面过长 */
const PREVIEW_COUNT = 4
const expanded = reactive<Record<string, boolean>>({})

const SECTION_COLORS: Record<string, string> = {
  honor: '#c9975b',
  activity: '#5b7fa6',
  volunteer: '#5f8a6a',
  practice: '#8d6e63',
  study: '#7b6ea8',
}

const isDesktop = ref(false)
let mediaQuery: MediaQueryList | null = null
function syncDesktop(event?: MediaQueryListEvent) {
  isDesktop.value = event ? event.matches : Boolean(mediaQuery?.matches)
}

onMounted(() => {
  mediaQuery = window.matchMedia('(min-width: 960px)')
  syncDesktop()
  mediaQuery.addEventListener('change', syncDesktop)
})

onBeforeUnmount(() => {
  mediaQuery?.removeEventListener('change', syncDesktop)
})

const visibleSections = computed(() =>
  props.sections
    .filter((section) => section.count > 0 || section.items.length > 0)
    .map((section) => ({
      ...section,
      color: SECTION_COLORS[section.code] ?? '#8a94a6',
      items: [...section.items].sort(
        (a, b) => Number(Boolean(b.highlight)) - Number(Boolean(a.highlight)),
      ),
    })),
)

/** 桌面端 ≥960px 且有多个篇章时启用滚动驱动的横向篇章舞台，移动端保持纵向阅读 */
const useDeck = computed(() => isDesktop.value && visibleSections.value.length > 1)

function visibleItems(section: AnnualReportSection) {
  if (expanded[section.code]) return section.items
  return section.items.slice(0, PREVIEW_COUNT)
}

function toggle(code: string) {
  expanded[code] = !expanded[code]
}

function chapterIndex(index: number): string {
  return String(index + 1).padStart(2, '0')
}
</script>

<template>
  <ChapterDeck v-if="useDeck" :sections="visibleSections" />
  <section v-else-if="visibleSections.length" class="sections" aria-label="成长篇章">
    <div class="sections__head">
      <span class="sections__eyebrow">CHAPTERS</span>
      <div class="sections__head-row">
        <h2 class="sections__title">成长篇章</h2>
        <span class="sections__sub">往下看，这些都是你今年做过的事</span>
      </div>
    </div>

    <div class="sections__list">
      <ReportReveal
        v-for="(section, index) in visibleSections"
        :key="section.code"
        :delay="index * 70"
      >
        <template #default="{ visible }">
          <article
            class="chapter"
            :class="{ 'is-visible': visible }"
            :style="{ '--section-color': section.color }"
          >
            <header class="chapter__head">
              <span class="chapter__index" aria-hidden="true">{{ chapterIndex(index) }}</span>
              <div class="chapter__heading">
                <span class="chapter__english">{{ section.englishName }}</span>
                <div class="chapter__title-row">
                  <h3 class="chapter__name">{{ section.name }}</h3>
                  <span class="chapter__count">{{ section.count }} 件</span>
                </div>
                <p v-if="section.tagline" class="chapter__tagline">{{ section.tagline }}</p>
              </div>
            </header>

            <div class="chapter__body">
              <p v-if="section.summary" class="chapter__summary">{{ section.summary }}</p>

              <ul v-if="section.items.length" class="item-list">
                <li
                  v-for="(item, itemIndex) in visibleItems(section)"
                  :key="item.id"
                  class="item"
                  :class="{ 'is-highlight': item.highlight }"
                  :style="{ '--item-index': itemIndex }"
                >
                  <div class="item__top">
                    <span class="item__date">{{
                      item.dateLabel || item.period || item.date || '—'
                    }}</span>
                    <span v-if="item.typeLabel" class="item__type">{{ item.typeLabel }}</span>
                    <span v-if="item.highlight" class="item__highlight">
                      <Sparkles :size="11" aria-hidden="true" />
                      年度高光
                    </span>
                  </div>
                  <h4 class="item__title">{{ item.title }}</h4>
                  <p v-if="item.subtitle || item.metric" class="item__meta">
                    <span v-if="item.subtitle">{{ item.subtitle }}</span>
                    <span v-if="item.metric" class="item__metric">{{ item.metric }}</span>
                  </p>
                  <p v-if="item.description" class="item__desc">{{ item.description }}</p>
                  <div v-if="item.tags?.length" class="item__tags">
                    <span v-for="tag in item.tags" :key="tag" class="item__tag">{{ tag }}</span>
                  </div>
                </li>
              </ul>

              <p v-else class="chapter__empty">今年这块还没有新故事</p>

              <button
                v-if="section.items.length > PREVIEW_COUNT"
                type="button"
                class="chapter__toggle"
                :aria-expanded="Boolean(expanded[section.code])"
                @click="toggle(section.code)"
              >
                <template v-if="expanded[section.code]">
                  收起明细
                  <ChevronUp :size="14" aria-hidden="true" />
                </template>
                <template v-else>
                  展开全部 {{ section.items.length }} 条
                  <ChevronDown :size="14" aria-hidden="true" />
                </template>
              </button>
            </div>
          </article>
        </template>
      </ReportReveal>
    </div>
  </section>
</template>

<style scoped lang="scss">
.sections {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.sections__head {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.sections__eyebrow {
  color: var(--mc-accent);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.2em;
}

.sections__head-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.sections__title {
  margin: 0;
  color: var(--mc-text-primary);
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: 22px;
  font-weight: 700;
}

.sections__sub {
  color: var(--mc-text-secondary);
  font-size: 12px;
}

.sections__list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.chapter {
  position: relative;
  display: grid;
  grid-template-columns: 190px minmax(0, 1fr);
  gap: 12px 28px;
  padding: 24px 26px 22px 28px;
  border: 1px solid var(--mc-border);
  border-left: 3px solid var(--section-color);
  border-radius: $radius-xl;
  background: var(--mc-bg-card);
}

.chapter__head {
  position: sticky;
  top: 88px;
  align-self: start;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.chapter__index {
  color: color-mix(in srgb, var(--section-color) 38%, transparent);
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: 46px;
  font-weight: 700;
  line-height: 0.9;
  letter-spacing: -0.02em;
}

.chapter__heading {
  min-width: 0;
}

.chapter__english {
  display: block;
  color: var(--section-color);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.18em;
}

.chapter__title-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-top: 4px;
}

.chapter__name {
  margin: 0;
  color: var(--mc-text-primary);
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: 22px;
  font-weight: 700;
}

.chapter__count {
  color: var(--mc-text-secondary);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.chapter__tagline {
  margin: 6px 0 0;
  color: var(--mc-text-secondary);
  font-size: 12px;
  line-height: 1.7;
}

.chapter__body {
  min-width: 0;
}

.chapter__summary {
  margin: 0;
  color: var(--mc-text-primary);
  font-size: 13px;
  line-height: 1.85;
}

.item-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 14px 0 0;
  padding: 0;
  list-style: none;
}

.item {
  padding: 12px 14px;
  border: 1px solid var(--mc-border);
  border-radius: $radius-lg;
  background: var(--el-fill-color-light);
  opacity: 0;
  transform: translateY(10px);
  transition:
    opacity 0.45s ease,
    transform 0.45s cubic-bezier(0.22, 0.61, 0.36, 1),
    border-color 0.2s ease;
  transition-delay: calc(var(--item-index, 0) * 55ms + 140ms);

  &.is-highlight {
    border-color: color-mix(in srgb, var(--section-color) 42%, var(--mc-border));
    background: color-mix(in srgb, var(--section-color) 6%, var(--mc-bg-card));
  }
}

.chapter.is-visible .item {
  opacity: 1;
  transform: none;
}

.item__top {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.item__date {
  color: var(--mc-text-secondary);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.item__type {
  padding: 1px 6px;
  border: 1px solid var(--mc-border);
  border-radius: 4px;
  color: var(--mc-text-secondary);
  font-size: 10px;
  line-height: 1.6;
}

.item__highlight {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin-left: auto;
  color: var(--section-color);
  font-size: 10px;
  font-weight: 600;
  white-space: nowrap;
}

.item__title {
  margin: 6px 0 0;
  color: var(--mc-text-primary);
  font-size: 14px;
  font-weight: 600;
  line-height: 1.55;
}

.item__meta {
  display: flex;
  align-items: baseline;
  gap: 10px;
  flex-wrap: wrap;
  margin: 4px 0 0;
  color: var(--mc-text-secondary);
  font-size: 12px;
}

.item__metric {
  color: var(--mc-primary);
  font-weight: 500;
}

.item__desc {
  margin: 5px 0 0;
  color: var(--mc-text-secondary);
  font-size: 12px;
  line-height: 1.7;
}

.item__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 7px;
}

.item__tag {
  padding: 1px 7px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--mc-primary) 8%, transparent);
  color: var(--mc-primary);
  font-size: 10px;
  line-height: 1.7;
}

.chapter__empty {
  margin: 14px 0 0;
  color: var(--mc-text-secondary);
  font-size: 12px;
}

.chapter__toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 12px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--mc-primary);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;

  &:hover {
    text-decoration: underline;
    text-underline-offset: 2px;
  }
}

@media (max-width: 900px) {
  .chapter {
    grid-template-columns: 1fr;
    gap: 14px;
  }

  .chapter__head {
    position: static;
    flex-direction: row;
    align-items: flex-end;
    gap: 14px;
  }

  .chapter__index {
    font-size: 38px;
  }
}

@media (max-width: 640px) {
  .chapter {
    padding: 18px 16px 16px;
  }
}
</style>
