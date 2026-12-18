<script setup lang="ts">
/**
 * CompetitionLibraryImport - 输入联想词库导入（系统设置 → 联想词库页签）
 *
 * 对接 POST /admin/suggestions/import：统一导入竞赛库与证书目录。
 * 竞赛库写入 competition；证书目录同时写入 certificate + issuing_unit。
 * 不传 type 时由后端按表头自动识别，两种表头同时存在时必须显式指定。
 */
import type { UploadFile, UploadInstance } from 'element-plus'
import type { SuggestionImportResult, SuggestionImportType } from '@/shared/types/teacher'
import { ElMessage } from 'element-plus'
import { FileUp, Upload } from 'lucide-vue-next'
import { ref } from 'vue'
import { importSuggestionLibrary } from '@/shared/api/teacher-api'

const MAX_SIZE_MB = 12
const file = ref<File | null>(null)
const importType = ref<'' | SuggestionImportType>('')
const uploading = ref(false)
const result = ref<SuggestionImportResult | null>(null)
const uploadRef = ref<UploadInstance>()

function handleFileChange(uploadFileItem: UploadFile) {
  const raw = uploadFileItem.raw
  if (!raw) {
    file.value = null
    return
  }
  if (!/\.(?:xlsx|csv)$/i.test(raw.name)) {
    ElMessage.warning('仅支持 .xlsx / .csv 格式的词库文件')
    uploadRef.value?.clearFiles()
    file.value = null
    return
  }
  if (raw.size > MAX_SIZE_MB * 1024 * 1024) {
    ElMessage.warning(`文件不能超过 ${MAX_SIZE_MB}MB`)
    uploadRef.value?.clearFiles()
    file.value = null
    return
  }
  file.value = raw
}

function handleFileRemove() {
  file.value = null
}

async function handleImport() {
  if (!file.value) {
    ElMessage.warning('请先选择要导入的词库文件')
    return
  }
  uploading.value = true
  result.value = null
  try {
    result.value = await importSuggestionLibrary(file.value, importType.value || undefined)
    const unitText =
      result.value.type === 'certificate'
        ? `；发证单位识别 ${result.value.issuingUnitCount ?? 0} 条，新增 ${result.value.issuingUnitInsertCount ?? 0} 条，更新 ${result.value.issuingUnitUpdateCount ?? 0} 条`
        : ''
    ElMessage.success(
      `导入完成：证书/竞赛名称识别 ${result.value.totalCount} 条，新增 ${result.value.insertCount} 条，更新 ${result.value.updateCount} 条${unitText}`,
    )
    uploadRef.value?.clearFiles()
    file.value = null
  } catch {
    /* 拦截器已提示 */
  } finally {
    uploading.value = false
  }
}
</script>

<template>
  <div class="mc-page competition-library">
    <div class="mc-page-head">
      <div class="mc-page-head__left">
        <h2 class="mc-page-head__title">输入联想词库</h2>
        <p class="mc-page-head__desc">
          支持竞赛库与证书目录：竞赛库读取「竞赛名称」；证书目录读取「证书名称」及「发证机构 /
          发证单位」。 重复名称会更新而非重复新增，未出现在本次文件中的旧词条不会被删除。
        </p>
      </div>
    </div>

    <div class="mc-card">
      <div class="mc-card__body">
        <el-form label-width="96px" class="competition-library__type">
          <el-form-item label="词库类型">
            <el-radio-group v-model="importType">
              <el-radio-button value="">自动识别</el-radio-button>
              <el-radio-button value="competition">竞赛库</el-radio-button>
              <el-radio-button value="certificate">证书目录</el-radio-button>
            </el-radio-group>
          </el-form-item>
        </el-form>

        <el-upload
          ref="uploadRef"
          class="u-w-full"
          drag
          :auto-upload="false"
          :limit="1"
          :on-change="handleFileChange"
          :on-remove="handleFileRemove"
          accept=".xlsx,.csv"
        >
          <div class="competition-library__upload">
            <Upload :size="32" class="competition-library__upload-icon" />
            <p class="competition-library__upload-title">拖拽词库文件到此处，或点击选择</p>
            <p class="competition-library__upload-desc">
              仅支持 .xlsx / .csv，单文件不超过 12MB；自动识别失败时请显式选择词库类型
            </p>
          </div>
        </el-upload>

        <div class="competition-library__actions">
          <el-button
            type="primary"
            :icon="FileUp"
            :loading="uploading"
            :disabled="!file || uploading"
            @click="handleImport"
          >
            开始导入
          </el-button>
        </div>

        <el-descriptions v-if="result" :column="3" border class="competition-library__result">
          <el-descriptions-item
            :label="result.type === 'certificate' ? '证书名称' : '竞赛名称识别'"
          >
            {{ result.totalCount }}
          </el-descriptions-item>
          <el-descriptions-item label="名称新增">{{ result.insertCount }}</el-descriptions-item>
          <el-descriptions-item label="名称更新">{{ result.updateCount }}</el-descriptions-item>
          <template v-if="result.type === 'certificate'">
            <el-descriptions-item label="发证单位识别">
              {{ result.issuingUnitCount ?? 0 }}
            </el-descriptions-item>
            <el-descriptions-item label="发证单位新增">
              {{ result.issuingUnitInsertCount ?? 0 }}
            </el-descriptions-item>
            <el-descriptions-item label="发证单位更新">
              {{ result.issuingUnitUpdateCount ?? 0 }}
            </el-descriptions-item>
          </template>
        </el-descriptions>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.competition-library {
  &__type {
    max-width: 520px;
  }

  &__upload {
    padding: $spacing-lg;
    text-align: center;

    &-icon {
      color: var(--el-color-primary);
      margin-bottom: 8px;
    }

    &-title {
      font-size: 14px;
      color: var(--el-text-color-primary);
      margin-bottom: 4px;
    }

    &-desc {
      font-size: 12px;
      color: var(--el-text-color-secondary);
    }
  }

  &__actions {
    margin-top: $spacing-md;
  }

  &__result {
    margin-top: $spacing-md;
  }
}
</style>
