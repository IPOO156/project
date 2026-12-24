<script setup lang="ts">
import type { AnnualReportTimelineItem } from '@/shared/api/annual-report'
import { ChevronDown, ChevronUp } from 'lucide-vue-next'
import { computed, ref } from 'vue'

const props = defineProps<{ items: AnnualReportTimelineItem[] }>()

const PREVIEW_COUNT = 10
const expanded = ref(false)

const CATEGORY_COLORS: Record<string, string> = {
  honor: '#c9975b',
  activity: '#5b7fa6',
  volunteer: '#5f8a6a',
  practice: '#8d6e63',
  study: '#7b6ea8',
}

const visibleItems = computed(() =>
  expanded.value ? props.items : props.items.slice(0, PREVIEW_COUNT),
)

function dotColor(category: string): string {
  return CATEGORY_COLORS[category] ?? '#8a94a6'
}
</script>

<template>
  <section v-if="items.length" class="timeline" aria-label="年度成长时间线">
    <div class="timeline__head">
      <h2 class="timeline__title">年度足迹</h2>
      <span class="timeline__sub">按时间倒序 · 共 {{ items.length }} 个节点</span>
    </div>

    <ol class="timeline__list">
      <li v-for="(item, index) in visibleItems" :key="`${item.date}-${index}`" class="tl-item">
        <div class="tl-item__date">{{ item.dateLabel || item.date }}</div>
        <div class="tl-item__axis" aria-hidden="true">
          <span class="tl-item__dot" :style="{ borderColor: dotColor(item.category) }" />
        </div>
        <div class="tl-item__body">
          <div class="tl-item__top">
            <span class="tl-item__category" :style="{ color: dotColor(item.category) }">
              {{ item.categoryName }}
            </span>
            <span v-if="item.metric" class="tl-item__metric">{{ item.metric }}</span>
          </div>
          <p class="tl-item__title">{{ item.title }}</p>
          <p v-if="item.subtitle" class="tl-item__sub">{{ item.subtitle }}</p>
        </div>
      </li>
    </ol>

    <button
      v-if="items.length > PREVIEW_COUNT"
      type="button"
      class="timeline__toggle"
      :aria-expanded="expanded"
      @click="expanded = !expanded"
    >
      <template v-if="expanded">
        收起时间线
        <ChevronUp :size="14" aria-hidden="true" />
      </template>
      <template v-else>
        展开全部 {{ items.length }} 个节点
        <ChevronDown :size="14" aria-hidden="true" />
      </template>
    </button>
  </section>
</template>

<style scoped lang="scss">
.timeline {
  padding: 22px 24px;
  border: 1px solid var(--mc-border);
  border-radius: $radius-xl;
  background: var(--mc-bg-card);
}

.timeline__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.timeline__title {
  margin: 0;
  color: var(--mc-text-primary);
  font-size: 17px;
  font-weight: 700;
}

.timeline__sub {
  color: var(--mc-text-secondary);
  font-size: 12px;
}

.timeline__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.tl-item {
  display: grid;
  grid-template-columns: 86px 22px minmax(0, 1fr);
  gap: 0 8px;
  align-items: stretch;
}

.tl-item__date {
  padding-top: 2px;
  color: var(--mc-text-secondary);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  text-align: right;
  white-space: nowrap;
}

.tl-item__axis {
  position: relative;
  display: flex;
  justify-content: center;

  &::before {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 50%;
    width: 1px;
    background: var(--mc-border);
    content: '';
  }
}

.tl-item:first-child .tl-item__axis::before {
  top: 6px;
}

.tl-item:last-child .tl-item__axis::before {
  bottom: calc(100% - 8px);
}

.tl-item__dot {
  position: relative;
  z-index: 1;
  width: 9px;
  height: 9px;
  margin-top: 4px;
  border: 2px solid var(--mc-border);
  border-radius: 50%;
  background: var(--mc-bg-card);
}

.tl-item__body {
  min-width: 0;
  padding: 0 0 18px 8px;
}

.tl-item:last-child .tl-item__body {
  padding-bottom: 4px;
}

.tl-item__top {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
}

.tl-item__category {
  font-size: 11px;
  font-weight: 600;
}

.tl-item__metric {
  color: var(--mc-text-secondary);
  font-size: 11px;
}

.tl-item__title {
  margin: 3px 0 0;
  color: var(--mc-text-primary);
  font-size: 13px;
  font-weight: 500;
  line-height: 1.6;
}

.tl-item__sub {
  margin: 2px 0 0;
  color: var(--mc-text-secondary);
  font-size: 12px;
  line-height: 1.6;
}

.timeline__toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 10px;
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

@media (max-width: 640px) {
  .timeline {
    padding: 18px 16px;
  }

  .tl-item {
    grid-template-columns: 62px 18px minmax(0, 1fr);
    gap: 0 4px;
  }

  .tl-item__date {
    font-size: 11px;
  }
}
</style>
