<script setup lang="ts">
import type { SeasonMilestone } from './SeasonSwitcher.types'
import type { AnnualReportDetail } from '@/shared/api/annual-report'
import { computed } from 'vue'
import SeasonSwitcher from './SeasonSwitcher.vue'

const props = defineProps<{ report: AnnualReportDetail }>()

interface QuarterConfig {
  quarter: string
  range: string
  months: number[]
  season: string
}

const QUARTERS: QuarterConfig[] = [
  { quarter: 'Q1', range: '01 — 03 月', months: [1, 2, 3], season: '春启' },
  { quarter: 'Q2', range: '04 — 06 月', months: [4, 5, 6], season: '夏长' },
  { quarter: 'Q3', range: '07 — 09 月', months: [7, 8, 9], season: '秋收' },
  { quarter: 'Q4', range: '10 — 12 月', months: [10, 11, 12], season: '冬藏' },
]

const TITLE_BY_CATEGORY: Record<string, string> = {
  honor: '把努力，写进荣誉里',
  activity: '在更大的世界里遇见自己',
  volunteer: '把温暖，送到需要的地方',
  practice: '走进真实，练就真本领',
  study: '把根，扎进课堂与书页',
}

const ACTION_BY_CATEGORY: Record<string, string> = {
  honor: '每一次站上赛场，都是你亲手挣来的底气。',
  activity: '你在人群里，把这一年过得很热闹。',
  volunteer: '你把时间分给了需要的人。',
  practice: '你把课堂里的本事，用在了真实世界。',
  study: '你坐下来读的书，都变成了底气。',
}

interface QuarterRecord {
  date: string
  title: string
  category: string
  categoryName: string
}

const records = computed<QuarterRecord[]>(() => {
  const fromTimeline = props.report.timeline
    .filter((item) => item.date)
    .map((item) => ({
      date: item.date,
      title: item.title,
      category: item.category,
      categoryName: item.categoryName,
    }))
  if (fromTimeline.length > 0) return fromTimeline

  // 时间轴为空时退回篇章明细里带日期的记录
  return props.report.sections.flatMap((section) =>
    section.items
      .filter((item) => item.date)
      .map((item) => ({
        date: item.date as string,
        title: item.title,
        category: section.code,
        categoryName: section.name,
      })),
  )
})

const milestones = computed<SeasonMilestone[]>(() => {
  return QUARTERS.map((config) => {
    const list = records.value.filter((record) => {
      const month = Number(record.date.slice(5, 7))
      return config.months.includes(month)
    })
    if (list.length === 0) {
      return {
        quarter: config.quarter,
        date: config.range,
        title: `${config.season}：歇一歇，再出发`,
        description: '这一季你放慢了脚步，把力气留给下一次出发。沉淀不是空白，是下一次起跑的蓄力。',
        tag: '沉淀',
        stat: '0',
        statLabel: '蓄力中',
      }
    }
    const categoryCount = new Map<string, { name: string; count: number }>()
    for (const record of list) {
      const current = categoryCount.get(record.category)
      if (current) current.count += 1
      else categoryCount.set(record.category, { name: record.categoryName, count: 1 })
    }
    const topCategory = [...categoryCount.entries()].sort((a, b) => b[1].count - a[1].count)[0]
    const topCode = topCategory?.[0] ?? ''
    const topName = topCategory?.[1].name ?? '成长'
    const highlight = list[0]
    const second = list[1]
    const did = [highlight ? `「${highlight.title}」` : '', second ? `「${second.title}」` : '']
      .filter(Boolean)
      .join('、')
    const description = `这一季你做了 ${list.length} 件事：${did}${
      list.length > 2 ? `，还有 ${list.length - 2} 件` : ''
    }。${ACTION_BY_CATEGORY[topCode] ?? '每一步，都是你亲手走出来的。'}`
    return {
      quarter: config.quarter,
      date: config.range,
      title: TITLE_BY_CATEGORY[topCode] ?? `${config.season}：每一步都算数`,
      description,
      tag: topName,
      stat: String(list.length),
      statLabel: '件做过的事',
    }
  })
})

const hasData = computed(() => records.value.length > 0)
</script>

<template>
  <section v-if="hasData" class="seasons" aria-label="四季篇章">
    <header class="seasons__head">
      <div>
        <span class="seasons__eyebrow">FOUR SEASONS</span>
        <div class="seasons__head-row">
          <h2 class="seasons__title">四季篇章</h2>
          <span class="seasons__sub">沿着时间的脉络，回看这一年的春夏秋冬</span>
        </div>
      </div>
      <span class="seasons__note">点击季度切换 · 左右滑动</span>
    </header>
    <SeasonSwitcher :items="milestones" :year="String(report.year)" caption="A YEAR OF GROWTH" />
  </section>
</template>

<style scoped lang="scss">
.seasons {
  overflow: hidden;
  border: 1px solid var(--mc-border, #e3e8ef);
  border-radius: $radius-2xl;
  background: var(--mc-bg-card, #fff);
}

.seasons__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 24px 30px 16px;
}

.seasons__eyebrow {
  display: block;
  color: var(--mc-accent, #c9975b);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.2em;
}

.seasons__head-row {
  display: flex;
  align-items: baseline;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 4px;
}

.seasons__title {
  margin: 0;
  color: var(--mc-text-primary, #1b2a3d);
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: 22px;
  font-weight: 700;
}

.seasons__sub {
  color: var(--mc-text-secondary, #6b7a8c);
  font-size: 12px;
}

.seasons__note {
  color: var(--mc-text-secondary, #6b7a8c);
  font-size: 11px;
  opacity: 0.8;
}

@media (max-width: 760px) {
  .seasons {
    border-radius: $radius-xl;
  }

  .seasons__head {
    padding: 18px 16px 12px;
  }

  .seasons__note {
    display: none;
  }
}
</style>
