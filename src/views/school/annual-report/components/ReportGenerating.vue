<script setup lang="ts">
import { Loader2 } from 'lucide-vue-next'

defineProps<{ year: number }>()
</script>

<template>
  <section class="report-generating" aria-live="polite">
    <span class="report-generating__icon" aria-hidden="true">
      <Loader2 :size="22" class="is-spinning" />
    </span>
    <h2 class="report-generating__title">正在生成 {{ year }} 年度成长报告</h2>
    <p class="report-generating__desc">
      正在汇总你已通过审核的档案、奖项与成绩，并撰写年度叙事，请稍候片刻…
    </p>
  </section>
</template>

<style scoped lang="scss">
.report-generating {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 320px;
  padding: 40px 24px;
  border: 1px dashed var(--mc-border);
  border-radius: $radius-xl;
  background: var(--mc-bg-card);
  text-align: center;
}

.report-generating__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--mc-primary) 10%, transparent);
  color: var(--mc-primary);
}

.report-generating__title {
  margin: 4px 0 0;
  color: var(--mc-text-primary);
  font-size: 18px;
  font-weight: 700;
}

.report-generating__desc {
  max-width: 460px;
  margin: 0;
  color: var(--mc-text-secondary);
  font-size: 13px;
  line-height: 1.7;
}

.is-spinning {
  animation: report-generating-spin 0.9s linear infinite;
}

@keyframes report-generating-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
