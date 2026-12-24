<script setup lang="ts">
import type { AnnualReportSummary } from '@/shared/api/annual-report'
import { CalendarRange, Loader2, Sparkles } from 'lucide-vue-next'
import { computed } from 'vue'
import { formatDateTime } from '@/shared/utils/time'

const props = defineProps<{
  year: number
  hasGeneratedYears: boolean
  summary: AnnualReportSummary | null
  error: string
  generating: boolean
}>()

const emit = defineEmits<{ (e: 'generate'): void }>()

const title = computed(() =>
  props.hasGeneratedYears ? `${props.year} 年度报告尚未生成` : '还没有生成年度成长报告',
)

const lastGenerated = computed(() =>
  props.summary ? formatDateTime(props.summary.generatedAt) : '',
)
</script>

<template>
  <section class="report-empty">
    <span class="report-empty__icon" aria-hidden="true">
      <CalendarRange :size="26" />
    </span>
    <h2 class="report-empty__title">{{ title }}</h2>
    <p class="report-empty__desc">
      系统将汇总你 {{ year }} 年已通过审核的档案、奖项与成绩，生成专属的年度成长总结报告。
    </p>
    <p v-if="lastGenerated" class="report-empty__hint">上次生成于 {{ lastGenerated }}</p>
    <p v-if="error" class="report-empty__error" role="alert">{{ error }}</p>
    <button
      type="button"
      class="report-empty__btn"
      :disabled="generating"
      @click="emit('generate')"
    >
      <Loader2 v-if="generating" :size="16" class="is-spinning" aria-hidden="true" />
      <Sparkles v-else :size="16" aria-hidden="true" />
      {{ generating ? '正在生成…' : `生成 ${year} 年度报告` }}
    </button>
  </section>
</template>

<style scoped lang="scss">
.report-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 340px;
  padding: 44px 24px;
  border: 1px solid var(--mc-border);
  border-radius: $radius-xl;
  background: var(--mc-bg-card);
  text-align: center;
}

.report-empty__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 54px;
  height: 54px;
  margin-bottom: 4px;
  border: 1px solid color-mix(in srgb, var(--mc-accent) 45%, var(--mc-border));
  border-radius: 50%;
  background: color-mix(in srgb, var(--mc-accent) 12%, transparent);
  color: var(--mc-accent);
}

.report-empty__title {
  margin: 0;
  color: var(--mc-text-primary);
  font-size: 19px;
  font-weight: 700;
}

.report-empty__desc {
  max-width: 460px;
  margin: 0;
  color: var(--mc-text-secondary);
  font-size: 13px;
  line-height: 1.7;
}

.report-empty__hint {
  margin: 0;
  color: var(--mc-text-secondary);
  font-size: 12px;
}

.report-empty__error {
  margin: 0;
  color: var(--el-color-danger);
  font-size: 12px;
}

.report-empty__btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 38px;
  margin-top: 8px;
  padding: 0 20px;
  border: 1px solid var(--mc-primary);
  border-radius: $radius-base;
  background: var(--mc-primary);
  color: #fff;
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.15s ease;

  &:hover:not(:disabled) {
    background: var(--mc-primary-light);
  }

  &:focus-visible {
    outline: 2px solid var(--mc-primary);
    outline-offset: 2px;
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
}

.is-spinning {
  animation: report-empty-spin 0.9s linear infinite;
}

@keyframes report-empty-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
