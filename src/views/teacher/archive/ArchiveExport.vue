<script setup lang="ts">
import type { ExportJobItem, TeacherExportJob, TeacherExportTemplate } from '@/shared/types/teacher'
/**
 * ArchiveExport - 档案导出
 *
 * 已对接后端教师端：提交导出（POST /teacher/exports）、任务列表（GET /teacher/exports，
 * 替代 admin 版单任务轮询 /admin/exports/{jobId}）、删除（DELETE /teacher/exports/{jobId}）、
 * 导出模板（GET /teacher/exports/templates）。
 * 研究数据导出（/admin/exports/research）无教师端等价接口，保留 admin。
 * 原「手动添加学期」按钮与弹窗、「选择可导年级」勾选块已移除：
 * 前者无 @click 从未生效（该职责属 features/teacher/semester-management 学期管理页），
 * 后者因导出范围没有「年级」选项而不可达、勾选值也从未被提交。
 */
import { ElMessage, ElMessageBox } from 'element-plus'
import { Download, FileDown, FlaskConical, Trash2 } from 'lucide-vue-next'

import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import DateRangePicker from '@/components/ui/DateRangePicker.vue'
import {
  archiveExportScopeError,
  deleteTeacherExportJob,
  downloadFile,
  getExportJob,
  getTeacherExportJobs,
  getTeacherExportTemplates,
  submitAdminArchiveExport,
  submitArchiveExport,
} from '@/shared/api/teacher-api'
import { useFirstLoadStagger } from '@/shared/composables/useFirstLoadStagger'
import { TASK_STATUS_FAILED, usePollingTask } from '@/shared/composables/usePollingTask'
import { scopeCascade, useScopeFilter } from '@/shared/composables/useScopeFilter'
import { useTeacherAuthz } from '@/shared/composables/useTeacherAuthz'
import { useTeacherMe } from '@/shared/composables/useTeacherMe'
import { EXPORT_TYPES } from '@/shared/constants/dict'
import { formatDateTime } from '@/shared/utils/time'
import GradeImportPanel from './GradeImportPanel.vue'
import ResearchExportDialog from './ResearchExportDialog.vue'

// 以下能力按后端权限码判定（原先统一挂在 super_admin 上，而该角色不存在 → 对所有人生效为 false）。
// 管理员的 /auth/me.permissions 可能为空，故一律走 canAccessAny（admin 角色直通），
// 裸用 hasPermission 会让管理员看不到这些入口。
// 管理端档案导出（/admin/exports/archives，全校范围）对应后端 archive:export；admin 角色直通。
// 不持该码时走教师端 /teacher/exports（学院范围，export:execute）。
const { canAccessAny, isAdmin } = useTeacherAuthz()
const useAdminExport = computed(() => canAccessAny(['archive:export']))
/** 教师端档案导出（/teacher/exports/**）：export:execute */
const canExportExecute = computed(() => canAccessAny(['export:execute']))
/** 研究数据导出（/admin/exports/research）：export:research */
const canExportResearch = computed(() => canAccessAny(['export:research']))
/**
 * 成绩导入面板：grade:import
 * 后端成绩导入只有 /admin/grades/*（管理员鉴权），教师即使持 grade:import 也必然 403，
 * 且教师端没有等价接口（p45）。入口先按 admin 角色收敛，避免教师一进页面就被
 * 「没有权限执行此操作」的 toast 打断。
 */
const canImportGrade = computed(() => isAdmin.value)

/** 组织范围下拉项（学院/专业/班级，来自 /auth/me 的 scopes） */
const { colleges, majors, classes } = useScopeFilter()

const filters = reactive({
  scope: '全校',
  collegeId: undefined as number | undefined,
  majorId: undefined as number | undefined,
  classId: undefined as number | undefined,
  status: '',
  dateRange: null as [string, string] | null,
})

/**
 * 组织范围选项按当前账号的实际 scopes 收敛：
 * 只有持校级（scopeType=1）范围时才提供「全校」，学院/专业/班级教师默认落在本人学院，
 * 避免出现「显示全校、实际只能看本学院」的口径矛盾。
 */
const { me } = useTeacherMe()
const hasSchoolScope = computed(() => (me.value?.scopes ?? []).some((s) => s.scopeType === 1))
const scopeOptions = computed(() =>
  hasSchoolScope.value ? ['全校', '学院', '专业', '班级'] : ['学院', '专业', '班级'],
)
const SCOPE_TYPE: Record<string, number> = { 全校: 1, 学院: 2, 专业: 3, 班级: 4 }

// me 为异步加载：首帧可能尚未拿到 scopes，拿到后若当前选项不合法则回落到「学院」。
// immediate 必须开启：me 是模块级缓存，进入页面时已加载完成，watch 不会触达初值，
// 否则 filters.scope 会一直停留在写死的「全校」并被 el-select 显示出来。
watch(
  hasSchoolScope,
  (school) => {
    if (!school && filters.scope === '全校') filters.scope = '学院'
  },
  { immediate: true },
)

/** 组织维度 → 学院/专业/班级下拉显隐（筛选栏） */
const cascade = computed(() => scopeCascade(SCOPE_TYPE[filters.scope]))

const exportTasks = ref<TeacherExportJob[]>([])
const tasksLoading = ref(false)
let listPollTimer: ReturnType<typeof setInterval> | null = null

/** 教师端导出模板（GET /teacher/exports/templates） */
const templates = ref<TeacherExportTemplate[]>([])
const templatesLoading = ref(false)
const selectedTemplateId = ref<number | undefined>(undefined)

async function loadTemplates() {
  templatesLoading.value = true
  try {
    const res = await getTeacherExportTemplates()
    templates.value = res.list ?? []
  } catch {
    templates.value = []
  } finally {
    templatesLoading.value = false
  }
}

/** 教师端导出任务列表（GET /teacher/exports） */
async function loadExportTasks() {
  tasksLoading.value = true
  try {
    const res = await getTeacherExportJobs({ per_page: 50 })
    exportTasks.value = res?.list ?? []
  } catch {
    exportTasks.value = []
  } finally {
    tasksLoading.value = false
  }
}

/** 任务进度：教师端接口无 progress 字段，按 totalCount/successCount 推算 */
function jobProgress(job: TeacherExportJob): number {
  if (job.status === 2) return 100
  if (job.status === 3) return 0
  if (job.totalCount && job.totalCount > 0) {
    return Math.round(((job.successCount ?? 0) / job.totalCount) * 100)
  }
  return 0
}

/** 存在处理中任务时每 5s 轮询列表（教师端无单任务查询接口） */
function startListPolling() {
  if (listPollTimer) return
  listPollTimer = setInterval(async () => {
    const hasProcessing = exportTasks.value.some((t) => t.status !== 2 && t.status !== 3)
    if (!hasProcessing) {
      if (listPollTimer != null) clearInterval(listPollTimer)
      listPollTimer = null
      return
    }
    await loadExportTasks()
  }, 5000)
}

/** 导出记录查询过滤（状态 + 时间范围，替代原 no-op 查询按钮） */
const filteredTasks = computed(() => {
  let list = exportTasks.value
  if (filters.status === '已完成') list = list.filter((t) => t.status === 2)
  else if (filters.status === '失败') list = list.filter((t) => t.status === 3)
  else if (filters.status === '处理中') list = list.filter((t) => t.status !== 2 && t.status !== 3)
  if (filters.dateRange?.[0] && filters.dateRange?.[1]) {
    // 用本地零点解析：new Date('YYYY-MM-DD') 按 UTC 解析，东八区会整体偏移 8 小时
    const start = new Date(`${filters.dateRange[0]}T00:00:00`).getTime()
    const end = new Date(`${filters.dateRange[1]}T00:00:00`).getTime() + 86_400_000
    list = list.filter((t) => {
      if (!t.createdAt) return true
      const ts = new Date(t.createdAt).getTime()
      return ts >= start && ts <= end
    })
  }
  return list
})

// 首次拿到非空导出记录后只播一次，筛选 / 轮询刷新改变行数不会重播
const staggerActive = useFirstLoadStagger(() => filteredTasks.value.length)

/** 研究数据导出任务单任务轮询（admin /admin/exports/{jobId}，无教师端等价接口，超管专属） */
const researchPolling = usePollingTask<ExportJobItem>({
  fetch: getExportJob,
  getStatus: (job) => job.status,
  onUpdate: (job, id) => {
    const task = exportTasks.value.find((t) => t.exportJobId === id)
    // 任务已从列表移除 → 终止轮询
    if (!task) return false
    task.status = job.status
    task.statusLabel = job.statusLabel
    task.downloadUrl = job.downloadUrl
    return true
  },
  onFinish: (_id, ok) => {
    if (ok) ElMessage.success('导出完成，可下载')
    else ElMessage.error('导出失败')
  },
  onError: (id) => {
    // 连续拉取进度失败：轮询已停止，把本地任务标记为失败，避免永久停在「处理中」
    const task = exportTasks.value.find((t) => t.exportJobId === id)
    if (task) {
      task.status = TASK_STATUS_FAILED
      task.statusLabel = '失败'
    }
    ElMessage.error('导出任务进度查询连续失败，请刷新页面后重试')
  },
})

const statusOptions = ['全部', '已完成', '处理中', '失败']

// ── 研究数据导出（/admin/exports/research）：弹窗已拆至 ResearchExportDialog.vue ──
const researchDialogVisible = ref(false)
const submittingArchive = ref(false)
/** 正在删除的导出任务 id（行内按钮 Loading；不复用列表 tasksLoading，否则整表会转圈） */
const deletingJobId = ref<number | null>(null)
/** 正在下载的导出任务 id（同上，行内按钮独立 Loading） */
const downloadingJobId = ref<number | null>(null)

/** 弹窗创建任务成功：入列表并启动进度轮询 */
function handleResearchCreated(job: TeacherExportJob) {
  exportTasks.value.unshift(job)
  researchPolling.start(job.exportJobId)
}

async function handleExport(fileType: 'pdf' | 'xlsx') {
  if (submittingArchive.value) return
  const scopeType = SCOPE_TYPE[filters.scope]
  const scopeId =
    filters.scope === '学院'
      ? filters.collegeId
      : filters.scope === '专业'
        ? filters.majorId
        : filters.scope === '班级'
          ? filters.classId
          : undefined
  const scopeError = archiveExportScopeError(scopeType, scopeId)
  if (scopeError) {
    ElMessage.warning(scopeError)
    return
  }
  submittingArchive.value = true
  const selectedTemplate = templates.value.find((t) => t.templateId === selectedTemplateId.value)
  try {
    // 管理员走 /admin/exports/archives（支持学校级范围等教师端没有的参数），教师走 /teacher/exports。
    // fileType 是「文件格式」只能为 pdf/xlsx（后端校验），模板的 exportType（student_archive 等）是
    // 「模板内容类型」，必须放到 templateId，不能拿来当 fileType。
    //
    // 可选参数现状（文档 12.4.2）：页面目前只有「导出范围（scopeType/scopeId）」和「导出模板」两个
    // 与导出直接相关的筛选项，sections / purpose / includeMetadata / grade 均无对应控件，
    // 因此不传——按约定不写死默认值。后续补控件时在这里追加即可。
    // TODO(archiveStatus): 12.4.2 为 1在读~4退学，5.11 为 0草稿~4已撤销，口径冲突，待后端统一后再接。
    const res = useAdminExport.value
      ? await submitAdminArchiveExport({
          scopeType,
          scopeId,
          fileType,
          templateId: selectedTemplate?.templateId,
        })
      : await submitArchiveExport({
          scopeType,
          scopeId,
          fileType,
          templateId: selectedTemplate?.templateId,
        })
    ElMessage.success(
      `导出任务已创建（任务 ID: ${res.jobId}），预计 ${res.estimatedSeconds ?? 60} 秒完成`,
    )
    await loadExportTasks()
    startListPolling()
  } catch {
    /* 拦截器已提示 */
  } finally {
    submittingArchive.value = false
  }
}

/** 删除导出任务（DELETE /teacher/exports/{jobId}） */
async function handleDeleteExport(row: TeacherExportJob) {
  try {
    await ElMessageBox.confirm(`确认删除导出任务 #${row.exportJobId}？`, '删除导出', {
      confirmButtonText: '删除',
      cancelButtonText: '取消',
      type: 'warning',
    })
  } catch {
    return
  }
  deletingJobId.value = row.exportJobId
  try {
    await deleteTeacherExportJob(row.exportJobId)
    ElMessage.success('已删除导出任务')
    exportTasks.value = exportTasks.value.filter((t) => t.exportJobId !== row.exportJobId)
  } catch {
    /* 拦截器已提示 */
  } finally {
    deletingJobId.value = null
  }
}

/** 从后端返回的下载地址中取出 fileId（形如 .../common/files/{fileId}/download），取不到返回 null */
function extractFileId(url: string | null | undefined): number | null {
  const matched = url ? /\/common\/files\/(\d+)\/download/.exec(url) : null
  return matched?.[1] ? Number(matched[1]) : null
}

/** 下载链接是否已过期（后端 download_expire_at 已过时下载会被拒，界面上先给出结论） */
function isExpired(expireAt: string | null | undefined): boolean {
  return !!expireAt && new Date(expireAt).getTime() < Date.now()
}

/** 导出内容展示：优先模板名，其次导出类型中文名，未知类型不把后端码抛给用户 */
function contentLabel(row: TeacherExportJob): string {
  return row.templateName ?? EXPORT_TYPES[row.exportType] ?? '其他类型'
}

/**
 * 下载导出文件。
 *
 * ⚠️ 后端返回的 downloadUrl 指向鉴权端点 /common/files/{fileId}/download，
 * 用 `<a :href>` 直链不会带 Authorization 头（实测无 token 返回 401 未登录），
 * 故此处只取其中的 fileId，改为经 downloadFile 带 Bearer 取 blob 保存。
 * 同时 downloadUrl 里的主机名是**任务创建时**的服务端地址（隧道会变），
 * 直接使用旧主机同样会失败，因此只取路径、不取主机。
 */
async function handleDownload(row: TeacherExportJob) {
  const fileId = extractFileId(row.downloadUrl)
  if (fileId == null) {
    ElMessage.warning('该记录暂无可用下载文件')
    return
  }
  downloadingJobId.value = row.exportJobId
  try {
    await downloadFile(fileId)
    ElMessage.success('下载已开始')
  } catch {
    ElMessage.error('下载失败，链接可能已过期，请重新导出')
  } finally {
    downloadingJobId.value = null
  }
}

onMounted(async () => {
  // 只持 export:research / grade:import 的角色可进入本页，但无权访问教师端导出接口；
  // 此时不发起必然 403 的模板/任务请求，页面仅展示其有权限的面板。
  if (!canExportExecute.value) return
  await Promise.all([loadTemplates(), loadExportTasks()])
  startListPolling()
})

onUnmounted(() => {
  // 研究导出任务的单任务轮询由 usePollingTask 自行清理；
  // 列表级 5s 轮询形状不同（无任务 id），保留在此单独清理。
  if (listPollTimer) {
    clearInterval(listPollTimer)
    listPollTimer = null
  }
})
</script>

<template>
  <div class="mc-page archive-export" :class="{ 'is-stagger-armed': staggerActive }">
    <div class="mc-page-head">
      <div class="mc-page-head__left">
        <h2 class="mc-page-head__title">档案导出</h2>
        <p class="mc-page-head__desc">
          选择导出范围（全校 / 学院 / 专业 / 班级）与导出模板，提交后可在下方记录中下载或删除。
        </p>
      </div>
    </div>

    <div v-if="canExportExecute" class="mc-filter-bar archive-export__filters">
      <el-form inline @submit.prevent>
        <el-form-item label="导出范围">
          <el-select v-model="filters.scope" class="u-w-120">
            <el-option v-for="s in scopeOptions" :key="s" :label="s" :value="s" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="cascade.college" label="学院">
          <el-select v-model="filters.collegeId" class="u-w-150" placeholder="全部学院" clearable>
            <el-option v-for="c in colleges" :key="c.id" :label="c.name" :value="c.id" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="cascade.major" label="专业">
          <el-select v-model="filters.majorId" class="u-w-160" placeholder="全部专业" clearable>
            <el-option v-for="m in majors" :key="m.id" :label="m.name" :value="m.id" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="cascade.class" label="班级">
          <el-select v-model="filters.classId" class="u-w-150" placeholder="全部班级" clearable>
            <el-option v-for="c in classes" :key="c.id" :label="c.name" :value="c.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="filters.status" class="u-w-120" clearable placeholder="全部">
            <el-option
              v-for="s in statusOptions"
              :key="s"
              :label="s"
              :value="s === '全部' ? '' : s"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="时间">
          <DateRangePicker
            v-model="filters.dateRange"
            class="u-w-240"
            start-placeholder="开始"
            end-placeholder="结束"
          />
        </el-form-item>
      </el-form>
    </div>

    <div v-if="canExportExecute" class="mc-card">
      <div class="mc-card__head">
        <span class="mc-card__title">导出操作</span>
      </div>
      <div class="mc-card__body">
        <div class="archive-export__template-row">
          <span class="archive-export__template-label">导出模板</span>
          <el-select
            v-model="selectedTemplateId"
            class="u-w-240"
            clearable
            placeholder="使用默认模板"
            :loading="templatesLoading"
          >
            <el-option
              v-for="t in templates"
              :key="t.templateId"
              :label="t.templateName"
              :value="t.templateId"
            />
          </el-select>
        </div>
        <div class="mc-card__body archive-export__actions">
          <el-button :icon="Download" :loading="submittingArchive" @click="handleExport('pdf')"
            >导出学生文件</el-button
          >
          <el-button :icon="FileDown" :loading="submittingArchive" @click="handleExport('xlsx')"
            >一键导出基本信息</el-button
          >
          <el-button
            v-if="canExportResearch"
            :icon="FlaskConical"
            @click="researchDialogVisible = true"
            >研究数据导出</el-button
          >
        </div>
      </div>
    </div>

    <div v-if="canExportExecute" class="mc-card">
      <div class="mc-card__head">
        <span class="mc-card__title">导出记录</span>
        <span class="archive-export__count">{{ filteredTasks.length }} 条</span>
      </div>
      <div class="mc-card__body">
        <el-table
          v-if="filteredTasks.length"
          v-loading="tasksLoading"
          class="u-w-full"
          :data="filteredTasks"
          stripe
          max-height="400"
        >
          <el-table-column label="导出内容" width="160">
            <template #default="{ row }">
              {{ contentLabel(row as TeacherExportJob) }}
            </template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template #default="{ row }">
              <el-tag
                :type="row.status === 2 ? 'success' : row.status === 3 ? 'danger' : 'warning'"
                size="small"
              >
                {{ row.statusLabel }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="进度" min-width="140">
            <template #default="{ row }">
              <el-progress
                :percentage="jobProgress(row as TeacherExportJob)"
                :status="row.status === 2 ? 'success' : row.status === 3 ? 'exception' : undefined"
              />
            </template>
          </el-table-column>
          <el-table-column label="创建时间" width="170">
            <template #default="{ row }">{{ formatDateTime(row.createdAt) }}</template>
          </el-table-column>
          <el-table-column label="下载" width="240" align="center">
            <template #default="{ row }">
              <template v-if="row.downloadUrl">
                <el-button
                  v-if="!isExpired(row.expireAt)"
                  text
                  type="primary"
                  size="small"
                  :icon="Download"
                  :loading="downloadingJobId === row.exportJobId"
                  :disabled="downloadingJobId !== null"
                  @click="handleDownload(row as TeacherExportJob)"
                  >下载</el-button
                >
                <span v-else class="archive-export__expired">链接已过期</span>
                <p class="archive-export__expire-hint">
                  {{
                    row.expireAt
                      ? `有效期至 ${formatDateTime(row.expireAt)}`
                      : '链接有时效，请尽快下载'
                  }}
                </p>
              </template>
              <span v-else class="archive-export__nodata">-</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="90" align="center" fixed="right">
            <template #default="{ row }">
              <el-button
                type="danger"
                text
                size="small"
                :icon="Trash2"
                :loading="deletingJobId === row.exportJobId"
                :disabled="deletingJobId !== null"
                @click="handleDeleteExport(row as TeacherExportJob)"
                >删除</el-button
              >
            </template>
          </el-table-column>
        </el-table>
        <div v-else class="mc-empty">
          <div class="mc-empty__icon"><FileDown :size="24" /></div>
          <p class="mc-empty__title">暂无导出记录</p>
          <p class="mc-empty__desc">点击上方「导出学生文件」或「一键导出基本信息」创建导出任务。</p>
        </div>
      </div>
    </div>

    <GradeImportPanel v-if="canImportGrade" />

    <ResearchExportDialog
      v-model:visible="researchDialogVisible"
      @created="handleResearchCreated"
    />
  </div>
</template>

<style scoped lang="scss">
// 表格刷入：右→左 / 0.32s / 40ms 递进 / 仅首次加载（筛选 / 翻页 / 轮询不重播）
.is-stagger-armed {
  :deep(.el-table) {
    --mc-row-duration: 0.32s;
    --mc-row-delay: 0.04s;
    --mc-row-offset: 60px;
    --mc-row-easing: #{$ease-out-cubic};
  }

  @include table-row-staggered(20);
}

.archive-export {
  /* 顶部筛选行：下拉、日期区间与标签统一垂直居中；
     宽度由 u-w-* 工具类固定（见 controls.scss B2），空值不再塌陷。 */
  &__filters {
    :deep(.el-form-item) {
      align-items: center;
    }
    :deep(.el-form-item__content) {
      align-items: center;
    }
  }
  &__count {
    font-size: 13px;
    color: var(--el-text-color-secondary);
  }
  &__actions {
    display: flex;
    flex-wrap: wrap;
    gap: $spacing-sm;
  }
  &__template-row {
    display: flex;
    align-items: center;
    gap: $spacing-md;
    margin-bottom: $spacing-md;
  }
  &__template-label {
    font-size: 13px;
    color: var(--el-text-color-secondary);
    flex-shrink: 0;
  }
  &__expired {
    color: var(--el-text-color-placeholder);
    font-size: 13px;
  }
  &__nodata {
    color: var(--el-text-color-placeholder);
    font-size: 12px;
  }
  &__expire-hint {
    margin: 4px 0 0;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }
}
</style>
