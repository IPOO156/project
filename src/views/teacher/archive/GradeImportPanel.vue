<script setup lang="ts">
/**
 * GradeImportPanel - 成绩导入（档案导出页内嵌面板，仅超管可见）
 *
 * 对接后端成绩导入模块（/admin/grades + /admin/grade-import-configs）：
 * - 上传成绩文件（先 /common/upload 拿 fileId，再 POST /admin/grades/import 建异步任务）
 * - 导入历史列表 / 详情（失败明细）/ 下载导入模板
 * - 导入配置查看与编辑（列定义/扩展名/大小/批次/覆盖策略）
 */
import type { UploadFile } from 'element-plus'
import type {
  GradeImportConfigColumn,
  GradeImportConfigItem,
  GradeImportConfigPayload,
  GradeImportDetail,
  GradeImportListItem,
  SemesterItem,
} from '@/shared/types/teacher'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Download, FileUp, RefreshCw, Settings2, Trash2 } from 'lucide-vue-next'

import {
  onActivated,
  onBeforeUnmount,
  onDeactivated,
  onMounted,
  onUnmounted,
  reactive,
  ref,
} from 'vue'
import {
  createGradeImportConfig,
  deleteGradeImportConfig,
  downloadGradeImportTemplate,
  getGradeImportConfig,
  getGradeImportDetail,
  getSemesters,
  listGradeImports,
  submitGradeImport,
  updateGradeImportConfig,
  uploadFile,
} from '@/shared/api/teacher-api'
import GradeImportDetailDrawer from './GradeImportDetailDrawer.vue'
import GradeImportHistoryTable from './GradeImportHistoryTable.vue'
import { createLatestRequestGate, createPollingTimers } from './gradeImportPolling'
import GradeImportUploadDialog from './GradeImportUploadDialog.vue'

/* ── 响应式数据 ── */

const semesters = ref<SemesterItem[]>([])
const historyList = ref<GradeImportListItem[]>([])
const historyTotal = ref(0)
const historyLoading = ref(false)
const page = ref(1)
const perPage = ref(20)
const filters = reactive({
  semesterId: undefined as number | undefined,
  importStatus: undefined as number | undefined,
})

const importDialogVisible = ref(false)
const importing = ref(false)
const importFile = ref<File | null>(null)
const importSemesterId = ref<number | null>(null)
const importOverwrite = ref(false)

const detailDrawerVisible = ref(false)
const detailLoading = ref(false)
const detail = ref<GradeImportDetail | null>(null)
const detailFileName = ref('')

const configDialogVisible = ref(false)
const configSaving = ref(false)
const deletingConfig = ref(false)
const configExists = ref(false)
const configId = ref<number | null>(null)
const configForm = reactive({
  allowedExtensions: [] as string[],
  maxFileSizeMb: 10,
  templateColumns: [] as GradeImportConfigColumn[],
  hasHeaderRow: 1,
  batchSize: 500,
  allowOverwrite: 0,
  status: 1,
})

/* ── 生命周期 ── */

onMounted(() => {
  void loadSemesters()
  void loadHistory()
  void loadConfig()
})

onActivated(resumePolling)
onDeactivated(deactivatePolling)
onBeforeUnmount(stopAllPolling)
onUnmounted(stopAllPolling)

/* ── 方法函数 ── */

async function loadSemesters() {
  try {
    semesters.value = await getSemesters()
  } catch {
    semesters.value = []
  }
}

async function loadHistory() {
  const requestId = historyRequestGate.begin()
  historyLoading.value = true
  try {
    const res = await listGradeImports({
      page: page.value,
      per_page: perPage.value,
      semesterId: filters.semesterId,
      importStatus: filters.importStatus,
    })
    if (!historyRequestGate.canCommit(requestId, true)) return
    historyList.value = res.list
    historyTotal.value = res.total
    if (res.list.some((r) => r.importStatus === 0)) startPolling()
    else stopPolling()
  } catch {
    if (!historyRequestGate.canCommit(requestId, true)) return
    historyList.value = []
    historyTotal.value = 0
  } finally {
    if (historyRequestGate.canCommit(requestId, true)) historyLoading.value = false
  }
}

function handlePageChange(p: number) {
  page.value = p
  void loadHistory()
}

function handleSearch() {
  page.value = 1
  void loadHistory()
}

function handleReset() {
  filters.semesterId = undefined
  filters.importStatus = undefined
  page.value = 1
  void loadHistory()
}

async function handleTemplateDownload() {
  try {
    await downloadGradeImportTemplate()
  } catch {
    ElMessage.error('模板下载失败')
  }
}

function handleFileChange(file: UploadFile) {
  importFile.value = file.raw ?? null
}

function handleFileRemove() {
  importFile.value = null
}

async function handleSubmitImport() {
  if (!importSemesterId.value) {
    ElMessage.warning('请先选择学期')
    return
  }
  if (!importFile.value) {
    ElMessage.warning('请先选择要导入的成绩文件')
    return
  }
  importing.value = true
  try {
    const fileResult = await uploadFile(importFile.value, 'grade', 'grade')
    const res = await submitGradeImport({
      semesterId: importSemesterId.value,
      fileId: fileResult.fileId,
      overwrite: importOverwrite.value,
    })
    ElMessage.success(
      `导入任务已创建（任务 ID: ${res.importId}），预计 ${res.estimatedSeconds ?? 60} 秒完成`,
    )
    importDialogVisible.value = false
    importFile.value = null
    void loadHistory()
  } catch {
    /* 拦截器已提示 */
  } finally {
    importing.value = false
  }
}

let activeDetailId: number | null = null

async function openDetail(row: GradeImportListItem) {
  detailDrawerVisible.value = true
  activeDetailId = row.id
  detailFileName.value = row.fileName ?? ''
  stopDetailPolling()
  await loadDetail(row.id)
}

async function loadDetail(importId: number) {
  const requestId = detailRequestGate.begin()
  detailLoading.value = true
  try {
    const data = await getGradeImportDetail(importId)
    if (!detailRequestGate.canCommit(requestId, detailDrawerVisible.value)) return
    detail.value = data
    if (data.importStatus === 0) startDetailPolling(importId)
    else stopDetailPolling()
  } catch {
    if (!detailRequestGate.canCommit(requestId, detailDrawerVisible.value)) return
    detail.value = null
    stopDetailPolling()
  } finally {
    if (detailRequestGate.canCommit(requestId, true)) detailLoading.value = false
  }
}

function handleDrawerClosed() {
  activeDetailId = null
  detailRequestGate.invalidate()
  stopDetailPolling()
}

async function loadConfig() {
  try {
    const cfg = await getGradeImportConfig()
    configExists.value = true
    configId.value = cfg.id
    syncConfigForm(cfg)
  } catch {
    configExists.value = false
    configId.value = null
  }
}

function syncConfigForm(cfg: GradeImportConfigItem) {
  configForm.allowedExtensions = [...(cfg.allowedExtensions ?? [])]
  configForm.maxFileSizeMb = cfg.maxFileSize ? Math.round(cfg.maxFileSize / 1024 / 1024) : 10
  configForm.templateColumns = (cfg.templateColumns ?? []).map((c) => ({ ...c }))
  configForm.hasHeaderRow = cfg.hasHeaderRow ?? 1
  configForm.batchSize = cfg.batchSize ?? 500
  configForm.allowOverwrite = cfg.allowOverwrite ?? 0
  configForm.status = cfg.status ?? 1
}

function resetConfigForm() {
  configId.value = null
  configForm.allowedExtensions = ['xlsx', 'csv']
  configForm.maxFileSizeMb = 10
  configForm.templateColumns = [
    { field: 'studentNo', label: '学号', required: true },
    { field: 'courseName', label: '课程名称', required: true },
    { field: 'score', label: '成绩', required: true },
    { field: 'semesterName', label: '学期', required: false },
  ]
  configForm.hasHeaderRow = 1
  configForm.batchSize = 500
  configForm.allowOverwrite = 0
  configForm.status = 1
}

function openConfig() {
  if (!configExists.value) resetConfigForm()
  configDialogVisible.value = true
}

function addConfigColumn() {
  configForm.templateColumns.push({ field: '', label: '', required: false })
}

function removeConfigColumn(index: number) {
  configForm.templateColumns.splice(index, 1)
}

async function handleSaveConfig() {
  if (!configForm.allowedExtensions.length) {
    ElMessage.warning('请至少配置一个允许的扩展名')
    return
  }
  if (!configForm.templateColumns.length) {
    ElMessage.warning('请至少配置一列模板字段')
    return
  }
  configSaving.value = true
  const payload: GradeImportConfigPayload = {
    allowedExtensions: configForm.allowedExtensions,
    maxFileSize: configForm.maxFileSizeMb * 1024 * 1024,
    templateColumns: configForm.templateColumns,
    hasHeaderRow: configForm.hasHeaderRow,
    batchSize: configForm.batchSize,
    allowOverwrite: configForm.allowOverwrite,
    status: configForm.status,
  }
  try {
    if (configExists.value && configId.value != null) {
      await updateGradeImportConfig(configId.value, payload)
    } else {
      await createGradeImportConfig(payload)
    }
    ElMessage.success('导入配置已保存')
    configDialogVisible.value = false
    void loadConfig()
  } catch {
    /* 拦截器已提示 */
  } finally {
    configSaving.value = false
  }
}

async function handleDeleteConfig() {
  if (configId.value == null) return
  try {
    await ElMessageBox.confirm('确定删除导入配置吗？', '提示', { type: 'warning' })
  } catch {
    return
  }
  deletingConfig.value = true
  try {
    await deleteGradeImportConfig(configId.value)
    ElMessage.success('导入配置已删除')
    configDialogVisible.value = false
    configExists.value = false
    resetConfigForm()
  } catch {
    /* 拦截器已提示 */
  } finally {
    deletingConfig.value = false
  }
}

/* ── 导入任务轮询（历史列表/详情）── */

const historyRequestGate = createLatestRequestGate()
const detailRequestGate = createLatestRequestGate()
const pollingTimers = createPollingTimers()
const POLL_INTERVAL = 3000
let panelActive = true
let wasDeactivated = false
let historyReloadOnActivation = false
let detailReloadOnActivation = false
let detailPollInFlight: number | null = null

function hasProcessingHistory(): boolean {
  return historyList.value.some((item) => item.importStatus === 0)
}

function startPolling() {
  if (!panelActive) return
  pollingTimers.start('history', () => void loadHistory(), POLL_INTERVAL)
}

function stopPolling() {
  pollingTimers.stop('history')
}

function startDetailPolling(importId: number) {
  if (!panelActive || !detailDrawerVisible.value || activeDetailId !== importId) return
  pollingTimers.start('detail', () => void pollDetail(importId), POLL_INTERVAL)
}

async function pollDetail(importId: number) {
  if (detailPollInFlight !== null) return
  const requestId = detailRequestGate.begin()
  detailPollInFlight = requestId
  try {
    const data = await getGradeImportDetail(importId)
    if (!detailRequestGate.canCommit(requestId, detailDrawerVisible.value)) return
    detail.value = data
    if (data.importStatus !== 0) stopDetailPolling()
  } catch {
    if (detailRequestGate.canCommit(requestId, detailDrawerVisible.value)) stopDetailPolling()
  } finally {
    if (detailPollInFlight === requestId) detailPollInFlight = null
  }
}

function stopDetailPolling() {
  detailPollInFlight = null
  pollingTimers.stop('detail')
}

function deactivatePolling() {
  wasDeactivated = true
  panelActive = false
  // 在途响应已被作废；激活后重拉一次，避免停用期间永远停在 loading 或旧数据。
  historyReloadOnActivation = historyLoading.value
  detailReloadOnActivation = detailLoading.value || pollingTimers.has('detail')
  historyRequestGate.setActive(false)
  historyRequestGate.invalidate()
  detailRequestGate.setActive(false)
  detailRequestGate.invalidate()
  stopPolling()
  stopDetailPolling()
  historyLoading.value = false
  detailLoading.value = false
}

function resumePolling() {
  // keep-alive 首次挂载也会触发 activated，此时 onMounted 已发起首请求，不能重复拉取。
  if (!wasDeactivated) return
  wasDeactivated = false
  panelActive = true
  historyRequestGate.setActive(true)
  detailRequestGate.setActive(true)

  if (historyReloadOnActivation) void loadHistory()
  else if (hasProcessingHistory()) startPolling()
  historyReloadOnActivation = false

  if (activeDetailId != null && detailDrawerVisible.value) {
    if (detailReloadOnActivation) void loadDetail(activeDetailId)
    else if (detail.value?.importStatus === 0) startDetailPolling(activeDetailId)
  }
  detailReloadOnActivation = false
}

function stopAllPolling() {
  panelActive = false
  historyRequestGate.setActive(false)
  historyRequestGate.invalidate()
  detailRequestGate.setActive(false)
  detailRequestGate.invalidate()
  stopPolling()
  stopDetailPolling()
}
</script>

<template>
  <div class="mc-card">
    <div class="mc-card__head">
      <span class="mc-card__title">成绩导入</span>
      <div class="grade-import__actions">
        <el-button :icon="Download" plain @click="handleTemplateDownload">下载导入模板</el-button>
        <el-button :icon="Settings2" plain @click="openConfig">导入配置</el-button>
        <el-button :icon="RefreshCw" :loading="historyLoading" @click="loadHistory">刷新</el-button>
        <el-button type="primary" :icon="FileUp" @click="importDialogVisible = true"
          >导入成绩</el-button
        >
      </div>
    </div>

    <div class="mc-card__body">
      <GradeImportHistoryTable
        v-model:semester-id="filters.semesterId"
        v-model:import-status="filters.importStatus"
        :semesters="semesters"
        :list="historyList"
        :total="historyTotal"
        :loading="historyLoading"
        :page="page"
        :per-page="perPage"
        @search="handleSearch"
        @reset="handleReset"
        @page-change="handlePageChange"
        @open-detail="openDetail"
      />
    </div>

    <GradeImportUploadDialog
      v-model="importDialogVisible"
      v-model:semester-id="importSemesterId"
      v-model:overwrite="importOverwrite"
      :semesters="semesters"
      :importing="importing"
      @file-change="handleFileChange"
      @file-remove="handleFileRemove"
      @submit="handleSubmitImport"
    />

    <GradeImportDetailDrawer
      v-model="detailDrawerVisible"
      :loading="detailLoading"
      :detail="detail"
      :file-name="detailFileName"
      @closed="handleDrawerClosed"
    />

    <el-dialog v-model="configDialogVisible" title="成绩导入配置" width="640px">
      <!-- 404 属「数据缺失」而非「接口缺失」：只做提示，不降级、不置灰，避免把保存入口锁死 -->
      <el-alert
        v-if="!configExists"
        type="info"
        :closable="false"
        show-icon
        class="grade-import__config-hint"
        title="暂无成绩导入配置"
        description="系统里还没有保存过成绩导入配置，保存后会自动创建一份默认配置。"
      />
      <el-form label-width="110px">
        <el-form-item label="允许扩展名">
          <el-select
            v-model="configForm.allowedExtensions"
            class="u-w-full"
            multiple
            allow-create
            filterable
            default-first-option
            placeholder="如 xlsx / csv"
          >
            <el-option v-for="ext in ['xlsx', 'csv']" :key="ext" :label="ext" :value="ext" />
          </el-select>
        </el-form-item>
        <el-form-item label="最大文件大小">
          <el-input-number v-model="configForm.maxFileSizeMb" :min="1" :max="100" />
          <span class="grade-import__hint">MB</span>
        </el-form-item>
        <el-form-item label="模板列定义">
          <div class="grade-import__columns">
            <div
              v-for="(col, index) in configForm.templateColumns"
              :key="index"
              class="grade-import__column-row"
            >
              <el-input v-model="col.field" class="u-w-170" placeholder="字段名（如 studentNo）" />
              <el-input v-model="col.label" class="u-w-140" placeholder="表头名称" />
              <el-checkbox v-model="col.required">必填</el-checkbox>
              <el-button
                text
                type="danger"
                size="small"
                :icon="Trash2"
                @click="removeConfigColumn(index)"
              >
                删除
              </el-button>
            </div>
            <el-button size="small" @click="addConfigColumn">+ 添加列</el-button>
          </div>
        </el-form-item>
        <el-form-item label="首行为表头">
          <el-switch v-model="configForm.hasHeaderRow" :active-value="1" :inactive-value="0" />
        </el-form-item>
        <el-form-item label="单批处理行数">
          <el-input-number v-model="configForm.batchSize" :min="1" :max="5000" :step="100" />
        </el-form-item>
        <el-form-item label="允许覆盖">
          <el-switch v-model="configForm.allowOverwrite" :active-value="1" :inactive-value="0" />
        </el-form-item>
        <el-form-item label="启用配置">
          <el-switch v-model="configForm.status" :active-value="1" :inactive-value="0" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="configDialogVisible = false">取消</el-button>
        <el-button
          v-if="configExists"
          type="danger"
          plain
          :loading="deletingConfig"
          :disabled="deletingConfig"
          @click="handleDeleteConfig"
        >
          删除配置
        </el-button>
        <el-button type="primary" :loading="configSaving" @click="handleSaveConfig">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped lang="scss">
.grade-import {
  &__actions {
    display: flex;
    flex-wrap: wrap;
    gap: $spacing-sm;
  }
  &__config-hint {
    margin-bottom: 16px;
  }

  &__hint {
    margin-left: 8px;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }
  &__columns {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  &__column-row {
    display: flex;
    align-items: center;
    gap: 8px;
  }
}
</style>
