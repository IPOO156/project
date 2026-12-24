<script setup lang="ts">
/**
 * AnnualReportDialog - 年度成长总结（消息中心弹窗）
 *
 * 市面年度总结普遍采用「消息中心入口 + 沉浸式弹窗 / 影片回放」，不再单独占侧边栏。
 * 内容对接文档第十三章年度报告接口，接口失败时展示错误与重试，不做本地降级。
 * 结构：封面 → 序章 → 年度数字/节奏 → AI 年度画像 → 高光 → 四季篇章 → 成长篇章 → 证书/足迹/学业 → 关键词 → 结语 → 完整报告。
 */
import { Download, Image as ImageIcon, List, Loader2, Play, RefreshCw, X } from 'lucide-vue-next'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import LearningPanel from './components/LearningPanel.vue'
import OverviewStats from './components/OverviewStats.vue'
import ReportCertificates from './components/ReportCertificates.vue'
import ReportClosing from './components/ReportClosing.vue'
import ReportEmpty from './components/ReportEmpty.vue'
import ReportFilm from './components/ReportFilm.vue'
import ReportFootprints from './components/ReportFootprints.vue'
import ReportFullArchive from './components/ReportFullArchive.vue'
import ReportGenerating from './components/ReportGenerating.vue'
import ReportHero from './components/ReportHero.vue'
import ReportHighlights from './components/ReportHighlights.vue'
import ReportKeywords from './components/ReportKeywords.vue'
import ReportNavRail from './components/ReportNavRail.vue'
import ReportPersona from './components/ReportPersona.vue'
import ReportPosterDialog from './components/ReportPosterDialog.vue'
import ReportPrologue from './components/ReportPrologue.vue'
import ReportSeasons from './components/ReportSeasons.vue'
import ReportSkeleton from './components/ReportSkeleton.vue'
import SectionCards from './components/SectionCards.vue'
import { useAiBlessing } from './composables/useAiBlessing'
import { useAnnualReport } from './composables/useAnnualReport'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 从登录邀请弹窗进入时自动播放年度影片 */
    startWithFilm?: boolean
  }>(),
  { startWithFilm: false },
)
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()

const {
  listLoading,
  listError,
  selectedYear,
  report,
  detailLoading,
  detailError,
  generating,
  generateError,
  yearOptions,
  hasGeneratedYears,
  selectedSummary,
  loadList,
  loadDetail,
  handleYearChange,
  handleGenerate,
  exportMarkdown,
} = useAnnualReport()

const {
  persona,
  personaDesc,
  personaTags,
  headline,
  blessing,
  loading: blessingLoading,
  isAi: blessingAi,
} = useAiBlessing(report)

const scrollerRef = ref<HTMLElement | null>(null)
const filmOpen = ref(false)
const posterOpen = ref(false)
const outlineOpen = ref(false)
let initialized = false
let previousOverflow = ''
let autoFilmConsumed = false
let autoFilmTimer = 0

const showStory = computed(
  () => !listLoading.value && !detailLoading.value && !detailError.value && Boolean(report.value),
)

const hasSeasonData = computed(() => {
  const current = report.value
  if (!current) return false
  return (
    current.timeline.some((item) => Boolean(item.date)) ||
    current.sections.some((section) => section.items.some((item) => Boolean(item.date)))
  )
})

const hasHighlights = computed(() =>
  Boolean(report.value?.sections.some((section) => section.items.length > 0)),
)

const hasKeywords = computed(() => {
  const current = report.value
  if (!current) return false
  return (
    (current.narrative?.keywords?.filter(Boolean).length ?? 0) > 0 ||
    current.categoryDistribution.some((item) => item.count > 0)
  )
})

const hasCertificates = computed(() => {
  const current = report.value
  if (!current) return false
  const honor =
    current.sections.find((section) => section.code === 'honor') ??
    current.sections.find((section) => section.name.includes('荣誉'))
  return Boolean(honor && honor.items.length > 0)
})

const hasFootprints = computed(() =>
  Boolean(report.value?.timeline.some((item) => Boolean(item.date))),
)

const hasLearning = computed(() => {
  const l = report.value?.learning
  if (!l) return false
  return Boolean(
    (l.courses?.length ?? 0) > 0 ||
    (l.semesters?.length ?? 0) > 0 ||
    l.totalCourses > 0 ||
    l.latestSemester,
  )
})

const outlineItems = computed(() => {
  const list = [
    { id: 'report-cover', label: '封面' },
    { id: 'report-prologue', label: '序章' },
    { id: 'report-numbers', label: '年度数字' },
    { id: 'report-persona', label: 'AI 年度画像' },
  ]
  if (hasHighlights.value) list.push({ id: 'report-highlights', label: '高光时刻' })
  if (hasSeasonData.value) list.push({ id: 'report-seasons', label: '四季篇章' })
  list.push({ id: 'report-chapters', label: '成长篇章' })
  if (hasCertificates.value) list.push({ id: 'report-certificates', label: '证书与荣誉' })
  if (hasFootprints.value) list.push({ id: 'report-footprints', label: '年度足迹' })
  if (hasLearning.value) list.push({ id: 'report-learning', label: '学业收获' })
  if (hasKeywords.value) list.push({ id: 'report-keywords', label: '年度关键词' })
  list.push({ id: 'report-closing', label: '写在最后' })
  list.push({ id: 'report-full', label: '完整报告' })
  return list
})

function close() {
  outlineOpen.value = false
  emit('update:modelValue', false)
}

/** 从登录邀请进入且报告已就绪时，自动播放年度影片（每次进入只触发一次） */
function tryAutoFilm() {
  if (
    autoFilmConsumed ||
    !props.modelValue ||
    !props.startWithFilm ||
    !showStory.value ||
    !report.value ||
    filmOpen.value
  ) {
    return
  }
  autoFilmConsumed = true
  window.clearTimeout(autoFilmTimer)
  autoFilmTimer = window.setTimeout(() => {
    if (props.modelValue && report.value && showStory.value) filmOpen.value = true
  }, 420)
}

function onKeydown(event: KeyboardEvent) {
  if (!props.modelValue || event.key !== 'Escape') return
  if (posterOpen.value || filmOpen.value) return
  if (outlineOpen.value) {
    outlineOpen.value = false
    return
  }
  close()
}

function lockBody(lock: boolean) {
  if (lock) {
    previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
  } else {
    document.body.style.overflow = previousOverflow
  }
}

function jumpToSection(id: string) {
  outlineOpen.value = false
  const target = document.getElementById(id)
  target?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function onYearChange(year: number) {
  outlineOpen.value = false
  void handleYearChange(year)
}

function openPosterFromFilm() {
  filmOpen.value = false
  window.setTimeout(() => {
    posterOpen.value = true
  }, 80)
}

function exportFromOutline() {
  outlineOpen.value = false
  exportMarkdown()
}

function regenerateFromOutline() {
  outlineOpen.value = false
  void handleGenerate(true)
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      lockBody(true)
      window.addEventListener('keydown', onKeydown)
      if (!initialized) {
        initialized = true
        void loadList()
      } else if (listError.value) {
        void loadList()
      }
    } else {
      lockBody(false)
      window.removeEventListener('keydown', onKeydown)
      outlineOpen.value = false
      filmOpen.value = false
      posterOpen.value = false
      autoFilmConsumed = false
      window.clearTimeout(autoFilmTimer)
    }
  },
  { immediate: true },
)

watch(
  [() => props.modelValue, () => props.startWithFilm, showStory, report],
  () => {
    tryAutoFilm()
  },
  { immediate: true },
)

watch(
  () => (report.value ? `${report.value.year}-${report.value.generatedAt}` : ''),
  async () => {
    await nextTick()
    if (scrollerRef.value) scrollerRef.value.scrollTop = 0
  },
)

onBeforeUnmount(() => {
  lockBody(false)
  window.removeEventListener('keydown', onKeydown)
  window.clearTimeout(autoFilmTimer)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="ar-dialog">
      <div v-if="modelValue" class="ar-mask" @click.self="close">
        <div class="ar-dialog" role="dialog" aria-modal="true" aria-label="年度成长总结">
          <header class="ar-dialog__bar">
            <div class="ar-dialog__brand">
              <span class="ar-dialog__mark" aria-hidden="true">年</span>
              <div class="ar-dialog__brand-text">
                <strong>年度成长总结</strong>
                <small>ANNUAL GROWTH REPORT</small>
              </div>
            </div>

            <div class="ar-dialog__tools">
              <el-select
                :model-value="selectedYear"
                class="ar-dialog__year"
                placeholder="年份"
                aria-label="选择报告年份"
                @change="onYearChange"
              >
                <el-option
                  v-for="option in yearOptions"
                  :key="option.value"
                  :label="option.label"
                  :value="option.value"
                />
              </el-select>

              <button
                v-if="report"
                type="button"
                class="ar-tool ar-tool--film"
                aria-label="播放年度影片"
                :disabled="generating"
                @click="filmOpen = true"
              >
                <Play :size="13" aria-hidden="true" />
                <span class="ar-tool__label">播放影片</span>
              </button>
              <button
                v-if="report"
                type="button"
                class="ar-tool"
                aria-label="生成年度海报"
                :disabled="generating"
                @click="posterOpen = true"
              >
                <ImageIcon :size="14" aria-hidden="true" />
                <span class="ar-tool__label">年度海报</span>
              </button>
              <button
                v-if="report?.markdown"
                type="button"
                class="ar-tool ar-tool--desktop"
                aria-label="导出 Markdown"
                :disabled="generating"
                @click="exportMarkdown"
              >
                <Download :size="14" aria-hidden="true" />
              </button>
              <button
                v-if="report"
                type="button"
                class="ar-tool ar-tool--desktop"
                aria-label="重新生成年度报告"
                :disabled="generating"
                @click="handleGenerate(true)"
              >
                <RefreshCw :size="14" :class="{ 'is-spinning': generating }" aria-hidden="true" />
              </button>
              <button
                type="button"
                class="ar-tool"
                :aria-label="outlineOpen ? '关闭目录' : '打开目录'"
                :aria-expanded="outlineOpen"
                @click="outlineOpen = !outlineOpen"
              >
                <List :size="15" aria-hidden="true" />
              </button>
              <button
                type="button"
                class="ar-tool ar-tool--close"
                aria-label="关闭年度总结"
                @click="close"
              >
                <X :size="16" aria-hidden="true" />
              </button>
            </div>

            <Transition name="ar-outline">
              <div v-if="outlineOpen" class="ar-outline" role="menu" aria-label="报告目录">
                <div class="ar-outline__grid">
                  <button
                    v-for="(item, index) in outlineItems"
                    :key="item.id"
                    type="button"
                    role="menuitem"
                    class="ar-outline__item"
                    @click="jumpToSection(item.id)"
                  >
                    <span aria-hidden="true">{{ String(index + 1).padStart(2, '0') }}</span>
                    {{ item.label }}
                  </button>
                </div>
                <div v-if="report" class="ar-outline__foot">
                  <button
                    v-if="report.markdown"
                    type="button"
                    class="ar-outline__action"
                    @click="exportFromOutline"
                  >
                    <Download :size="13" aria-hidden="true" />
                    导出 Markdown
                  </button>
                  <button
                    type="button"
                    class="ar-outline__action"
                    :disabled="generating"
                    @click="regenerateFromOutline"
                  >
                    <RefreshCw :size="13" aria-hidden="true" />
                    重新生成
                  </button>
                </div>
              </div>
            </Transition>
          </header>

          <div ref="scrollerRef" class="ar-dialog__scroll" data-report-scroll>
            <div class="ar-dialog__body">
              <div v-if="listError" class="ar-alert" role="alert">
                <span>{{ listError }}</span>
                <button type="button" class="ar-link" @click="loadList">重新加载</button>
              </div>

              <ReportSkeleton v-if="listLoading" />

              <template v-else-if="!listError">
                <ReportGenerating v-if="generating && !report" :year="selectedYear" />

                <ReportSkeleton v-else-if="detailLoading" :cells="6" label="正在加载报告内容" />

                <section v-else-if="detailError" class="ar-state" role="alert">
                  <h2 class="ar-state__title">报告加载失败</h2>
                  <p class="ar-state__desc">{{ detailError }}</p>
                  <button
                    type="button"
                    class="ar-btn ar-btn--primary"
                    @click="loadDetail(selectedYear)"
                  >
                    重新加载
                  </button>
                </section>

                <template v-else-if="report">
                  <div v-if="generating" class="ar-banner" role="status">
                    <Loader2 :size="14" class="is-spinning" aria-hidden="true" />
                    正在重新生成 {{ selectedYear }} 年度报告，完成后会自动更新…
                  </div>
                  <div v-else-if="generateError" class="ar-alert" role="alert">
                    <span>{{ generateError }}</span>
                    <button type="button" class="ar-link" @click="handleGenerate(true)">
                      重新生成
                    </button>
                  </div>

                  <div :key="`${report.year}-${report.generatedAt}`" class="ar-story">
                    <section id="report-cover" data-report-section="cover" class="ar-anchor">
                      <ReportHero
                        :report="report"
                        :headline="headline"
                        :persona="persona"
                        :persona-loading="blessingLoading"
                        @start="jumpToSection('report-prologue')"
                        @film="filmOpen = true"
                      />
                    </section>

                    <section id="report-prologue" data-report-section="prologue" class="ar-anchor">
                      <ReportPrologue :report="report" />
                    </section>

                    <section id="report-numbers" data-report-section="numbers" class="ar-anchor">
                      <OverviewStats
                        :overview="report.overview"
                        :monthly="report.monthlyDistribution"
                        :timeline="report.timeline"
                      />
                    </section>

                    <section id="report-persona" data-report-section="persona" class="ar-anchor">
                      <ReportPersona
                        :persona="persona"
                        :description="personaDesc"
                        :tags="personaTags"
                        :year="report.year"
                        :loading="blessingLoading"
                        :is-ai="blessingAi"
                      />
                    </section>

                    <section
                      v-if="hasHighlights"
                      id="report-highlights"
                      data-report-section="highlights"
                      class="ar-anchor"
                    >
                      <ReportHighlights :sections="report.sections" />
                    </section>

                    <section
                      v-if="hasSeasonData"
                      id="report-seasons"
                      data-report-section="seasons"
                      class="ar-anchor"
                    >
                      <ReportSeasons :report="report" />
                    </section>

                    <section id="report-chapters" data-report-section="chapters" class="ar-anchor">
                      <SectionCards :sections="report.sections" />
                    </section>

                    <section
                      v-if="hasCertificates"
                      id="report-certificates"
                      data-report-section="certificates"
                      class="ar-anchor"
                    >
                      <ReportCertificates :report="report" />
                    </section>

                    <section
                      v-if="hasFootprints"
                      id="report-footprints"
                      data-report-section="footprints"
                      class="ar-anchor"
                    >
                      <ReportFootprints :report="report" />
                    </section>

                    <section
                      v-if="hasLearning"
                      id="report-learning"
                      data-report-section="learning"
                      class="ar-anchor"
                    >
                      <LearningPanel
                        :learning="report.learning"
                        title="学业收获"
                        eyebrow="ACADEMIC GROWTH"
                      />
                    </section>

                    <section
                      v-if="hasKeywords"
                      id="report-keywords"
                      data-report-section="keywords"
                      class="ar-anchor"
                    >
                      <ReportKeywords :report="report" />
                    </section>

                    <section id="report-closing" data-report-section="closing" class="ar-anchor">
                      <ReportClosing
                        :report="report"
                        :blessing="blessing"
                        :blessing-loading="blessingLoading"
                        :blessing-ai="blessingAi"
                        @poster="posterOpen = true"
                        @film="filmOpen = true"
                      />
                    </section>

                    <section id="report-full" data-report-section="full" class="ar-anchor">
                      <ReportFullArchive :report="report" />
                    </section>
                  </div>
                </template>

                <ReportEmpty
                  v-else
                  :year="selectedYear"
                  :has-generated-years="hasGeneratedYears"
                  :summary="selectedSummary"
                  :error="generateError"
                  :generating="generating"
                  @generate="handleGenerate(false)"
                />
              </template>
            </div>
          </div>

          <ReportNavRail v-if="showStory && report" :key="`${report.year}-${report.generatedAt}`" />

          <ReportFilm
            v-if="report"
            v-model="filmOpen"
            :report="report"
            :headline="headline"
            :persona="persona"
            :blessing="blessing"
            :blessing-loading="blessingLoading"
            @poster="openPosterFromFilm"
          />

          <ReportPosterDialog v-if="report" v-model="posterOpen" :report="report" />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped lang="scss">
.ar-mask {
  position: fixed;
  inset: 0;
  z-index: 2100;
  display: flex;
  background: #0b1626;
}

.ar-dialog {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100vw;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  border: 0;
  border-radius: 0;
  background: var(--mc-bg-page, #f4f6f9);
  color: var(--mc-text-primary, #1f2937);
}

.ar-dialog__bar {
  position: relative;
  z-index: 8;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex: none;
  gap: 12px;
  height: 62px;
  padding: 0 18px;
  border-bottom: 1px solid var(--mc-border, #e3e8ef);
  background: var(--mc-bg-card, #fff);
}

.ar-dialog__brand {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.ar-dialog__mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 9px;
  background: linear-gradient(150deg, #162f4d, #24476f);
  color: #e8cba6;
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: 16px;
  font-weight: 700;
}

.ar-dialog__brand-text {
  display: flex;
  flex-direction: column;
  min-width: 0;

  strong {
    color: var(--mc-text-primary, #1f2937);
    font-size: 14px;
    font-weight: 700;
    line-height: 1.3;
    white-space: nowrap;
  }

  small {
    color: var(--mc-text-secondary, #6b7280);
    font-size: 9px;
    letter-spacing: 0.14em;
    white-space: nowrap;
  }
}

.ar-dialog__tools {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: nowrap;
}

.ar-dialog__year {
  width: 148px;
}

.ar-tool {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 34px;
  padding: 0 10px;
  border: 1px solid var(--mc-border, #e3e8ef);
  border-radius: 9px;
  background: var(--mc-bg-card, #fff);
  color: var(--mc-text-primary, #1f2937);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  transition:
    border-color 0.18s ease,
    color 0.18s ease,
    background-color 0.18s ease;

  &:hover:not(:disabled) {
    border-color: var(--mc-primary, #1e3a5f);
    color: var(--mc-primary, #1e3a5f);
  }

  &:focus-visible {
    outline: 2px solid var(--mc-primary, #1e3a5f);
    outline-offset: 2px;
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.55;
  }

  &--film {
    border-color: #162f4d;
    background: #162f4d;
    color: #f8fafc;
    padding: 0 12px;

    &:hover:not(:disabled) {
      border-color: #24476f;
      background: #24476f;
      color: #f8fafc;
    }
  }

  &--close {
    border-radius: 50%;
    padding: 0;
    width: 34px;
  }
}

.ar-outline {
  position: absolute;
  top: 56px;
  right: 16px;
  z-index: 12;
  width: 268px;
  padding: 10px;
  border: 1px solid var(--mc-border, #e3e8ef);
  border-radius: 14px;
  background: var(--mc-bg-card, #fff);
  box-shadow: 0 22px 48px -20px rgba(6, 15, 28, 0.45);
}

.ar-outline__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px;
}

.ar-outline__item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 7px 8px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--mc-text-primary, #1f2937);
  font: inherit;
  font-size: 12px;
  text-align: left;
  cursor: pointer;

  span {
    color: var(--mc-accent, #c9975b);
    font-size: 10px;
    font-variant-numeric: tabular-nums;
  }

  &:hover {
    background: var(--el-fill-color-light, #f3f5f8);
  }

  &:focus-visible {
    outline: 2px solid var(--mc-primary, #1e3a5f);
    outline-offset: -2px;
  }
}

.ar-outline__foot {
  display: flex;
  gap: 6px;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--mc-border, #e3e8ef);
}

.ar-outline__action {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex: 1;
  justify-content: center;
  height: 30px;
  border: 1px solid var(--mc-border, #e3e8ef);
  border-radius: 8px;
  background: transparent;
  color: var(--mc-text-secondary, #6b7280);
  font: inherit;
  font-size: 11px;
  cursor: pointer;

  &:hover:not(:disabled) {
    border-color: var(--mc-primary, #1e3a5f);
    color: var(--mc-primary, #1e3a5f);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.55;
  }
}

.ar-dialog__scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}

.ar-dialog__body {
  display: flex;
  flex-direction: column;
  gap: 14px;
  width: 100%;
  padding: 0 0 56px;
  color: var(--mc-text-primary, #1f2937);
}

.ar-dialog__body > :not(.ar-story) {
  width: min(1160px, calc(100% - 28px));
  margin-inline: auto;
}

.ar-story {
  display: flex;
  flex-direction: column;
  gap: 24px;
  animation: story-enter 0.45s ease both;
}

.ar-anchor {
  padding-inline: clamp(14px, 4vw, 48px);
  scroll-margin-top: 12px;
}

.ar-anchor > * {
  max-width: 1160px;
  margin-inline: auto;
}

#report-cover {
  padding-inline: 0;
}

#report-cover > * {
  max-width: none;
  margin-inline: 0;
}

.ar-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 14px;
  border: 1px solid var(--mc-border, #e3e8ef);
  border-radius: $radius-base;
  background: var(--mc-bg-card, #fff);
  color: var(--mc-text-primary, #1f2937);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    color 0.15s ease;

  &:hover:not(:disabled) {
    border-color: var(--mc-primary, #1e3a5f);
    color: var(--mc-primary, #1e3a5f);
  }

  &:focus-visible {
    outline: 2px solid var(--mc-primary, #1e3a5f);
    outline-offset: 2px;
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
}

.ar-btn--primary {
  border-color: var(--mc-primary, #1e3a5f);
  background: var(--mc-primary, #1e3a5f);
  color: #fff;

  &:hover:not(:disabled) {
    background: var(--mc-primary-light, #2c5580);
    color: #fff;
  }
}

.ar-link {
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-decoration: underline;
  cursor: pointer;
}

.ar-alert {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  border: 1px solid
    color-mix(in srgb, var(--el-color-danger, #f56c6c) 35%, var(--mc-border, #e3e8ef));
  border-radius: $radius-lg;
  background: color-mix(in srgb, var(--el-color-danger, #f56c6c) 7%, transparent);
  color: var(--el-color-danger, #f56c6c);
  font-size: 13px;
}

.ar-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 14px;
  border: 1px solid color-mix(in srgb, var(--mc-primary, #1e3a5f) 28%, var(--mc-border, #e3e8ef));
  border-radius: $radius-lg;
  background: color-mix(in srgb, var(--mc-primary, #1e3a5f) 6%, var(--mc-bg-card, #fff));
  color: var(--mc-primary, #1e3a5f);
  font-size: 12px;
}

.ar-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 340px;
  padding: 44px 24px;
  border: 1px solid var(--mc-border, #e3e8ef);
  border-radius: $radius-xl;
  background: var(--mc-bg-card, #fff);
  text-align: center;
}

.ar-state__title {
  margin: 0;
  font-size: 19px;
  font-weight: 700;
}

.ar-state__desc {
  max-width: 460px;
  margin: 0;
  color: var(--mc-text-secondary, #6b7280);
  font-size: 13px;
  line-height: 1.7;
}

.is-spinning {
  animation: ar-spin 0.9s linear infinite;
}

@keyframes ar-spin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes story-enter {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

.ar-dialog-enter-active,
.ar-dialog-leave-active {
  transition: opacity 0.3s ease;
}

.ar-dialog-enter-active .ar-dialog,
.ar-dialog-leave-active .ar-dialog {
  transition:
    transform 0.5s cubic-bezier(0.22, 0.61, 0.36, 1),
    filter 0.5s ease;
}

.ar-dialog-enter-from,
.ar-dialog-leave-to {
  opacity: 0;
}

.ar-dialog-enter-from .ar-dialog,
.ar-dialog-leave-to .ar-dialog {
  filter: blur(10px);
  transform: scale(0.965) translateY(14px);
}

.ar-outline-enter-active,
.ar-outline-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}

.ar-outline-enter-from,
.ar-outline-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

@media (max-width: 900px) {
  .ar-tool--desktop {
    display: none;
  }

  .ar-tool__label {
    display: none;
  }

  .ar-dialog__year {
    width: 112px;
  }

  .ar-dialog__body {
    padding: 0 0 40px;
  }
}

@media (max-width: 640px) {
  .ar-dialog__bar {
    height: 56px;
    padding: 0 10px;
    gap: 6px;
  }

  .ar-dialog__brand-text {
    display: none;
  }

  .ar-dialog__tools {
    gap: 4px;
  }

  .ar-dialog__year {
    width: 104px;
  }

  .ar-tool {
    height: 32px;
    padding: 0 8px;
  }

  .ar-tool--close {
    width: 32px;
  }

  .ar-outline {
    top: 52px;
    right: 8px;
  }
}
</style>
