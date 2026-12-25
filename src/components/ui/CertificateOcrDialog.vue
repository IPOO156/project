<script setup lang="ts">
import type { CertificateOcrFields, CertificateOcrResult } from '@/shared/api/common'
import { computed, reactive, watch } from 'vue'

/**
 * CertificateOcrDialog - 证书/佐证材料 OCR 识别结果确认弹窗（2.1.7）
 *
 * 只展示后端返回的建议字段，用户勾选确认后才回填表单；
 * 识别失败（recognized=false）仅展示 warnings 与原文，引导手动填写，不阻断上传。
 */
interface Props {
  visible: boolean
  result: CertificateOcrResult | null
}

const props = defineProps<Props>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'apply', fields: CertificateOcrFields): void
}>()

const FIELD_LABELS: { key: keyof CertificateOcrFields; label: string }[] = [
  { key: 'certificateName', label: '证书名称' },
  { key: 'competitionName', label: '竞赛/活动名称' },
  { key: 'workName', label: '作品名称' },
  { key: 'issuingUnit', label: '颁发单位' },
  { key: 'certificateNo', label: '证书编号' },
  { key: 'obtainedTime', label: '获得日期' },
  { key: 'awardLevel', label: '获奖等级' },
  { key: 'participantRole', label: '本人角色' },
  { key: 'winnerName', label: '获奖人' },
]

const SOURCE_LABELS: Record<string, string> = {
  image: '图片识别',
  pdf_text: 'PDF 文本层',
  pdf_render: '扫描件 PDF 识别',
}

/** 勾选状态：key 为字段名 */
const selected = reactive<Record<string, boolean>>({})

const recognized = computed(() => Boolean(props.result?.recognized))

const sourceLabel = computed(() => {
  const source = props.result?.source
  return source ? (SOURCE_LABELS[source] ?? '') : ''
})

/** 有值才展示：后端未识别到的字段不返回 */
const rows = computed(() => {
  const fields = props.result?.fields ?? {}
  const result: { key: keyof CertificateOcrFields; label: string; value: string; code: string }[] =
    []
  for (const { key, label } of FIELD_LABELS) {
    const value = String(fields[key] ?? '').trim()
    if (!value) continue
    const code =
      key === 'awardLevel'
        ? fields.awardLevelCode
        : key === 'participantRole'
          ? fields.participantRoleCode
          : ''
    result.push({ key, label, value, code: code ? `字典编码 ${code}` : '' })
  }
  return result
})

const warningsText = computed(() => {
  const warnings = props.result?.warnings ?? []
  return warnings.length ? warnings.join('；') : 'AI 识别服务暂不可用，请手动填写。'
})

const selectedCount = computed(() => rows.value.filter((row) => selected[row.key]).length)

watch(
  () => [props.visible, props.result] as const,
  () => {
    if (!props.visible) return
    Object.keys(selected).forEach((key) => delete selected[key])
    rows.value.forEach((row) => {
      selected[row.key] = true
    })
  },
  { immediate: true },
)

function handleVisible(value: boolean) {
  emit('update:visible', value)
}

function handleApply() {
  const source = props.result?.fields ?? {}
  const picked: CertificateOcrFields = {}
  for (const row of rows.value) {
    if (!selected[row.key]) continue
    picked[row.key] = source[row.key]
  }
  // 字典编码跟随对应原文一起回填，供下拉直接取值
  if (selected.awardLevel && source.awardLevelCode) picked.awardLevelCode = source.awardLevelCode
  if (selected.participantRole && source.participantRoleCode) {
    picked.participantRoleCode = source.participantRoleCode
  }
  emit('apply', picked)
  emit('update:visible', false)
}
</script>

<template>
  <el-dialog
    :model-value="visible"
    title="证书识别结果"
    width="560px"
    append-to-body
    :close-on-click-modal="false"
    @update:model-value="handleVisible"
  >
    <div class="ocr-dialog">
      <div class="ocr-dialog__meta">
        <span class="ocr-dialog__file">{{ result?.fileName || '当前附件' }}</span>
        <span v-if="sourceLabel" class="ocr-dialog__tag">{{ sourceLabel }}</span>
        <span v-if="result?.modelName" class="ocr-dialog__tag">{{ result.modelName }}</span>
        <span v-if="result?.generationTimeMs" class="ocr-dialog__tag">
          耗时 {{ (result.generationTimeMs / 1000).toFixed(1) }}s
        </span>
      </div>

      <el-alert
        v-if="!recognized"
        type="warning"
        :closable="false"
        show-icon
        title="未识别到有效证书信息"
        :description="warningsText"
        class="ocr-dialog__alert"
      />

      <template v-else>
        <p class="ocr-dialog__tip">
          识别结果仅为建议值，勾选后确认回填到表单，请核对无误后再提交。
        </p>
        <ul v-if="rows.length" class="ocr-dialog__list">
          <li v-for="row in rows" :key="row.key" class="ocr-dialog__row">
            <el-checkbox v-model="selected[row.key]" />
            <span class="ocr-dialog__label">{{ row.label }}</span>
            <span class="ocr-dialog__value" :title="row.value">{{ row.value }}</span>
            <span v-if="row.code" class="ocr-dialog__code">{{ row.code }}</span>
          </li>
        </ul>
        <p v-else class="ocr-dialog__empty">未提取到可回填的字段，请手动填写。</p>
      </template>

      <details v-if="result?.rawText" class="ocr-dialog__raw">
        <summary>查看证书原文</summary>
        <pre>{{ result.rawText }}</pre>
      </details>
    </div>

    <template #footer>
      <el-button @click="handleVisible(false)">
        {{ recognized && rows.length ? '取消' : '关闭' }}
      </el-button>
      <el-button
        v-if="recognized && rows.length"
        type="primary"
        :disabled="selectedCount === 0"
        @click="handleApply"
      >
        确认回填
      </el-button>
    </template>
  </el-dialog>
</template>

<style scoped lang="scss">
.ocr-dialog {
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-size: 13px;
  color: var(--el-text-color-primary);

  &__meta {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  &__file {
    font-weight: 500;
    color: var(--el-text-color-primary);
  }

  &__tag {
    padding: 1px 6px;
    border: 1px solid var(--el-border-color);
    border-radius: 4px;
    font-size: 11px;
    line-height: 1.6;
  }

  &__alert {
    margin: 0;
  }

  &__tip {
    margin: 0;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &__row {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 8px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 4px;
    background: var(--el-fill-color-blank);
  }

  &__label {
    flex-shrink: 0;
    width: 92px;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  &__value {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__code {
    flex-shrink: 0;
    font-size: 11px;
    color: var(--el-text-color-placeholder);
  }

  &__empty {
    margin: 0;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  &__raw {
    font-size: 12px;
    color: var(--el-text-color-secondary);

    summary {
      cursor: pointer;
      user-select: none;
    }

    pre {
      max-height: 160px;
      margin: 6px 0 0;
      padding: 8px;
      overflow: auto;
      border-radius: 4px;
      background: var(--el-fill-color-light);
      color: var(--el-text-color-regular);
      font-size: 12px;
      line-height: 1.6;
      white-space: pre-wrap;
      word-break: break-all;
    }
  }
}
</style>
