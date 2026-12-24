<script setup lang="ts">
import type { AnnualReportDetail } from '@/shared/api/annual-report'
import { computed } from 'vue'
import ReportReveal from './ReportReveal.vue'

const props = defineProps<{ report: AnnualReportDetail }>()

const keywords = computed(() => {
  const fromNarrative = props.report.narrative?.keywords?.filter(Boolean) ?? []
  if (fromNarrative.length > 0) return fromNarrative.slice(0, 4)
  return props.report.categoryDistribution
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count)
    .map((item) => item.name)
    .slice(0, 4)
})
</script>

<template>
  <section v-if="keywords.length" class="keywords" aria-label="年度关键词">
    <ReportReveal>
      <template #default="{ visible }">
        <div class="keywords__inner" :class="{ 'is-visible': visible }">
          <span class="keywords__eyebrow">KEYWORDS OF {{ report.year }}</span>
          <h2 class="keywords__title">年度关键词</h2>
          <ul class="keywords__list">
            <li
              v-for="(word, index) in keywords"
              :key="word"
              class="keywords__item"
              :style="{ '--i': index }"
            >
              <span class="keywords__index" aria-hidden="true">
                {{ String(index + 1).padStart(2, '0') }}
              </span>
              <span class="keywords__word">{{ word }}</span>
            </li>
          </ul>
        </div>
      </template>
    </ReportReveal>
  </section>
</template>

<style scoped lang="scss">
.keywords__inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 34px 24px 30px;
  border: 1px solid var(--mc-border);
  border-radius: $radius-2xl;
  background:
    radial-gradient(
      80% 120% at 50% 0%,
      color-mix(in srgb, var(--mc-accent) 12%, transparent) 0%,
      transparent 64%
    ),
    var(--mc-bg-card);
  text-align: center;
}

.keywords__eyebrow {
  color: var(--mc-accent);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.22em;
}

.keywords__title {
  margin: 6px 0 0;
  color: var(--mc-text-primary);
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: 24px;
  font-weight: 700;
}

.keywords__list {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12px 26px;
  margin: 22px 0 0;
  padding: 0;
  list-style: none;
}

.keywords__item {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  opacity: 0;
  transform: translateY(12px);
  transition:
    opacity 0.5s ease,
    transform 0.5s cubic-bezier(0.22, 0.61, 0.36, 1);
  transition-delay: calc(var(--i, 0) * 80ms + 160ms);
}

.keywords__inner.is-visible .keywords__item {
  opacity: 1;
  transform: none;
}

.keywords__index {
  color: var(--mc-text-secondary);
  font-size: 10px;
  font-variant-numeric: tabular-nums;
  opacity: 0.7;
}

.keywords__word {
  color: var(--mc-text-primary);
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: clamp(22px, 3vw, 30px);
  font-weight: 700;
  letter-spacing: 0.04em;
}

@media (max-width: 640px) {
  .keywords__inner {
    padding: 26px 16px 24px;
    border-radius: $radius-xl;
  }

  .keywords__list {
    gap: 10px 18px;
  }
}
</style>
