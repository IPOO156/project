<script setup lang="ts">
import type { AnnualReportItem, AnnualReportSection } from '@/shared/api/annual-report'
import { Sparkles } from 'lucide-vue-next'
import { computed } from 'vue'
import ReportReveal from './ReportReveal.vue'

const props = defineProps<{ sections: AnnualReportSection[] }>()

const SECTION_COLORS: Record<string, string> = {
  honor: '#c9975b',
  activity: '#5b7fa6',
  volunteer: '#5f8a6a',
  practice: '#8d6e63',
  study: '#7b6ea8',
}

interface HighlightItem extends AnnualReportItem {
  sectionName: string
  sectionColor: string
}

const highlights = computed<HighlightItem[]>(() => {
  const all: HighlightItem[] = props.sections.flatMap((section) =>
    section.items.map((item) => ({
      ...item,
      sectionName: section.name,
      sectionColor: SECTION_COLORS[section.code] ?? '#8a94a6',
    })),
  )
  const seen = new Set<string>()
  const ordered = [
    ...all.filter((item) => item.highlight),
    ...all
      .filter((item) => !item.highlight && item.date)
      .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')),
  ]
  return ordered
    .filter((item) => {
      if (seen.has(item.id)) return false
      seen.add(item.id)
      return true
    })
    .slice(0, 3)
})
</script>

<template>
  <section v-if="highlights.length" class="highlights" aria-label="年度高光时刻">
    <div class="highlights__head">
      <span class="highlights__eyebrow">HIGHLIGHTS</span>
      <div class="highlights__head-row">
        <h2 class="highlights__title">高光时刻</h2>
        <span class="highlights__sub">这一年，最值得被记住的几个瞬间</span>
      </div>
    </div>

    <div class="highlights__grid">
      <ReportReveal v-for="(item, index) in highlights" :key="item.id" :delay="index * 80">
        <article class="highlight-card" :style="{ '--highlight-color': item.sectionColor }">
          <span class="highlight-card__index" aria-hidden="true">
            {{ String(index + 1).padStart(2, '0') }}
          </span>
          <div class="highlight-card__top">
            <span class="highlight-card__section">
              <Sparkles :size="11" aria-hidden="true" />
              {{ item.sectionName }}
            </span>
            <span v-if="item.dateLabel" class="highlight-card__date">{{ item.dateLabel }}</span>
          </div>
          <h3 class="highlight-card__title">{{ item.title }}</h3>
          <p v-if="item.subtitle || item.metric" class="highlight-card__meta">
            <span v-if="item.subtitle">{{ item.subtitle }}</span>
            <span v-if="item.metric" class="highlight-card__metric">{{ item.metric }}</span>
          </p>
          <p v-if="item.description" class="highlight-card__desc">{{ item.description }}</p>
        </article>
      </ReportReveal>
    </div>
  </section>
</template>

<style scoped lang="scss">
.highlights {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.highlights__head {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.highlights__eyebrow {
  color: var(--mc-accent);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.2em;
}

.highlights__head-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.highlights__title {
  margin: 0;
  color: var(--mc-text-primary);
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: 22px;
  font-weight: 700;
}

.highlights__sub {
  color: var(--mc-text-secondary);
  font-size: 12px;
}

.highlights__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 14px;
}

.highlight-card {
  position: relative;
  height: 100%;
  padding: 20px 20px 18px;
  overflow: hidden;
  border: 1px solid var(--mc-border);
  border-top: 3px solid var(--highlight-color);
  border-radius: $radius-xl;
  background: var(--mc-bg-card);
}

.highlight-card__index {
  position: absolute;
  top: 8px;
  right: 14px;
  color: color-mix(in srgb, var(--highlight-color) 16%, transparent);
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: 58px;
  font-weight: 700;
  line-height: 1;
  pointer-events: none;
  user-select: none;
}

.highlight-card__top {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.highlight-card__section {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--highlight-color) 12%, transparent);
  color: var(--highlight-color);
  font-size: 11px;
  font-weight: 600;
}

.highlight-card__date {
  color: var(--mc-text-secondary);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.highlight-card__title {
  position: relative;
  margin: 12px 0 0;
  color: var(--mc-text-primary);
  font-size: 16px;
  font-weight: 700;
  line-height: 1.5;
}

.highlight-card__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  margin: 8px 0 0;
  color: var(--mc-text-secondary);
  font-size: 12px;
  line-height: 1.6;
}

.highlight-card__metric {
  color: var(--highlight-color);
  font-weight: 600;
}

.highlight-card__desc {
  margin: 8px 0 0;
  color: var(--mc-text-secondary);
  font-size: 12px;
  line-height: 1.75;
}

@media (max-width: 640px) {
  .highlight-card {
    padding: 16px 16px 14px;
  }
}
</style>
