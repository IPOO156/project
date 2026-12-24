<script setup lang="ts">
import type {
  AnnualReportMonthlyItem,
  AnnualReportOverview,
  AnnualReportTimelineItem,
} from '@/shared/api/annual-report'
import { computed, ref, watch } from 'vue'
import { useReveal } from '../composables/useReveal'
import CountUpNumber from './CountUpNumber.vue'

const props = withDefaults(
  defineProps<{
    overview: AnnualReportOverview
    monthly?: AnnualReportMonthlyItem[]
    timeline?: AnnualReportTimelineItem[]
  }>(),
  { monthly: () => [], timeline: () => [] },
)

const root = ref<HTMLElement | null>(null)
const { isVisible } = useReveal(root)

interface BigCard {
  key: string
  label: string
  value: number
  unit: string
  hint: string
  decimals: number
}

const cards = computed<BigCard[]>(() => {
  const o = props.overview
  const list: BigCard[] = [
    {
      key: 'total',
      label: '今年做的事',
      value: o.totalRecords,
      unit: '件',
      hint: '真实发生、通过审核',
      decimals: 0,
    },
    {
      key: 'honor',
      label: '拿下的荣誉',
      value: o.honorCount,
      unit: '项',
      hint: '奖项、竞赛与成果',
      decimals: 0,
    },
    {
      key: 'volunteer',
      label: '志愿服务',
      value: o.volunteerHours,
      unit: '小时',
      hint: '档案累计时长',
      decimals: 0,
    },
    {
      key: 'months',
      label: '活跃月份',
      value: o.activeMonths,
      unit: '个月',
      hint: '今年有行动的月份',
      decimals: 0,
    },
  ]
  if (o.totalCourses > 0) {
    list.push({
      key: 'gpa',
      label: '加权绩点',
      value: o.weightedGpa,
      unit: '',
      hint: `今年修读 ${o.totalCourses} 门课程`,
      decimals: 2,
    })
  }
  if (o.totalCredits > 0) {
    list.push({
      key: 'credits',
      label: '获得学分',
      value: o.totalCredits,
      unit: '分',
      hint: '今年学期汇总',
      decimals: Number.isInteger(o.totalCredits) ? 0 : 1,
    })
  }
  return list
})

const detailItems = computed(() => {
  const o = props.overview
  const items: Array<{ label: string; value: string }> = []
  if (o.averageScore > 0) items.push({ label: '平均分', value: o.averageScore.toFixed(1) })
  if (o.rankInClass > 0) items.push({ label: '班级排名', value: `第 ${o.rankInClass} 名` })
  if (o.rankInMajor > 0) items.push({ label: '专业排名', value: `第 ${o.rankInMajor} 名` })
  if (o.topCategoryName) items.push({ label: '今年花心思最多', value: o.topCategoryName })
  if (o.volunteerCount > 0) items.push({ label: '志愿服务次数', value: `${o.volunteerCount} 次` })
  if (o.firstRecordDate || o.lastRecordDate) {
    const first = o.firstRecordDate ? o.firstRecordDate.slice(0, 7).replace('-', '.') : '--'
    const last = o.lastRecordDate ? o.lastRecordDate.slice(0, 7).replace('-', '.') : '--'
    items.push({ label: '今年跨度', value: `${first} – ${last}` })
  }
  return items
})

const months = computed(() => {
  const map = new Map<number, number>()
  for (const item of props.monthly ?? []) map.set(item.month, item.count)
  return Array.from({ length: 12 }, (_, index) => ({
    month: index + 1,
    count: map.get(index + 1) ?? 0,
  }))
})

const maxMonthCount = computed(() => Math.max(0, ...months.value.map((item) => item.count)))
const hasMonthly = computed(() => maxMonthCount.value > 0)

const peakMonth = computed(() => {
  const peak = months.value.find((item) => item.count === maxMonthCount.value)
  return peak && peak.count > 0 ? peak.month : 0
})

const rhythmHint = computed(() => {
  if (!hasMonthly.value) return ''
  return `${peakMonth.value} 月你最有干劲 · 点击柱状图看看当月做了什么`
})

const selectedMonth = ref(0)

watch(
  peakMonth,
  (month) => {
    if (month > 0) selectedMonth.value = month
  },
  { immediate: true },
)

const recordsByMonth = computed(() => {
  const map = new Map<number, AnnualReportTimelineItem[]>()
  for (const item of props.timeline ?? []) {
    const month = Number(item.date?.slice(5, 7))
    if (!month) continue
    const list = map.get(month) ?? []
    list.push(item)
    map.set(month, list)
  }
  return map
})

const selectedRecords = computed(() => recordsByMonth.value.get(selectedMonth.value) ?? [])

function selectMonth(month: number) {
  selectedMonth.value = month
}

function barHeight(count: number): string {
  if (count <= 0) return '0%'
  // 最小可见高度 10%，避免个位数记录在节奏图中几乎不可见
  return `${Math.max(10, Math.round((count / maxMonthCount.value) * 100))}%`
}
</script>

<template>
  <section
    ref="root"
    class="overview"
    :class="{ 'is-visible': isVisible }"
    aria-label="年度关键数字"
  >
    <div class="overview__head">
      <span class="overview__eyebrow">BY THE NUMBERS</span>
      <div class="overview__head-row">
        <h2 class="overview__title">这一年的数字</h2>
        <span class="overview__sub">只算你今年真实做成的事</span>
      </div>
    </div>

    <div class="overview__cards">
      <div
        v-for="(card, index) in cards"
        :key="card.key"
        class="overview-card"
        :class="{ 'is-primary': card.key === 'total' }"
        :style="{ '--i': index }"
      >
        <span class="overview-card__label">{{ card.label }}</span>
        <span class="overview-card__value">
          <CountUpNumber :value="card.value" :decimals="card.decimals" />
          <small v-if="card.unit">{{ card.unit }}</small>
        </span>
        <span class="overview-card__hint">{{ card.hint }}</span>
      </div>
    </div>

    <div v-if="hasMonthly" class="rhythm">
      <div class="rhythm__head">
        <div class="rhythm__heading">
          <span class="rhythm__eyebrow">RHYTHM OF THE YEAR</span>
          <h3 class="rhythm__title">年度节奏</h3>
        </div>
        <span class="rhythm__hint">{{ rhythmHint }}</span>
      </div>
      <div
        class="rhythm__chart"
        role="group"
        :aria-label="`1 至 12 月今年做过的事数量柱状图，${rhythmHint}`"
      >
        <button
          v-for="(item, index) in months"
          :key="item.month"
          type="button"
          class="rhythm__col"
          :class="{ 'is-selected': item.month === selectedMonth }"
          :aria-pressed="item.month === selectedMonth"
          :aria-label="`${item.month}月，做了 ${item.count} 件事`"
          :style="{ '--i': index, '--h': barHeight(item.count) }"
          @click="selectMonth(item.month)"
        >
          <span class="rhythm__count" :class="{ 'is-zero': item.count === 0 }">
            {{ item.count > 0 ? item.count : '' }}
          </span>
          <span class="rhythm__track">
            <span class="rhythm__bar" />
          </span>
          <span class="rhythm__month">{{ item.month }}月</span>
        </button>
      </div>

      <div v-if="selectedMonth > 0" class="rhythm__detail">
        <div class="rhythm__detail-head">
          <span class="rhythm__detail-month">{{ selectedMonth }} 月</span>
          <span class="rhythm__detail-count">{{ selectedRecords.length }} 件事</span>
        </div>
        <ul v-if="selectedRecords.length" class="rhythm__records">
          <li
            v-for="record in selectedRecords.slice(0, 4)"
            :key="`${record.date}-${record.title}`"
            class="rhythm__record"
          >
            <span class="rhythm__record-date">{{ record.dateLabel }}</span>
            <span class="rhythm__record-cat">{{ record.categoryName }}</span>
            <span class="rhythm__record-title">{{ record.title }}</span>
          </li>
        </ul>
        <p v-else class="rhythm__detail-empty">这个月你没有安排新的事。</p>
        <p v-if="selectedRecords.length > 4" class="rhythm__detail-more">
          还有 {{ selectedRecords.length - 4 }} 件，完整明细见「完整报告」
        </p>
      </div>
    </div>

    <dl v-if="detailItems.length" class="overview__details">
      <div v-for="item in detailItems" :key="item.label" class="overview__detail">
        <dt>{{ item.label }}</dt>
        <dd>{{ item.value }}</dd>
      </div>
    </dl>
  </section>
</template>

<style scoped lang="scss">
.overview {
  padding: 26px 26px 22px;
  border: 1px solid var(--mc-border);
  border-radius: $radius-xl;
  background: var(--mc-bg-card);
}

.overview__head {
  margin-bottom: 18px;
}

.overview__eyebrow {
  display: block;
  color: var(--mc-accent);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.2em;
}

.overview__head-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 4px;
}

.overview__title {
  margin: 0;
  color: var(--mc-text-primary);
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: 22px;
  font-weight: 700;
}

.overview__sub {
  color: var(--mc-text-secondary);
  font-size: 12px;
}

.overview__cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(168px, 1fr));
  gap: 12px;
}

.overview-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 18px 18px 16px;
  border: 1px solid var(--mc-border);
  border-radius: $radius-xl;
  background: var(--el-fill-color-light);
  opacity: 0;
  transform: translateY(12px);
  transition:
    opacity 0.5s ease,
    transform 0.5s cubic-bezier(0.22, 0.61, 0.36, 1);
  transition-delay: calc(var(--i, 0) * 55ms + 80ms);

  &.is-primary {
    border-color: color-mix(in srgb, var(--mc-primary) 32%, var(--mc-border));
    background: color-mix(in srgb, var(--mc-primary) 5%, var(--mc-bg-card));
  }
}

.overview.is-visible .overview-card {
  opacity: 1;
  transform: none;
}

.overview-card__label {
  color: var(--mc-text-secondary);
  font-size: 12px;
  letter-spacing: 0.02em;
}

.overview-card__value {
  display: flex;
  align-items: baseline;
  gap: 4px;
  color: var(--mc-text-primary);
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: clamp(30px, 3.2vw, 40px);
  font-weight: 700;
  line-height: 1.05;
  letter-spacing: -0.01em;

  small {
    color: var(--mc-text-secondary);
    font-family: $font-family-base;
    font-size: 12px;
    font-weight: 400;
  }
}

.overview-card__hint {
  color: var(--mc-text-secondary);
  font-size: 11px;
  line-height: 1.5;
}

.rhythm {
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px solid var(--mc-border);
}

.rhythm__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.rhythm__eyebrow {
  display: block;
  color: var(--mc-accent);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.18em;
}

.rhythm__title {
  margin: 3px 0 0;
  color: var(--mc-text-primary);
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: 16px;
  font-weight: 700;
}

.rhythm__hint {
  color: var(--mc-text-secondary);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.rhythm__chart {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 6px;
  align-items: end;
}

.rhythm__col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  min-width: 0;
  padding: 2px 0 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;

  &:hover .rhythm__track {
    background: color-mix(in srgb, var(--mc-primary) 16%, var(--mc-border));
  }

  &:focus-visible {
    outline: 2px solid var(--mc-primary);
    outline-offset: 2px;
    border-radius: 6px;
  }
}

.rhythm__count {
  min-height: 14px;
  color: var(--mc-text-secondary);
  font-size: 10px;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
  opacity: 0;
  transition: opacity 0.4s ease;
  transition-delay: calc(var(--i, 0) * 45ms + 320ms);

  &.is-zero {
    opacity: 0;
  }
}

.rhythm__col.is-selected .rhythm__count {
  color: var(--mc-primary);
  font-weight: 600;
}

.overview.is-visible .rhythm__count:not(.is-zero) {
  opacity: 1;
}

.rhythm__track {
  display: flex;
  align-items: flex-end;
  width: 100%;
  max-width: 26px;
  height: 72px;
  border-radius: 4px;
  background: color-mix(in srgb, var(--mc-border) 42%, transparent);
  transition: background-color 0.2s ease;
}

.rhythm__col.is-selected .rhythm__track {
  box-shadow: 0 0 0 1.5px color-mix(in srgb, var(--mc-accent) 60%, transparent);
}

.rhythm__bar {
  width: 100%;
  height: 0;
  border-radius: 4px;
  background: color-mix(in srgb, var(--mc-primary) 72%, var(--mc-bg-card));
  transition: height 0.75s cubic-bezier(0.22, 0.61, 0.36, 1);
  transition-delay: calc(var(--i, 0) * 45ms);
}

.rhythm__col.is-selected .rhythm__bar {
  background: var(--mc-accent);
}

.overview.is-visible .rhythm__bar {
  height: var(--h, 0%);
}

.rhythm__month {
  color: var(--mc-text-secondary);
  font-size: 10px;
  line-height: 1.2;
  white-space: nowrap;
}

.rhythm__col.is-selected .rhythm__month {
  color: var(--mc-primary);
  font-weight: 600;
}

.rhythm__detail {
  margin-top: 12px;
  padding: 12px 14px;
  border: 1px solid var(--mc-border);
  border-radius: $radius-lg;
  background: var(--el-fill-color-light);
  animation: rhythm-detail-in 0.28s ease both;
}

.rhythm__detail-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}

.rhythm__detail-month {
  color: var(--mc-text-primary);
  font-size: 13px;
  font-weight: 600;
}

.rhythm__detail-count {
  color: var(--mc-text-secondary);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.rhythm__records {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.rhythm__record {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
  font-size: 12px;
  line-height: 1.6;
}

.rhythm__record-date {
  flex: none;
  color: var(--mc-text-secondary);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.rhythm__record-cat {
  flex: none;
  padding: 0 6px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--mc-primary) 9%, transparent);
  color: var(--mc-primary);
  font-size: 10px;
  line-height: 1.7;
}

.rhythm__record-title {
  min-width: 0;
  overflow: hidden;
  color: var(--mc-text-primary);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rhythm__detail-empty {
  margin: 0;
  color: var(--mc-text-secondary);
  font-size: 12px;
}

.rhythm__detail-more {
  margin: 6px 0 0;
  color: var(--mc-text-secondary);
  font-size: 11px;
}

@keyframes rhythm-detail-in {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.overview__details {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 1px;
  margin: 16px 0 0;
  overflow: hidden;
  border: 1px solid var(--mc-border);
  border-radius: $radius-lg;
  background: var(--mc-border);
}

.overview__detail {
  padding: 10px 14px;
  background: var(--mc-bg-card);

  dt {
    margin: 0;
    color: var(--mc-text-secondary);
    font-size: 11px;
  }

  dd {
    margin: 3px 0 0;
    color: var(--mc-text-primary);
    font-size: 13px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
}

@media (max-width: 640px) {
  .overview {
    padding: 20px 16px 18px;
  }

  .overview__cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  .overview-card {
    padding: 14px 14px 12px;
  }

  .rhythm__chart {
    gap: 3px;
  }

  .rhythm__track {
    height: 56px;
  }

  .rhythm__month {
    font-size: 9px;
  }

  .overview__details {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
