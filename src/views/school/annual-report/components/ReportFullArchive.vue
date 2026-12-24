<script setup lang="ts">
import type { AnnualReportDetail } from '@/shared/api/annual-report'
import { ChevronDown, FileText } from 'lucide-vue-next'
import { computed, ref } from 'vue'
import { formatDateTime } from '@/shared/utils/time'
import LearningPanel from './LearningPanel.vue'
import MarkdownReport from './MarkdownReport.vue'
import ReportCharts from './ReportCharts.vue'
import ReportTimeline from './ReportTimeline.vue'

const props = defineProps<{ report: AnnualReportDetail }>()

const open = ref(false)

const quality = computed(() => props.report.dataQuality ?? null)
const qualityNotes = computed(() => quality.value?.notes?.filter(Boolean) ?? [])
const showQuality = computed(() => {
  const q = quality.value
  if (!q) return false
  return qualityNotes.value.length > 0 || q.scanned > 0 || q.filtered > 0
})
</script>

<template>
  <section class="full" aria-label="完整报告">
    <button type="button" class="full__toggle" :aria-expanded="open" @click="open = !open">
      <span class="full__icon" aria-hidden="true">
        <FileText :size="18" />
      </span>
      <span class="full__text">
        <span class="full__eyebrow">FULL REPORT</span>
        <span class="full__title">完整报告</span>
        <span class="full__desc">正文、课程明细、年度足迹、图表与数据说明</span>
      </span>
      <span class="full__action">
        {{ open ? '收起' : '展开' }}
        <ChevronDown :size="16" :class="{ 'is-open': open }" aria-hidden="true" />
      </span>
    </button>

    <div class="full__collapse" :class="{ 'is-open': open }">
      <div class="full__collapse-inner" :aria-hidden="!open" :inert="!open || undefined">
        <div class="full__body">
          <ReportCharts
            :monthly="report.monthlyDistribution"
            :categories="report.categoryDistribution"
          />

          <section class="full__paper" aria-label="报告正文">
            <div class="full__paper-head">
              <h2 class="full__paper-title">报告正文</h2>
              <span class="full__paper-meta">
                {{ report.aiGenerated ? 'AI 撰写' : '规则整理' }}
                <template v-if="report.aiModel"> · {{ report.aiModel }}</template>
                · {{ formatDateTime(report.generatedAt) }}
              </span>
            </div>
            <MarkdownReport v-if="report.markdown" :markdown="report.markdown" />
            <p v-else class="full__empty">该年度报告暂无正文内容。</p>
          </section>

          <LearningPanel :learning="report.learning" />

          <ReportTimeline :items="report.timeline" />

          <footer v-if="showQuality" class="full__quality">
            <h2 class="full__quality-title">数据说明</h2>
            <p v-if="quality" class="full__quality-summary">
              本次共扫描 {{ quality.scanned }} 条记录，清洗后保留
              {{ quality.valid }} 条有效记录<span v-if="quality.filtered > 0"
                >，过滤 {{ quality.filtered }} 条</span
              >；仅统计已通过审核的档案、奖项与有效成绩。
            </p>
            <ul v-if="qualityNotes.length" class="full__quality-notes">
              <li v-for="note in qualityNotes" :key="note">{{ note }}</li>
            </ul>
            <p class="full__quality-meta">
              数据版本 {{ report.dataVersion || '--' }} · 生成于
              {{ formatDateTime(report.generatedAt) }}
            </p>
          </footer>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped lang="scss">
.full {
  display: flex;
  flex-direction: column;
}

.full__collapse {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 0.5s cubic-bezier(0.22, 0.61, 0.36, 1);
}

.full__collapse.is-open {
  grid-template-rows: 1fr;
}

.full__collapse-inner {
  min-height: 0;
  overflow: hidden;
  visibility: hidden;
  transition: visibility 0s linear 0.5s;
}

.full__collapse.is-open .full__collapse-inner {
  visibility: visible;
  transition-delay: 0s;
}

.full__body {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-top: 14px;
}

.full__toggle {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  padding: 18px 22px;
  border: 1px solid var(--mc-border);
  border-radius: $radius-xl;
  background: var(--mc-bg-card);
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.18s ease,
    background-color 0.18s ease;

  &:hover {
    border-color: color-mix(in srgb, var(--mc-primary) 40%, var(--mc-border));
  }

  &:focus-visible {
    outline: 2px solid var(--mc-primary);
    outline-offset: 2px;
  }
}

.full__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 38px;
  height: 38px;
  border-radius: $radius-lg;
  background: color-mix(in srgb, var(--mc-primary) 9%, transparent);
  color: var(--mc-primary);
}

.full__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.full__eyebrow {
  color: var(--mc-accent);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.18em;
}

.full__title {
  color: var(--mc-text-primary);
  font-size: 15px;
  font-weight: 700;
}

.full__desc {
  color: var(--mc-text-secondary);
  font-size: 12px;
  line-height: 1.5;
}

.full__action {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: none;
  color: var(--mc-primary);
  font-size: 12px;
  font-weight: 500;

  svg {
    transition: transform 0.22s ease;
  }

  svg.is-open {
    transform: rotate(180deg);
  }
}

.full__paper {
  padding: 26px 30px 30px;
  border: 1px solid var(--mc-border);
  border-radius: $radius-xl;
  background: var(--mc-bg-card);
}

.full__paper-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 18px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--mc-border);
}

.full__paper-title {
  margin: 0;
  color: var(--mc-text-primary);
  font-size: 17px;
  font-weight: 700;
}

.full__paper-meta {
  color: var(--mc-text-secondary);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.full__empty {
  margin: 0;
  color: var(--mc-text-secondary);
  font-size: 13px;
}

.full__quality {
  padding: 18px 22px;
  border: 1px solid var(--mc-border);
  border-radius: $radius-xl;
  background: var(--el-fill-color-light);
}

.full__quality-title {
  margin: 0 0 8px;
  color: var(--mc-text-secondary);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.04em;
}

.full__quality-summary {
  margin: 0;
  color: var(--mc-text-secondary);
  font-size: 12px;
  line-height: 1.7;
}

.full__quality-notes {
  margin: 6px 0 0;
  padding-left: 18px;
  color: var(--mc-text-secondary);
  font-size: 12px;
  line-height: 1.7;
}

.full__quality-meta {
  margin: 10px 0 0;
  color: var(--mc-text-secondary);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  opacity: 0.85;
}

@media (max-width: 640px) {
  .full__toggle {
    padding: 14px 16px;
    gap: 10px;
  }

  .full__desc {
    display: none;
  }

  .full__paper {
    padding: 18px 16px 20px;
  }
}
</style>
