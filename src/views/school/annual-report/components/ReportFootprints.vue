<script setup lang="ts">
import type { AnnualReportDetail, AnnualReportTimelineItem } from '@/shared/api/annual-report'
import { ChevronDown, ChevronUp, MapPin } from 'lucide-vue-next'
import { computed, ref } from 'vue'
import { useReveal } from '../composables/useReveal'

const props = defineProps<{ report: AnnualReportDetail }>()

const KEY_COUNT = 6
const root = ref<HTMLElement | null>(null)
const showAll = ref(false)
const { isVisible } = useReveal(root)

const allItems = computed<AnnualReportTimelineItem[]>(() =>
  [...props.report.timeline]
    .filter((item) => Boolean(item.date))
    .sort((a, b) => a.date.localeCompare(b.date)),
)

const keyItems = computed<AnnualReportTimelineItem[]>(() => {
  const list = allItems.value
  if (list.length <= KEY_COUNT) return list
  const picked: AnnualReportTimelineItem[] = []
  for (let i = 0; i < KEY_COUNT; i += 1) {
    const index = Math.round((i * (list.length - 1)) / (KEY_COUNT - 1))
    const item = list[index]
    if (item && !picked.includes(item)) picked.push(item)
  }
  return picked
})

const visibleItems = computed(() => (showAll.value ? allItems.value : keyItems.value))

const activeMonths = computed(() => {
  const months = new Set(allItems.value.map((item) => item.date.slice(5, 7)))
  return months.size
})

const rangeLabel = computed(() => {
  const list = allItems.value
  if (list.length === 0) return ''
  const first = list[0]?.dateLabel || list[0]?.date || ''
  const last = list[list.length - 1]?.dateLabel || list[list.length - 1]?.date || ''
  return first === last ? first : `${first} — ${last}`
})
</script>

<template>
  <section
    v-if="allItems.length > 0"
    ref="root"
    class="footprints"
    :class="{ 'is-visible': isVisible }"
    aria-label="年度足迹"
  >
    <header class="footprints__head">
      <div>
        <span class="footprints__eyebrow">FOOTPRINTS OF THE YEAR</span>
        <div class="footprints__head-row">
          <h2 class="footprints__title">年度足迹</h2>
          <span class="footprints__sub">
            从 {{ rangeLabel }}，你在 {{ activeMonths }} 个月份里做了 {{ allItems.length }} 件事
          </span>
        </div>
      </div>
      <span class="footprints__badge">
        <MapPin :size="12" aria-hidden="true" />
        时间轴 · 按日期排序
      </span>
    </header>

    <div class="footprints__body">
      <span class="footprints__line" aria-hidden="true" />
      <ol class="footprints__list">
        <li
          v-for="(item, index) in visibleItems"
          :key="`${item.date}-${item.title}`"
          class="footprint"
          :style="{ '--i': index }"
        >
          <div class="footprint__date">
            <strong>{{ item.dateLabel || item.date.slice(5) }}</strong>
            <span>{{ item.date.slice(0, 4) }}</span>
          </div>
          <span class="footprint__dot" aria-hidden="true" />
          <div class="footprint__card">
            <span class="footprint__cat">{{ item.categoryName }}</span>
            <h3 class="footprint__title">{{ item.title }}</h3>
            <p class="footprint__meta">
              {{ item.dateLabel || item.date }}
              <template v-if="item.categoryName"> · {{ item.categoryName }}</template>
            </p>
          </div>
        </li>
      </ol>
    </div>

    <button
      v-if="allItems.length > KEY_COUNT"
      type="button"
      class="footprints__toggle"
      :aria-expanded="showAll"
      @click="showAll = !showAll"
    >
      <template v-if="showAll">
        收起足迹
        <ChevronUp :size="14" aria-hidden="true" />
      </template>
      <template v-else>
        展开全部 {{ allItems.length }} 个足迹
        <ChevronDown :size="14" aria-hidden="true" />
      </template>
    </button>
  </section>
</template>

<style scoped lang="scss">
.footprints {
  padding: 24px 26px 22px;
  border: 1px solid var(--mc-border, #e3e8ef);
  border-radius: $radius-xl;
  background: var(--mc-bg-card, #fff);
}

.footprints__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 18px;
}

.footprints__eyebrow {
  display: block;
  color: var(--mc-accent, #c9975b);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.2em;
}

.footprints__head-row {
  display: flex;
  align-items: baseline;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 4px;
}

.footprints__title {
  margin: 0;
  color: var(--mc-text-primary, #1b2a3d);
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: 22px;
  font-weight: 700;
}

.footprints__sub {
  color: var(--mc-text-secondary, #6b7a8c);
  font-size: 12px;
}

.footprints__badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--mc-text-secondary, #6b7a8c);
  font-size: 11px;
}

.footprints__body {
  position: relative;
}

.footprints__line {
  position: absolute;
  top: 8px;
  bottom: 8px;
  left: 84px;
  width: 1px;
  background: linear-gradient(
    180deg,
    rgba(201, 151, 91, 0.1),
    rgba(201, 151, 91, 0.75) 18%,
    rgba(30, 58, 95, 0.32) 82%,
    rgba(30, 58, 95, 0.05)
  );
  transform: scaleY(0);
  transform-origin: top center;
  transition: transform 1.1s cubic-bezier(0.22, 0.61, 0.36, 1) 0.1s;
}

.footprints.is-visible .footprints__line {
  transform: scaleY(1);
}

.footprints__list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.footprint {
  display: grid;
  grid-template-columns: 70px 30px minmax(0, 1fr);
  align-items: center;
  opacity: 0;
  transform: translateX(-10px);
  transition:
    opacity 0.5s ease,
    transform 0.5s cubic-bezier(0.22, 0.61, 0.36, 1);
  transition-delay: calc(var(--i, 0) * 70ms + 140ms);
}

.footprints.is-visible .footprint {
  opacity: 1;
  transform: none;
}

.footprint__date {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 1px;
  padding-right: 6px;
  font-variant-numeric: tabular-nums;

  strong {
    color: var(--mc-text-primary, #1b2a3d);
    font-family: 'Bahnschrift', 'DIN Condensed', sans-serif;
    font-size: 15px;
    font-weight: 600;
    line-height: 1.1;
    white-space: nowrap;
  }

  span {
    color: var(--mc-text-secondary, #6b7a8c);
    font-size: 10px;
    opacity: 0.75;
  }
}

.footprint__dot {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;

  &::before {
    width: 9px;
    height: 9px;
    border: 2px solid var(--mc-accent, #c9975b);
    border-radius: 50%;
    background: var(--mc-bg-card, #fff);
    content: '';
    transform: scale(0);
    transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
    transition-delay: calc(var(--i, 0) * 70ms + 240ms);
  }
}

.footprints.is-visible .footprint__dot::before {
  transform: scale(1);
}

.footprint__card {
  min-width: 0;
  padding: 10px 14px;
  border: 1px solid var(--mc-border, #e3e8ef);
  border-radius: $radius-lg;
  background: var(--el-fill-color-light, #f5f7fa);
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease;

  &:hover {
    border-color: color-mix(in srgb, var(--mc-accent, #c9975b) 48%, var(--mc-border, #e3e8ef));
    background: var(--mc-bg-card, #fff);
  }
}

.footprint__cat {
  display: inline-block;
  padding: 1px 7px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--mc-primary, #1e3a5f) 9%, transparent);
  color: var(--mc-primary, #1e3a5f);
  font-size: 10px;
  line-height: 1.7;
}

.footprint__title {
  margin: 5px 0 0;
  color: var(--mc-text-primary, #1b2a3d);
  font-size: 14px;
  font-weight: 600;
  line-height: 1.5;
}

.footprint__meta {
  margin: 3px 0 0;
  color: var(--mc-text-secondary, #6b7a8c);
  font-size: 11px;
}

.footprints__toggle {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin: 14px 0 0 100px;
  padding: 6px 12px;
  border: 1px solid var(--mc-border, #e3e8ef);
  border-radius: $radius-base;
  background: transparent;
  color: var(--mc-text-secondary, #6b7a8c);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  transition:
    border-color 0.2s ease,
    color 0.2s ease;

  &:hover {
    border-color: var(--mc-primary, #1e3a5f);
    color: var(--mc-primary, #1e3a5f);
  }

  &:focus-visible {
    outline: 2px solid var(--mc-primary, #1e3a5f);
    outline-offset: 2px;
  }
}

@media (max-width: 760px) {
  .footprints {
    padding: 18px 14px 16px;
  }

  .footprints__line {
    left: 55px;
  }

  .footprint {
    grid-template-columns: 44px 24px minmax(0, 1fr);
  }

  .footprint__date strong {
    font-size: 13px;
  }

  .footprint__dot {
    width: 24px;
  }

  .footprint__card {
    padding: 8px 10px;
  }

  .footprint__title {
    font-size: 13px;
  }

  .footprints__toggle {
    margin-left: 68px;
  }
}
</style>
