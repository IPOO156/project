<script setup lang="ts">
import type { AnnualReportDetail } from '@/shared/api/annual-report'
import { ArrowUpRight, Play } from 'lucide-vue-next'
import { computed } from 'vue'
import ReportConfetti from './ReportConfetti.vue'
import ReportReveal from './ReportReveal.vue'

const props = withDefaults(
  defineProps<{
    report: AnnualReportDetail
    blessing?: string
    blessingLoading?: boolean
    blessingAi?: boolean
  }>(),
  { blessing: '', blessingLoading: false, blessingAi: false },
)

const emit = defineEmits<{ poster: []; film: [] }>()

const closing = computed(() => props.report.narrative?.closing ?? '')
const quote = computed(() => props.report.narrative?.quote ?? '')
const owner = computed(() => props.report.student.name || '同学')

function backToTop() {
  const scroller =
    document.querySelector('[data-report-scroll]') ?? document.querySelector('.layout__content')
  scroller?.scrollTo({ top: 0, behavior: 'smooth' })
}
</script>

<template>
  <section class="closing" aria-label="结语">
    <ReportReveal>
      <template #default="{ visible }">
        <div class="closing__inner" :class="{ 'is-visible': visible }">
          <ReportConfetti :active="visible" :count="120" />
          <span class="closing__next-year" aria-hidden="true">{{ report.year + 1 }}</span>
          <div class="closing__seal" aria-hidden="true">
            <svg class="closing__seal-ring" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="46" />
            </svg>
            <span class="closing__seal-year">{{ report.year }}</span>
            <span class="closing__seal-text">成长见证</span>
          </div>
          <span class="closing__eyebrow">TO BE CONTINUED</span>
          <h2 class="closing__title">写在最后</h2>
          <div class="closing__blessing">
            <span class="closing__blessing-label">
              {{ blessingAi ? 'AI 写给你的一句话' : '写给你的一句话' }}
              <i v-if="blessingLoading" class="closing__blessing-dot" aria-hidden="true" />
            </span>
            <p class="closing__blessing-text">
              {{ blessing || '愿你在新的一年，继续向光而行。' }}
            </p>
            <span v-if="blessingLoading" class="closing__blessing-hint">
              AI 正在根据你的年度数据写一句话…
            </span>
          </div>
          <p v-if="closing" class="closing__text">{{ closing }}</p>
          <blockquote v-if="quote" class="closing__quote">{{ quote }}</blockquote>
          <div class="closing__sign">
            <span class="closing__name">{{ owner }}</span>
            <span class="closing__year">{{ report.year }} · 年度成长总结</span>
          </div>
          <div class="closing__actions">
            <button type="button" class="closing__cta" @click="emit('poster')">
              生成年度海报
              <ArrowUpRight :size="14" aria-hidden="true" />
            </button>
            <button type="button" class="closing__link" @click="emit('film')">
              <Play :size="12" aria-hidden="true" />
              再看一遍影片
            </button>
            <button type="button" class="closing__link" @click="backToTop">回到封面</button>
          </div>
          <p class="closing__next">{{ report.year + 1 }}，继续向前</p>
        </div>
      </template>
    </ReportReveal>
  </section>
</template>

<style scoped lang="scss">
.closing__inner {
  position: relative;
  padding: 38px 36px 32px;
  overflow: hidden;
  border-radius: $radius-2xl;
  background:
    radial-gradient(90% 120% at 12% 0%, rgba(212, 165, 116, 0.2) 0%, transparent 56%),
    linear-gradient(150deg, #162f4d 0%, #1e3a5f 58%, #24476f 100%);
  color: #f8fafc;

  &::before {
    position: absolute;
    top: -30%;
    bottom: -30%;
    left: -40%;
    z-index: 3;
    width: 24%;
    background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.14), transparent);
    content: '';
    pointer-events: none;
    transform: skewX(-18deg);
  }
}

.closing__inner.is-visible::before {
  animation: closing-sweep 1.5s cubic-bezier(0.22, 0.61, 0.36, 1) 0.45s 1 both;
}

@keyframes closing-sweep {
  to {
    left: 125%;
  }
}

.closing__next-year {
  position: absolute;
  right: 180px;
  bottom: -36px;
  color: rgba(212, 165, 116, 0.09);
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: clamp(120px, 16vw, 200px);
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.02em;
  pointer-events: none;
  user-select: none;
}

.closing__seal {
  position: absolute;
  top: 50%;
  right: 46px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 104px;
  height: 104px;
  border-radius: 50%;
  opacity: 0;
  transform: translateY(-50%) rotate(-18deg) scale(0.9);
  transition:
    opacity 0.6s ease,
    transform 0.9s cubic-bezier(0.22, 0.61, 0.36, 1);
  transition-delay: 0.25s;
}

.closing__inner.is-visible .closing__seal {
  opacity: 1;
  transform: translateY(-50%) rotate(0deg) scale(1);
}

.closing__seal-ring {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);

  circle {
    fill: none;
    stroke: rgba(232, 203, 166, 0.55);
    stroke-width: 1.5;
    stroke-dasharray: 289;
    stroke-dashoffset: 289;
    transition: stroke-dashoffset 1.1s ease 0.3s;
  }
}

.closing__inner.is-visible .closing__seal-ring circle {
  stroke-dashoffset: 0;
}

.closing__seal-year {
  position: relative;
  color: #e8cba6;
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: 24px;
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: 0.02em;
}

.closing__seal-text {
  position: relative;
  margin-top: 2px;
  color: rgba(232, 203, 166, 0.72);
  font-size: 10px;
  letter-spacing: 0.2em;
}

.closing__eyebrow {
  color: rgba(232, 203, 166, 0.78);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.22em;
}

.closing__title {
  margin: 8px 0 0;
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: 24px;
  font-weight: 700;
}

.closing__blessing {
  position: relative;
  max-width: 640px;
  margin-top: 18px;
  padding: 14px 18px 14px 18px;
  border-left: 2px solid rgba(232, 203, 166, 0.7);
  border-radius: 0 12px 12px 0;
  background: rgba(248, 250, 252, 0.06);
}

.closing__blessing-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: rgba(232, 203, 166, 0.9);
  font-size: 10px;
  letter-spacing: 0.14em;
}

.closing__blessing-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #e8cba6;
  animation: blessing-pulse 1s ease-in-out infinite;
}

.closing__blessing-text {
  margin: 8px 0 0;
  color: #f8fafc;
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: clamp(16px, 1.8vw, 20px);
  font-weight: 500;
  line-height: 1.85;
  letter-spacing: 0.01em;
}

.closing__blessing-hint {
  display: block;
  margin-top: 6px;
  color: rgba(248, 250, 252, 0.42);
  font-size: 10px;
}

@keyframes blessing-pulse {
  0%,
  100% {
    opacity: 0.35;
  }
  50% {
    opacity: 1;
  }
}

.closing__text {
  max-width: 640px;
  margin: 16px 0 0;
  color: rgba(248, 250, 252, 0.84);
  font-size: 14px;
  line-height: 1.9;
}

.closing__quote {
  max-width: 640px;
  margin: 20px 0 0;
  padding-left: 14px;
  border-left: 2px solid rgba(212, 165, 116, 0.7);
  color: rgba(248, 250, 252, 0.7);
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: 14px;
  line-height: 1.8;
}

.closing__sign {
  display: flex;
  align-items: baseline;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 28px;
  padding-top: 16px;
  border-top: 1px solid rgba(248, 250, 252, 0.12);
}

.closing__name {
  font-size: 16px;
  font-weight: 600;
}

.closing__year {
  color: rgba(248, 250, 252, 0.55);
  font-size: 12px;
  letter-spacing: 0.04em;
}

.closing__actions {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  margin-top: 22px;
}

.closing__cta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 18px;
  border: 1px solid rgba(232, 203, 166, 0.72);
  border-radius: $radius-base;
  background: rgba(232, 203, 166, 0.1);
  color: #f2ddc2;
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0.02em;
  cursor: pointer;
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease;

  &:hover {
    border-color: #e8cba6;
    background: rgba(232, 203, 166, 0.18);
  }

  &:focus-visible {
    outline: 2px solid #e8cba6;
    outline-offset: 2px;
  }
}

.closing__link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 0;
  border: 0;
  background: transparent;
  color: rgba(248, 250, 252, 0.62);
  font: inherit;
  font-size: 12px;
  cursor: pointer;

  &:hover {
    color: #f8fafc;
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  &:focus-visible {
    outline: 2px solid #e8cba6;
    outline-offset: 3px;
    border-radius: 2px;
  }
}

.closing__next {
  margin: 16px 0 0;
  color: rgba(232, 203, 166, 0.82);
  font-size: 11px;
  letter-spacing: 0.12em;
}

@media (max-width: 900px) {
  .closing__next-year {
    display: none;
  }

  .closing__seal {
    top: 28px;
    right: 22px;
    width: 72px;
    height: 72px;
    transform: rotate(-18deg) scale(0.9);
  }

  .closing__inner.is-visible .closing__seal {
    transform: rotate(0deg) scale(1);
  }

  .closing__seal-year {
    font-size: 17px;
  }

  .closing__seal-text {
    font-size: 8px;
  }
}

@media (max-width: 640px) {
  .closing__inner {
    padding: 26px 20px 24px;
    border-radius: $radius-xl;
  }
}
</style>
