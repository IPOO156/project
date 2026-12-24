<script setup lang="ts">
import type { AnnualReportDetail } from '@/shared/api/annual-report'
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, Sparkles, X } from 'lucide-vue-next'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import ReportConfetti from './ReportConfetti.vue'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    report: AnnualReportDetail
    blessing?: string
    blessingLoading?: boolean
    headline?: string
    persona?: string
  }>(),
  { blessing: '', blessingLoading: false, headline: '', persona: '' },
)

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  poster: []
}>()

const DURATION = 5200
const index = ref(0)
const playing = ref(true)
const progress = ref(0)
let raf = 0
let startAt = 0
let elapsed = 0

const scenes = computed(() => [
  { key: 'cover', label: '开场' },
  { key: 'numbers', label: '数字' },
  { key: 'highlights', label: '高光' },
  { key: 'chapters', label: '篇章' },
  { key: 'keywords', label: '关键词' },
  { key: 'finale', label: '新章' },
])

const total = computed(() => scenes.value.length)
const isLast = computed(() => index.value >= total.value - 1)
const counter = computed(
  () => `${String(index.value + 1).padStart(2, '0')} / ${String(total.value).padStart(2, '0')}`,
)

const metrics = computed(() => {
  const o = props.report.overview
  const list = [
    { label: '今年做的事', value: String(o.totalRecords), unit: '件' },
    { label: '拿下的荣誉', value: String(o.honorCount), unit: '项' },
    { label: '志愿服务', value: String(o.volunteerHours), unit: '小时' },
    { label: '活跃月份', value: String(o.activeMonths), unit: '个月' },
  ]
  return list
})

const highlights = computed(() => {
  const all = props.report.sections.flatMap((section) =>
    section.items.map((item) => ({ ...item, categoryName: section.name })),
  )
  const sorted = [...all].sort(
    (a, b) => Number(Boolean(b.highlight)) - Number(Boolean(a.highlight)),
  )
  return sorted.slice(0, 3)
})

const chapterBars = computed(() => {
  const sections = props.report.sections.filter((section) => section.count > 0)
  const max = Math.max(1, ...sections.map((section) => section.count))
  return sections.map((section) => ({
    code: section.code,
    name: section.name,
    english: section.englishName,
    count: section.count,
    percent: Math.max(8, Math.round((section.count / max) * 100)),
  }))
})

const chapterTitle = computed(() => {
  const count = chapterBars.value.length
  if (count >= 2) return { lead: '今年的你，', em: '不只在一种身份里发光。' }
  if (count === 1) return { lead: '今年，你把一件事', em: '认认真真做到了底。' }
  return { lead: '今年的故事，', em: '还在路上。' }
})

const keywords = computed(() => {
  const fromNarrative = props.report.narrative?.keywords?.filter(Boolean) ?? []
  if (fromNarrative.length > 0) return fromNarrative
  return props.report.categoryDistribution
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count)
    .map((item) => item.name)
    .slice(0, 4)
})

const quote = computed(() => props.report.narrative?.quote?.trim() || '')
const closingText = computed(
  () =>
    props.report.narrative?.closing?.trim() ||
    `愿你在 ${props.report.year + 1} 年继续保持热爱，奔赴下一场山海。`,
)

function stopLoop() {
  cancelAnimationFrame(raf)
  raf = 0
}

function tick(now: number) {
  if (!playing.value) return
  const current = elapsed + (now - startAt)
  progress.value = Math.min(1, current / DURATION)
  if (current >= DURATION) {
    if (!isLast.value) {
      go(index.value + 1)
    } else {
      playing.value = false
      progress.value = 1
    }
    return
  }
  raf = requestAnimationFrame(tick)
}

function beginLoop() {
  stopLoop()
  startAt = performance.now()
  if (playing.value) raf = requestAnimationFrame(tick)
}

function go(next: number) {
  const target = Math.min(total.value - 1, Math.max(0, next))
  index.value = target
  elapsed = 0
  progress.value = 0
  if (isLast.value && target === total.value - 1) {
    // 最后一幕自动播放完毕后停在结尾，不循环
  }
  beginLoop()
}

function next() {
  if (isLast.value) {
    playing.value = false
    progress.value = 1
    stopLoop()
    return
  }
  go(index.value + 1)
}

function prev() {
  go(index.value - 1)
}

function togglePlay() {
  if (playing.value) {
    elapsed += performance.now() - startAt
    playing.value = false
    stopLoop()
    return
  }
  if (isLast.value && progress.value >= 1) {
    go(0)
    playing.value = true
    return
  }
  playing.value = true
  beginLoop()
}

function replay() {
  index.value = 0
  elapsed = 0
  progress.value = 0
  playing.value = true
  beginLoop()
}

function close() {
  playing.value = false
  stopLoop()
  emit('update:modelValue', false)
}

function openPoster() {
  emit('poster')
}

function onKeydown(event: KeyboardEvent) {
  if (!props.modelValue) return
  if (event.key === 'Escape') {
    event.preventDefault()
    close()
  } else if (event.key === 'ArrowRight') {
    event.preventDefault()
    next()
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault()
    prev()
  } else if (event.key === ' ') {
    event.preventDefault()
    togglePlay()
  }
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      window.addEventListener('keydown', onKeydown)
      index.value = 0
      elapsed = 0
      progress.value = 0
      playing.value = true
      beginLoop()
    } else {
      window.removeEventListener('keydown', onKeydown)
      playing.value = false
      stopLoop()
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  stopLoop()
})
</script>

<template>
  <Teleport to="body">
    <Transition name="film-fade">
      <div v-if="modelValue" class="film" role="dialog" aria-modal="true" aria-label="年度成长影片">
        <span class="film__grid" aria-hidden="true" />

        <header class="film__top">
          <span class="film__brand">
            <Sparkles :size="14" aria-hidden="true" />
            年度影片 · {{ report.year }}
          </span>
          <button type="button" class="film__close" aria-label="关闭年度影片" @click="close">
            <X :size="18" aria-hidden="true" />
          </button>
        </header>

        <div class="film__progress" aria-hidden="true">
          <i :style="{ width: `${Math.round(progress * 100)}%` }" />
        </div>

        <main class="film__stage">
          <Transition name="film-scene" mode="out-in">
            <div :key="index" class="film-scene">
              <!-- 第 1 幕：开场 -->
              <template v-if="index === 0">
                <p class="film-scene__eyebrow">
                  <span class="film-scene__dot" />
                  ANNUAL GROWTH REPORT · {{ report.year }}
                </p>
                <span class="film-scene__watermark" aria-hidden="true">{{ report.year }}</span>
                <h2 class="film-scene__title film-scene__title--cover">
                  {{ headline || report.headline }}
                </h2>
                <p class="film-scene__owner">
                  {{ report.student.name || '同学' }}
                  <span v-if="report.student.userNo">{{ report.student.userNo }}</span>
                </p>
                <p v-if="persona" class="film-scene__persona">
                  <Sparkles :size="13" aria-hidden="true" />
                  年度画像 · {{ persona }}
                </p>
                <p class="film-scene__sub">这一年你做过的事，比想象中多得多。</p>
              </template>

              <!-- 第 2 幕：数字 -->
              <template v-else-if="index === 1">
                <p class="film-scene__topline">
                  <span>01 / A YEAR IN NUMBERS</span><span>年度数字</span>
                </p>
                <h2 class="film-scene__title">你今年做的每件事，<em>都算数。</em></h2>
                <div class="film-metrics">
                  <div v-for="metric in metrics" :key="metric.label" class="film-metric">
                    <span class="film-metric__label">{{ metric.label }}</span>
                    <span class="film-metric__value">
                      {{ metric.value }}<small>{{ metric.unit }}</small>
                    </span>
                  </div>
                </div>
                <p class="film-scene__note">只算你今年真实做成、通过审核的事</p>
              </template>

              <!-- 第 3 幕：高光 -->
              <template v-else-if="index === 2">
                <p class="film-scene__topline"><span>02 / HIGHLIGHTS</span><span>年度高光</span></p>
                <h2 class="film-scene__title">这些瞬间，<em>值得被记住。</em></h2>
                <ol class="film-highlights">
                  <li
                    v-for="(item, itemIndex) in highlights"
                    :key="item.id"
                    class="film-highlight"
                    :style="{ '--i': itemIndex }"
                  >
                    <span class="film-highlight__index" aria-hidden="true">
                      {{ String(itemIndex + 1).padStart(2, '0') }}
                    </span>
                    <div class="film-highlight__body">
                      <span class="film-highlight__meta">
                        {{ item.dateLabel || item.date || '—' }}
                        <template v-if="item.categoryName"> · {{ item.categoryName }}</template>
                      </span>
                      <strong class="film-highlight__title">{{ item.title }}</strong>
                    </div>
                  </li>
                </ol>
                <p v-if="highlights.length === 0" class="film-scene__note">
                  这一年还在积累，高光正在路上。
                </p>
              </template>

              <!-- 第 4 幕：篇章 -->
              <template v-else-if="index === 3">
                <p class="film-scene__topline"><span>03 / CHAPTERS</span><span>成长篇章</span></p>
                <h2 class="film-scene__title">
                  {{ chapterTitle.lead }}<em>{{ chapterTitle.em }}</em>
                </h2>
                <ul class="film-chapters">
                  <li
                    v-for="(bar, barIndex) in chapterBars"
                    :key="bar.code"
                    class="film-chapter"
                    :style="{ '--i': barIndex, '--p': `${bar.percent}%` }"
                  >
                    <span class="film-chapter__name">
                      {{ bar.name }}
                      <small>{{ bar.english }}</small>
                    </span>
                    <span class="film-chapter__track">
                      <i />
                    </span>
                    <span class="film-chapter__count">{{ bar.count }} 件</span>
                  </li>
                </ul>
                <p v-if="chapterBars.length === 0" class="film-scene__note">今年的故事还在积累。</p>
              </template>

              <!-- 第 5 幕：关键词 -->
              <template v-else-if="index === 4">
                <p class="film-scene__topline"><span>04 / KEYWORDS</span><span>年度关键词</span></p>
                <h2 class="film-scene__title film-scene__title--keywords">
                  <span
                    v-for="(word, wordIndex) in keywords"
                    :key="word"
                    :style="{ '--i': wordIndex }"
                  >
                    #{{ word }}
                  </span>
                </h2>
                <blockquote v-if="quote" class="film-quote">“{{ quote }}”</blockquote>
                <p v-else class="film-scene__sub">
                  {{ report.student.name || '同学' }} · {{ report.year }} 年度成长总结
                </p>
              </template>

              <!-- 第 6 幕：新章 -->
              <template v-else>
                <ReportConfetti :active="modelValue && index === total - 1" :count="140" />
                <span class="film-scene__next-year" aria-hidden="true">{{ report.year + 1 }}</span>
                <p class="film-scene__eyebrow">
                  <span class="film-scene__dot" />
                  {{ report.year + 1 }} · THE NEXT CHAPTER
                </p>
                <h2 class="film-scene__title film-scene__title--finale">
                  下一章，<em>一起写。</em>
                </h2>
                <p class="film-scene__sub film-blessing">
                  {{ blessing || closingText }}
                </p>
                <p v-if="blessingLoading" class="film-blessing__hint">
                  AI 正在根据你的年度数据写一句话…
                </p>
                <div class="film-finale__actions">
                  <button type="button" class="film-btn film-btn--primary" @click="replay">
                    <RotateCcw :size="14" aria-hidden="true" />
                    重新播放
                  </button>
                  <button type="button" class="film-btn" @click="openPoster">生成年度海报</button>
                  <button type="button" class="film-btn" @click="close">查看完整报告</button>
                </div>
                <p class="film-scene__note">按 Esc 关闭 · ← → 切换 · 空格暂停</p>
              </template>
            </div>
          </Transition>
        </main>

        <footer class="film__controls">
          <div class="film__nav">
            <button type="button" class="film-ctrl" aria-label="上一幕" @click="prev">
              <ChevronLeft :size="18" aria-hidden="true" />
            </button>
            <button
              type="button"
              class="film-ctrl film-ctrl--play"
              :aria-label="playing ? '暂停播放' : '继续播放'"
              @click="togglePlay"
            >
              <Pause v-if="playing" :size="16" aria-hidden="true" />
              <Play v-else :size="16" aria-hidden="true" />
            </button>
            <button type="button" class="film-ctrl" aria-label="下一幕" @click="next">
              <ChevronRight :size="18" aria-hidden="true" />
            </button>
          </div>

          <div class="film__dots" role="tablist" aria-label="影片章节">
            <button
              v-for="(scene, sceneIndex) in scenes"
              :key="scene.key"
              type="button"
              role="tab"
              class="film-dot"
              :class="{ 'is-active': sceneIndex === index, 'is-passed': sceneIndex < index }"
              :aria-selected="sceneIndex === index"
              :aria-label="`第 ${sceneIndex + 1} 幕：${scene.label}`"
              @click="go(sceneIndex)"
            />
          </div>

          <span class="film__counter">{{ counter }}</span>
        </footer>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped lang="scss">
.film {
  position: fixed;
  inset: 0;
  z-index: 2150;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: linear-gradient(150deg, #0c1c30 0%, #152e4c 55%, #1d3a5f 100%);
  color: #f8fafc;
}

.film__grid {
  position: absolute;
  inset: 0;
  background-image: repeating-linear-gradient(
    90deg,
    rgba(248, 250, 252, 0.04) 0 1px,
    transparent 1px 104px
  );
  mask-image: linear-gradient(180deg, rgba(0, 0, 0, 0.7), transparent 90%);
  pointer-events: none;
}

.film__top {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 28px 12px;
}

.film__brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: rgba(248, 250, 252, 0.78);
  font-size: 12px;
  letter-spacing: 0.12em;
}

.film__close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border: 1px solid rgba(248, 250, 252, 0.22);
  border-radius: 50%;
  background: rgba(248, 250, 252, 0.06);
  color: #f8fafc;
  cursor: pointer;
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease;

  &:hover {
    border-color: rgba(232, 203, 166, 0.7);
    background: rgba(248, 250, 252, 0.12);
  }
}

.film__progress {
  position: relative;
  z-index: 2;
  height: 2px;
  margin: 0 28px;
  overflow: hidden;
  border-radius: 999px;
  background: rgba(248, 250, 252, 0.12);

  i {
    display: block;
    height: 100%;
    border-radius: 999px;
    background: linear-gradient(90deg, #c9975b, #e8cba6);
    transition: width 0.12s linear;
  }
}

.film__stage {
  position: relative;
  z-index: 2;
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  min-height: 0;
  padding: 20px 32px;
  overflow: hidden;
}

.film-scene {
  position: relative;
  width: min(1000px, 100%);
  max-height: 100%;
}

.film-scene__eyebrow {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0 0 18px;
  color: rgba(232, 203, 166, 0.9);
  font-size: 11px;
  letter-spacing: 0.2em;
}

.film-scene__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #e8cba6;
}

.film-scene__topline {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin: 0 0 22px;
  color: rgba(248, 250, 252, 0.5);
  font-size: 10px;
  letter-spacing: 0.18em;
}

.film-scene__watermark {
  position: absolute;
  top: -60px;
  right: -10px;
  color: rgba(212, 165, 116, 0.14);
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: clamp(160px, 24vw, 300px);
  font-weight: 700;
  line-height: 1;
  pointer-events: none;
  user-select: none;
}

.film-scene__title {
  position: relative;
  margin: 0;
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: clamp(30px, 4.6vw, 54px);
  font-weight: 700;
  line-height: 1.28;
  letter-spacing: 0.01em;

  em {
    color: #e8cba6;
    font-style: normal;
  }
}

.film-scene__title--cover {
  max-width: 820px;
  font-size: clamp(36px, 5.6vw, 68px);
  line-height: 1.22;
}

.film-scene__title--keywords {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 26px;

  span {
    opacity: 0;
    animation: film-word-in 0.6s cubic-bezier(0.22, 0.61, 0.36, 1) both;
    animation-delay: calc(var(--i, 0) * 120ms + 120ms);
  }
}

.film-scene__title--finale {
  font-size: clamp(40px, 6vw, 76px);
}

.film-scene__owner {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin: 26px 0 0;
  font-size: 18px;
  font-weight: 600;

  span {
    color: rgba(248, 250, 252, 0.55);
    font-size: 13px;
    font-weight: 400;
  }
}

.film-scene__sub {
  margin: 18px 0 0;
  color: rgba(248, 250, 252, 0.72);
  font-size: 15px;
  line-height: 1.9;
}

.film-scene__persona {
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

.film-scene__note {
  margin: 18px 0 0;
  color: rgba(248, 250, 252, 0.4);
  font-size: 11px;
  letter-spacing: 0.04em;
}

.film-metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0;
  margin-top: 34px;
  border-top: 1px solid rgba(248, 250, 252, 0.14);
  border-bottom: 1px solid rgba(248, 250, 252, 0.14);
}

.film-metric {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 22px 18px;
  border-left: 1px solid rgba(248, 250, 252, 0.12);

  &:first-child {
    border-left: 0;
    padding-left: 0;
  }
}

.film-metric__label {
  color: rgba(248, 250, 252, 0.55);
  font-size: 12px;
  letter-spacing: 0.04em;
}

.film-metric__value {
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: clamp(38px, 5vw, 64px);
  font-weight: 700;
  line-height: 1;

  small {
    margin-left: 4px;
    color: #e8cba6;
    font-family: 'PingFang SC', 'Microsoft YaHei', sans-serif;
    font-size: 12px;
    font-weight: 400;
  }
}

.film-highlights {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 30px 0 0;
  padding: 0;
  list-style: none;
}

.film-highlight {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 14px 18px;
  border: 1px solid rgba(248, 250, 252, 0.14);
  border-radius: 12px;
  background: rgba(248, 250, 252, 0.05);
  animation: film-row-in 0.55s cubic-bezier(0.22, 0.61, 0.36, 1) both;
  animation-delay: calc(var(--i, 0) * 110ms + 160ms);
}

.film-highlight__index {
  color: #e8cba6;
  font-family: 'Bahnschrift', 'DIN Condensed', sans-serif;
  font-size: 26px;
  font-weight: 600;
  line-height: 1;
}

.film-highlight__body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.film-highlight__meta {
  color: rgba(248, 250, 252, 0.5);
  font-size: 11px;
}

.film-highlight__title {
  overflow: hidden;
  font-size: 16px;
  font-weight: 600;
  line-height: 1.5;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.film-chapters {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin: 34px 0 0;
  padding: 0;
  list-style: none;
}

.film-chapter {
  display: grid;
  grid-template-columns: 150px minmax(0, 1fr) 64px;
  align-items: center;
  gap: 16px;
}

.film-chapter__name {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;

  small {
    color: rgba(248, 250, 252, 0.4);
    font-size: 9px;
    font-weight: 400;
    letter-spacing: 0.1em;
  }
}

.film-chapter__track {
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  background: rgba(248, 250, 252, 0.12);

  i {
    display: block;
    width: var(--p, 0%);
    height: 100%;
    border-radius: 999px;
    background: linear-gradient(90deg, rgba(212, 165, 116, 0.85), #e8cba6);
    transform-origin: left center;
    animation: film-bar-grow 0.9s cubic-bezier(0.22, 0.61, 0.36, 1) both;
    animation-delay: calc(var(--i, 0) * 90ms + 140ms);
  }
}

.film-chapter__count {
  color: rgba(248, 250, 252, 0.72);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  text-align: right;
}

.film-quote {
  max-width: 720px;
  margin: 34px 0 0;
  padding-left: 18px;
  border-left: 2px solid rgba(232, 203, 166, 0.6);
  color: rgba(248, 250, 252, 0.78);
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: 17px;
  line-height: 2;
}

.film-scene__next-year {
  position: absolute;
  top: -80px;
  right: -20px;
  color: rgba(212, 165, 116, 0.13);
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: clamp(180px, 26vw, 320px);
  font-weight: 700;
  line-height: 1;
  pointer-events: none;
  user-select: none;
}

.film-blessing {
  max-width: 720px;
  color: rgba(248, 250, 252, 0.86);
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: clamp(15px, 1.8vw, 19px);
  line-height: 1.95;
}

.film-blessing__hint {
  margin: 8px 0 0;
  color: rgba(232, 203, 166, 0.65);
  font-size: 11px;
}

.film-finale__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 28px;
}

.film-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 38px;
  padding: 0 18px;
  border: 1px solid rgba(248, 250, 252, 0.24);
  border-radius: 8px;
  background: rgba(248, 250, 252, 0.06);
  color: #f8fafc;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease;

  &:hover {
    border-color: rgba(232, 203, 166, 0.7);
    background: rgba(248, 250, 252, 0.12);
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

.film__controls {
  position: relative;
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 28px 22px;
}

.film__nav {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.film-ctrl {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border: 1px solid rgba(248, 250, 252, 0.18);
  border-radius: 50%;
  background: transparent;
  color: rgba(248, 250, 252, 0.82);
  cursor: pointer;
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease;

  &:hover {
    border-color: rgba(232, 203, 166, 0.7);
    background: rgba(248, 250, 252, 0.08);
  }

  &--play {
    width: 40px;
    height: 40px;
    border-color: rgba(232, 203, 166, 0.6);
    background: rgba(232, 203, 166, 0.14);
    color: #e8cba6;
  }
}

.film__dots {
  display: flex;
  align-items: center;
  gap: 8px;
}

.film-dot {
  width: 22px;
  height: 3px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: rgba(248, 250, 252, 0.22);
  cursor: pointer;
  transition:
    width 0.25s ease,
    background-color 0.25s ease;

  &.is-passed {
    background: rgba(232, 203, 166, 0.55);
  }

  &.is-active {
    width: 34px;
    background: #e8cba6;
  }
}

.film__counter {
  color: rgba(248, 250, 252, 0.55);
  font-family: 'Bahnschrift', 'DIN Condensed', sans-serif;
  font-size: 11px;
  letter-spacing: 0.14em;
}

.film-fade-enter-active,
.film-fade-leave-active {
  transition: opacity 0.35s ease;
}

.film-fade-enter-from,
.film-fade-leave-to {
  opacity: 0;
}

.film-scene-enter-active,
.film-scene-leave-active {
  transition:
    opacity 0.5s ease,
    transform 0.5s cubic-bezier(0.22, 0.61, 0.36, 1),
    filter 0.5s ease;
}

.film-scene-enter-from {
  opacity: 0;
  filter: blur(8px);
  transform: translateY(12px);
}

.film-scene-leave-to {
  opacity: 0;
  filter: blur(6px);
  transform: translateY(-8px);
}

@keyframes film-word-in {
  from {
    opacity: 0;
    transform: translateY(14px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes film-row-in {
  from {
    opacity: 0;
    transform: translateX(-14px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes film-bar-grow {
  from {
    transform: scaleX(0);
  }
  to {
    transform: scaleX(1);
  }
}

@media (max-width: 760px) {
  .film__top {
    padding: 14px 16px 10px;
  }

  .film__progress {
    margin: 0 16px;
  }

  .film__stage {
    padding: 16px 18px;
  }

  .film-scene__title {
    font-size: clamp(26px, 7vw, 36px);
  }

  .film-scene__title--cover {
    font-size: clamp(30px, 9vw, 42px);
  }

  .film-scene__title--finale {
    font-size: clamp(34px, 10vw, 46px);
  }

  .film-metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    margin-top: 22px;
  }

  .film-metric {
    padding: 14px 10px;
    border-left: 0;

    &:nth-child(even) {
      padding-left: 14px;
      border-left: 1px solid rgba(248, 250, 252, 0.12);
    }

    &:nth-child(n + 3) {
      border-top: 1px solid rgba(248, 250, 252, 0.12);
    }
  }

  .film-metric__value {
    font-size: 34px;
  }

  .film-highlights {
    margin-top: 20px;
    gap: 8px;
  }

  .film-highlight {
    padding: 10px 12px;
    gap: 12px;
  }

  .film-highlight__index {
    font-size: 20px;
  }

  .film-highlight__title {
    font-size: 14px;
  }

  .film-chapters {
    margin-top: 22px;
    gap: 12px;
  }

  .film-chapter {
    grid-template-columns: 92px minmax(0, 1fr) 44px;
    gap: 10px;
  }

  .film-chapter__name small {
    display: none;
  }

  .film-quote {
    margin-top: 22px;
    font-size: 14px;
  }

  .film__controls {
    padding: 10px 16px 16px;
  }

  .film-dot {
    width: 14px;
  }

  .film-dot.is-active {
    width: 22px;
  }
}
</style>
