<script setup lang="ts">
import type { AnnualReportDetail } from '@/shared/api/annual-report'
import { CalendarDays, Play, Sparkles } from 'lucide-vue-next'
import { computed } from 'vue'
import { formatDateTime } from '@/shared/utils/time'

const props = withDefaults(
  defineProps<{
    report: AnnualReportDetail
    headline?: string
    persona?: string
    personaLoading?: boolean
  }>(),
  { headline: '', persona: '', personaLoading: false },
)

const emit = defineEmits<{ start: []; film: [] }>()

const student = computed(() => props.report.student)

const metaItems = computed(() =>
  [
    { label: '学校', value: student.value.school },
    { label: '学院', value: student.value.college },
    { label: '专业', value: student.value.major },
    { label: '班级', value: student.value.className },
    { label: '年级', value: student.value.grade },
    { label: '学历', value: student.value.degreeType },
  ].filter((item) => Boolean(item.value)),
)

const sourceBadge = computed(() => (props.report.aiGenerated ? 'AI 撰写' : '规则整理'))

const generatedAt = computed(() => formatDateTime(props.report.generatedAt))
</script>

<template>
  <header class="report-cover">
    <span class="report-cover__grid" aria-hidden="true" />
    <span class="report-cover__year" aria-hidden="true">{{ report.year }}</span>

    <div class="report-cover__top">
      <span class="report-cover__eyebrow">ANNUAL GROWTH REPORT · {{ report.year }}</span>
      <span class="report-cover__badge">
        <Sparkles :size="12" aria-hidden="true" />
        {{ sourceBadge }}
      </span>
    </div>

    <div class="report-cover__main">
      <p class="report-cover__title">{{ report.reportTitle }}</p>
      <h1 class="report-cover__headline">{{ headline || report.headline }}</h1>

      <p v-if="persona" class="report-cover__persona">
        <Sparkles :size="13" aria-hidden="true" />
        AI 年度画像 · {{ persona }}
        <i v-if="personaLoading" class="report-cover__persona-dot" aria-hidden="true" />
      </p>

      <p class="report-cover__owner">
        {{ student.name || '同学' }}
        <span v-if="student.userNo" class="report-cover__owner-no">{{ student.userNo }}</span>
      </p>

      <div class="report-cover__actions">
        <button type="button" class="cover-btn cover-btn--primary" @click="emit('start')">
          开启年度回顾
          <span aria-hidden="true">↘</span>
        </button>
        <button type="button" class="cover-btn" @click="emit('film')">
          <Play :size="13" aria-hidden="true" />
          播放年度影片
        </button>
      </div>
    </div>

    <dl v-if="metaItems.length" class="report-cover__meta">
      <div v-for="item in metaItems" :key="item.label" class="report-cover__meta-item">
        <dt>{{ item.label }}</dt>
        <dd>{{ item.value }}</dd>
      </div>
    </dl>

    <p class="report-cover__time">
      <CalendarDays :size="13" aria-hidden="true" />
      生成于 {{ generatedAt }}
    </p>

    <span class="report-cover__cue" aria-hidden="true">
      <i />
      向下滚动 · SCROLL
    </span>
  </header>
</template>

<style scoped lang="scss">
.report-cover {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-height: calc(100vh - 62px);
  min-height: calc(100dvh - 62px);
  padding: clamp(32px, 6vh, 72px) clamp(24px, 7vw, 96px);
  overflow: hidden;
  border-radius: 0;
  background:
    radial-gradient(120% 90% at 88% 8%, rgba(212, 165, 116, 0.24) 0%, transparent 52%),
    linear-gradient(140deg, #162f4d 0%, #1e3a5f 52%, #24476f 100%);
  color: #f8fafc;
  animation: cover-enter 0.7s cubic-bezier(0.22, 0.61, 0.36, 1) both;
}

.report-cover__grid {
  position: absolute;
  inset: 0;
  background-image: repeating-linear-gradient(
    90deg,
    rgba(248, 250, 252, 0.045) 0 1px,
    transparent 1px 92px
  );
  mask-image: linear-gradient(180deg, rgba(0, 0, 0, 0.75), transparent 86%);
  pointer-events: none;
}

.report-cover__year {
  position: absolute;
  top: -6px;
  right: 32px;
  color: rgba(212, 165, 116, 0.15);
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: clamp(120px, 20vw, 280px);
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.02em;
  user-select: none;
  pointer-events: none;
  animation: year-enter 1.1s cubic-bezier(0.22, 0.61, 0.36, 1) 0.12s both;
}

.report-cover__top {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  animation: cover-rise 0.6s cubic-bezier(0.22, 0.61, 0.36, 1) 0.08s both;
}

.report-cover__eyebrow {
  color: rgba(248, 250, 252, 0.6);
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.18em;
}

.report-cover__badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 11px;
  border: 1px solid rgba(212, 165, 116, 0.5);
  border-radius: 999px;
  background: rgba(212, 165, 116, 0.08);
  color: #e8cba6;
  font-size: 11px;
  line-height: 1.5;
}

.report-cover__main {
  position: relative;
  max-width: 820px;
  margin-top: clamp(24px, 5vh, 56px);
}

.report-cover__title {
  margin: 0 0 8px;
  color: rgba(248, 250, 252, 0.66);
  font-size: 13px;
  letter-spacing: 0.08em;
  animation: cover-rise 0.6s cubic-bezier(0.22, 0.61, 0.36, 1) 0.18s both;
}

.report-cover__headline {
  margin: 0;
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: clamp(28px, 4.6vw, 46px);
  font-weight: 700;
  line-height: 1.26;
  letter-spacing: 0.02em;
  color: #f8fafc;
  animation: cover-rise 0.7s cubic-bezier(0.22, 0.61, 0.36, 1) 0.26s both;
}

.report-cover__persona {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 16px 0 0;
  padding: 5px 12px;
  border: 1px solid rgba(232, 203, 166, 0.36);
  border-radius: 999px;
  color: #e8cba6;
  font-size: 12px;
  letter-spacing: 0.04em;
}

.report-cover__persona-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #e8cba6;
  animation: cover-persona-pulse 1s ease-in-out infinite;
}

@keyframes cover-persona-pulse {
  0%,
  100% {
    opacity: 0.35;
  }

  50% {
    opacity: 1;
  }
}

.report-cover__owner {
  display: flex;
  align-items: baseline;
  gap: 10px;
  flex-wrap: wrap;
  margin: 20px 0 0;
  color: #f8fafc;
  font-size: 16px;
  font-weight: 600;
  animation: cover-rise 0.6s cubic-bezier(0.22, 0.61, 0.36, 1) 0.38s both;
}

.report-cover__owner-no {
  color: rgba(248, 250, 252, 0.55);
  font-size: 12px;
  font-weight: 400;
  font-variant-numeric: tabular-nums;
}

.report-cover__actions {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 20px;
  animation: cover-rise 0.6s cubic-bezier(0.22, 0.61, 0.36, 1) 0.44s both;
}

.cover-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 38px;
  padding: 0 18px;
  border: 1px solid rgba(248, 250, 252, 0.24);
  border-radius: $radius-base;
  background: rgba(248, 250, 252, 0.06);
  color: #f8fafc;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease;

  &:hover {
    border-color: rgba(232, 203, 166, 0.72);
    background: rgba(248, 250, 252, 0.12);
  }

  &:focus-visible {
    outline: 2px solid #e8cba6;
    outline-offset: 2px;
  }

  &--primary {
    border-color: #e8cba6;
    background: #e8cba6;
    color: #162f4d;
    font-weight: 600;

    &:hover {
      background: #f2ddc2;
    }
  }
}

.report-cover__meta {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  gap: 8px 28px;
  margin: 22px 0 0;
  padding-top: 16px;
  border-top: 1px solid rgba(248, 250, 252, 0.12);
  animation: cover-rise 0.6s cubic-bezier(0.22, 0.61, 0.36, 1) 0.48s both;
}

.report-cover__meta-item {
  min-width: 0;

  dt {
    margin: 0;
    color: rgba(248, 250, 252, 0.48);
    font-size: 11px;
    letter-spacing: 0.04em;
  }

  dd {
    margin: 2px 0 0;
    color: rgba(248, 250, 252, 0.92);
    font-size: 13px;
  }
}

.report-cover__time {
  position: relative;
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 18px 0 0;
  color: rgba(248, 250, 252, 0.48);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  animation: cover-rise 0.6s cubic-bezier(0.22, 0.61, 0.36, 1) 0.56s both;
}

.report-cover__cue {
  position: absolute;
  right: 36px;
  bottom: 28px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: rgba(248, 250, 252, 0.42);
  font-size: 10px;
  letter-spacing: 0.18em;
  animation: cover-rise 0.6s cubic-bezier(0.22, 0.61, 0.36, 1) 0.7s both;

  i {
    display: block;
    width: 26px;
    height: 1px;
    background: rgba(232, 203, 166, 0.62);
    transform-origin: left center;
    animation: cue-line 0.9s cubic-bezier(0.22, 0.61, 0.36, 1) 0.82s both;
  }
}

@keyframes cover-enter {
  from {
    opacity: 0;
    transform: translateY(14px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes cover-rise {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes year-enter {
  from {
    opacity: 0;
    transform: translateY(-14%) scale(1.04);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes cue-line {
  from {
    transform: scaleX(0);
  }
  to {
    transform: scaleX(1);
  }
}

@media (max-width: 900px) {
  .report-cover__cue {
    display: none;
  }
}

@media (max-width: 640px) {
  .report-cover {
    min-height: calc(100dvh - 56px);
    padding: 24px 20px 22px;
    border-radius: 0;
  }

  .report-cover__year {
    top: 8px;
    right: 10px;
    font-size: 104px;
  }

  .report-cover__main {
    margin-top: 28px;
  }

  .report-cover__meta {
    gap: 8px 18px;
  }
}
</style>
