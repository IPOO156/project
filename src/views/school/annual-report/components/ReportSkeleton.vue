<script setup lang="ts">
withDefaults(defineProps<{ cells?: number; label?: string }>(), {
  cells: 4,
  label: '正在加载年度报告',
})
</script>

<template>
  <div class="report-skeleton" aria-busy="true" :aria-label="label">
    <div class="report-skeleton__hero" />
    <div class="report-skeleton__row">
      <div v-for="index in cells" :key="index" class="report-skeleton__cell" />
    </div>
    <div class="report-skeleton__block" />
  </div>
</template>

<style scoped lang="scss">
.report-skeleton {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.report-skeleton__hero,
.report-skeleton__cell,
.report-skeleton__block {
  border-radius: $radius-xl;
  background: var(--el-fill-color-light);
  animation: report-skeleton-pulse 1.4s ease-in-out infinite;
}

.report-skeleton__hero {
  height: 190px;
}

.report-skeleton__row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.report-skeleton__cell {
  height: 92px;
  border-radius: $radius-lg;
}

.report-skeleton__block {
  height: 260px;
}

@keyframes report-skeleton-pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.55;
  }
}

@media (max-width: 640px) {
  .report-skeleton__row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
