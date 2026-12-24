<script setup lang="ts">
import type { AnnualReportCategoryItem, AnnualReportMonthlyItem } from '@/shared/api/annual-report'
import { computed } from 'vue'

const props = defineProps<{
  monthly: AnnualReportMonthlyItem[]
  categories: AnnualReportCategoryItem[]
}>()

/** 分类配色：按 code 固定取色，保证同一分类在报告各处颜色一致 */
const CATEGORY_COLORS: Record<string, string> = {
  honor: '#c9975b',
  activity: '#5b7fa6',
  volunteer: '#5f8a6a',
  practice: '#8d6e63',
  study: '#7b6ea8',
}

const months = computed(() => {
  const source = props.monthly ?? []
  const map = new Map<number, number>()
  for (const item of source) map.set(item.month, item.count)
  return Array.from({ length: 12 }, (_, index) => {
    const month = index + 1
    return {
      month,
      label: `${month}月`,
      count: map.get(month) ?? 0,
    }
  })
})

const maxMonthCount = computed(() => Math.max(1, ...months.value.map((item) => item.count)))

function barHeight(count: number): string {
  if (count <= 0) return '0%'
  // 最小可见高度 8%，避免个位数记录在长图中几乎看不见
  return `${Math.max(8, Math.round((count / maxMonthCount.value) * 100))}%`
}

const categories = computed(() =>
  (props.categories ?? [])
    .filter((item) => item.count > 0)
    .map((item) => ({
      ...item,
      color: CATEGORY_COLORS[item.code] ?? '#8a94a6',
      width: `${Math.max(2, Math.min(100, item.percentage))}%`,
    })),
)

const hasData = computed(() => categories.value.length > 0 || months.value.some((m) => m.count > 0))
</script>

<template>
  <section v-if="hasData" class="charts" aria-label="年度数据分布">
    <div class="charts__card">
      <div class="charts__head">
        <h2 class="charts__title">月度活跃分布</h2>
        <span class="charts__sub"
          >全年共记录 {{ months.reduce((sum, m) => sum + m.count, 0) }} 条</span
        >
      </div>
      <div class="charts__scroll">
        <div class="month-chart" role="img" aria-label="1 至 12 月记录数量柱状图">
          <div v-for="item in months" :key="item.month" class="month-chart__col">
            <span class="month-chart__count" :class="{ 'is-zero': item.count === 0 }">
              {{ item.count }}
            </span>
            <div class="month-chart__track">
              <div
                class="month-chart__bar"
                :class="{ 'is-zero': item.count === 0 }"
                :style="{ height: barHeight(item.count) }"
              />
            </div>
            <span class="month-chart__label">{{ item.label }}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="charts__card">
      <div class="charts__head">
        <h2 class="charts__title">分类占比</h2>
        <span class="charts__sub">按记录数量统计</span>
      </div>
      <ul class="cat-list">
        <li v-for="item in categories" :key="item.code" class="cat-item">
          <div class="cat-item__row">
            <span class="cat-item__name">
              <i class="cat-item__dot" :style="{ background: item.color }" aria-hidden="true" />
              {{ item.name }}
            </span>
            <span class="cat-item__value">{{ item.count }} 条 · {{ item.percentage }}%</span>
          </div>
          <div class="cat-item__track">
            <div
              class="cat-item__bar"
              :style="{ width: item.width, background: item.color }"
              aria-hidden="true"
            />
          </div>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped lang="scss">
.charts {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  gap: 16px;
}

.charts__card {
  min-width: 0;
  padding: 20px 22px;
  border: 1px solid var(--mc-border);
  border-radius: $radius-xl;
  background: var(--mc-bg-card);
}

.charts__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.charts__title {
  margin: 0;
  color: var(--mc-text-primary);
  font-size: 16px;
  font-weight: 700;
}

.charts__sub {
  color: var(--mc-text-secondary);
  font-size: 12px;
}

.charts__scroll {
  overflow-x: auto;
}

.month-chart {
  display: grid;
  grid-template-columns: repeat(12, minmax(26px, 1fr));
  gap: 6px;
  min-width: 420px;
  height: 168px;
}

.month-chart__col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.month-chart__count {
  color: var(--mc-text-secondary);
  font-size: 11px;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;

  &.is-zero {
    color: var(--mc-text-secondary);
    opacity: 0.4;
  }
}

.month-chart__track {
  display: flex;
  align-items: flex-end;
  width: 100%;
  max-width: 22px;
  flex: 1;
  border-radius: $radius-sm;
  background: color-mix(in srgb, var(--mc-border) 55%, transparent);
}

.month-chart__bar {
  width: 100%;
  border-radius: $radius-sm;
  background: var(--mc-primary);
  transition: height 0.35s ease;

  &.is-zero {
    background: transparent;
  }
}

.month-chart__label {
  color: var(--mc-text-secondary);
  font-size: 10px;
  line-height: 1.2;
  white-space: nowrap;
}

.cat-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.cat-item__row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 6px;
}

.cat-item__name {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--mc-text-primary);
  font-size: 13px;
  font-weight: 500;
}

.cat-item__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.cat-item__value {
  color: var(--mc-text-secondary);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.cat-item__track {
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--el-fill-color-light);
}

.cat-item__bar {
  height: 100%;
  border-radius: 999px;
  transition: width 0.35s ease;
}

@media (max-width: 900px) {
  .charts {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .charts__card {
    padding: 16px;
  }
}
</style>
