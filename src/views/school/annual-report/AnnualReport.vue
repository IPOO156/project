<script setup lang="ts">
/**
 * 兼容入口：年度总结已改为消息中心弹窗（AnnualReportDialog）。
 * 保留同名组件别名，避免历史引用报错；新代码请直接使用 AnnualReportDialog。
 */
import AnnualReportDialog from './AnnualReportDialog.vue'

defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()
</script>

<template>
  <AnnualReportDialog
    :model-value="modelValue"
    @update:model-value="emit('update:modelValue', $event)"
  />
</template>
