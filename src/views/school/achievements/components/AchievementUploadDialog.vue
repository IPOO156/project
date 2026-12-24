<script setup lang="ts">
import type {
  AchievementDetail,
  AchievementListItem,
  AchievementWriteInput,
} from '@/shared/api/achievements'
import type {
  CertificateOcrFields,
  CertificateOcrResult,
  SemesterOption,
} from '@/shared/api/common'
import { ElMessage } from 'element-plus'
import {
  ChevronDown,
  ChevronUp,
  FileText,
  Image as ImageIcon,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-vue-next'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import CertificateOcrDialog from '@/components/ui/CertificateOcrDialog.vue'
import { createAchievement, updateAchievement } from '@/shared/api/achievements'
import { deleteFile, getSemesters, recognizeCertificate, uploadFile } from '@/shared/api/common'
import { useRemoteDict } from '@/shared/composables/useRemoteDict'
import { AWARD_LEVELS, ROLE_OPTIONS } from '@/shared/constants/dict'
import { CATEGORY_LABELS } from '../composables/useAchievementWall'
import {
  fileSizeText,
  isFutureDate,
  isImageFile as isImage,
  moveFile,
  validateAchievementFiles,
} from './achievementUploadRules'

const props = defineProps<{ editing?: AchievementDetail | null }>()
const emit = defineEmits<{
  (e: 'close'): void
  (e: 'saved', item: AchievementListItem | AchievementDetail): void
}>()

const UPLOAD_CATEGORIES = ['honor', 'contest', 'research', 'practice', 'completion'] as const
const ACCEPT = '.jpg,.jpeg,.png,.pdf'

const title = ref('')
const category = ref<(typeof UPLOAD_CATEGORIES)[number]>('completion')
const issuer = ref('')
const eventAt = ref('')
const certificateNo = ref('')
const awardLevel = ref('')
const participantRole = ref('')
const semesterId = ref<number | undefined>()
const semesters = ref<SemesterOption[]>([])
const files = ref<File[]>([])
const errors = ref<Record<string, string>>({})
const submitting = ref(false)
const submitError = ref('')
const fileInputRef = ref<HTMLInputElement | null>(null)
/** 已上传文件的 fileId 缓存：OCR 预先上传后，保存时复用同一份，避免重复上传 */
const uploadedFileIds = new WeakMap<File, number>()
const ocrLoading = ref(false)
const ocrVisible = ref(false)
const ocrResult = ref<CertificateOcrResult | null>(null)

const isEditing = computed(() => Boolean(props.editing?.id))
const categoryOptions = UPLOAD_CATEGORIES.map((value) => ({ value, label: CATEGORY_LABELS[value] }))
const { options: awardLevelOptions, load: loadAwardLevels } = useRemoteDict(
  'award_level',
  AWARD_LEVELS,
)
const { options: roleDictOptions, load: loadRoles } = useRemoteDict(
  'participant_role',
  ROLE_OPTIONS,
)
// 成果墙 12.3 只接受 leader/member/solo；历史申报字典中的 individual 不写入证书。
const roleOptions = computed(() =>
  roleDictOptions.value.filter((option) => ['leader', 'member', 'solo'].includes(option.value)),
)

function initFromDetail() {
  const detail = props.editing
  if (!detail) return
  title.value = detail.title ?? ''
  if (UPLOAD_CATEGORIES.includes(detail.category as (typeof UPLOAD_CATEGORIES)[number])) {
    category.value = detail.category as (typeof UPLOAD_CATEGORIES)[number]
  }
  issuer.value = detail.issuer ?? ''
  eventAt.value = detail.eventAt?.slice(0, 10) ?? ''
  certificateNo.value = detail.certificateNo ?? ''
  awardLevel.value = typeof detail.extra?.awardLevel === 'string' ? detail.extra.awardLevel : ''
  participantRole.value =
    typeof detail.extra?.participantRole === 'string' ? detail.extra.participantRole : ''
  semesterId.value = detail.semester?.id ? Number(detail.semester.id) : undefined
}

function movePage(index: number, delta: number) {
  files.value = moveFile(files.value, index, delta)
}

function handleFiles(event: Event) {
  const input = event.target as HTMLInputElement
  const picked = Array.from(input.files ?? [])
  files.value = [...files.value, ...picked]
  input.value = ''
  errors.value.file = validateAchievementFiles(files.value)
}

function removeFile(index: number) {
  const file = files.value[index]
  // OCR 预上传过的附件在移除时同步删除，避免留下未关联的孤儿文件
  const fileId = file ? uploadedFileIds.get(file) : undefined
  if (file && fileId != null) {
    uploadedFileIds.delete(file)
    deleteFile(fileId).catch(() => {
      // 已关联业务记录的文件不可删：静默处理
    })
  }
  files.value = files.value.filter((_, current) => current !== index)
  errors.value.file = validateAchievementFiles(files.value)
}

function validate(): boolean {
  const next: Record<string, string> = {}
  if (!title.value.trim()) next.title = '请填写证书名称'
  if (eventAt.value && isFutureDate(new Date(`${eventAt.value}T23:59:59`))) {
    next.eventAt = '获得日期不能晚于今天'
  }
  if (!isEditing.value || files.value.length > 0) {
    const fileError = validateAchievementFiles(files.value)
    // 编辑已有证书且未新增文件时，不要求重新上传；新增则必须至少一份。
    if (!(isEditing.value && files.value.length === 0) && fileError) next.file = fileError
  }
  errors.value = next
  return Object.keys(next).length === 0
}

async function uploadEvidence(): Promise<number[]> {
  const ids: number[] = []
  for (const file of files.value) {
    const cached = uploadedFileIds.get(file)
    if (cached != null) {
      ids.push(cached)
      continue
    }
    const result = await uploadFile({ file, type: 'certificate', module: 'achievement' })
    uploadedFileIds.set(file, result.fileId)
    ids.push(result.fileId)
  }
  return ids
}

/** 从下拉选项中按文案/编码匹配取值（OCR 未命中字典编码时用原文兜底） */
function matchOptionValue(
  options: readonly { value: string; label: string }[],
  text?: string,
): string {
  if (!text) return ''
  return options.find((option) => option.label === text || option.value === text)?.value ?? ''
}

/** OCR 识别首份证书文件（2.1.7）：先上传拿到 fileId，结果交由弹窗确认后回填 */
async function recognizeFromFiles() {
  if (ocrLoading.value) return
  const file = files.value[0]
  if (!file) return
  ocrLoading.value = true
  try {
    let fileId = uploadedFileIds.get(file)
    if (fileId == null) {
      const uploaded = await uploadFile({ file, type: 'certificate', module: 'achievement' })
      fileId = uploaded.fileId
      uploadedFileIds.set(file, fileId)
    }
    ocrResult.value = await recognizeCertificate(fileId)
    ocrVisible.value = true
  } catch {
    // 上传/识别失败提示由响应拦截器统一给出
  } finally {
    ocrLoading.value = false
  }
}

/** 弹窗确认后回填表单：只覆盖识别到的字段，未识别到的保持原值 */
function applyOcrFields(fields: CertificateOcrFields) {
  const name = fields.certificateName || fields.competitionName || fields.workName
  if (name) title.value = name
  if (fields.issuingUnit) issuer.value = fields.issuingUnit
  if (fields.certificateNo) certificateNo.value = fields.certificateNo
  if (fields.obtainedTime) eventAt.value = fields.obtainedTime.slice(0, 10)

  const levelCode =
    fields.awardLevelCode &&
    awardLevelOptions.value.some((option) => option.value === fields.awardLevelCode)
      ? fields.awardLevelCode
      : matchOptionValue(awardLevelOptions.value, fields.awardLevel)
  if (levelCode) awardLevel.value = levelCode

  const roleCode =
    fields.participantRoleCode &&
    roleOptions.value.some((option) => option.value === fields.participantRoleCode)
      ? fields.participantRoleCode
      : matchOptionValue(roleOptions.value, fields.participantRole)
  if (roleCode) participantRole.value = roleCode

  errors.value = {}
  ElMessage.success('已回填识别结果，请核对后保存')
}

function optionalText(value: string): string | undefined {
  const text = value.trim()
  return text || undefined
}

async function submit() {
  if (submitting.value) return
  submitError.value = ''
  if (!validate()) return

  submitting.value = true
  try {
    const evidenceFileIds = await uploadEvidence()
    const payload: AchievementWriteInput = {
      title: title.value.trim(),
      category: category.value,
      // 编辑时显式提交空串表示清空；新建时空串等同未填写。
      issuer: isEditing.value ? issuer.value.trim() : optionalText(issuer.value),
      certificateNo: isEditing.value
        ? certificateNo.value.trim()
        : optionalText(certificateNo.value),
      awardLevel: isEditing.value ? awardLevel.value : optionalText(awardLevel.value),
      participantRole: isEditing.value
        ? participantRole.value
        : optionalText(participantRole.value),
      semesterId: semesterId.value,
      evidenceFileIds: evidenceFileIds.length ? evidenceFileIds : undefined,
    }
    if (eventAt.value) payload.eventAt = eventAt.value

    const saved = props.editing
      ? await updateAchievement(props.editing.id, payload)
      : await createAchievement(payload)
    emit('saved', saved)
  } catch (reason) {
    submitError.value = (reason as Error)?.message || '保存失败，请稍后重试'
  } finally {
    submitting.value = false
  }
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') emit('close')
}

onMounted(() => {
  initFromDetail()
  window.addEventListener('keydown', onKeydown)
  void loadAwardLevels()
  void loadRoles()
  getSemesters()
    .then((list) => {
      semesters.value = list
    })
    .catch(() => {
      semesters.value = []
    })
})

onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <Teleport to="body">
    <div class="au-mask" @click.self="emit('close')">
      <div class="au-panel" role="dialog" aria-modal="true" aria-labelledby="au-title">
        <header class="au-head">
          <div>
            <h2 id="au-title" class="au-head__title">{{ isEditing ? '编辑证书' : '上传证书' }}</h2>
            <p class="au-head__desc">
              {{
                isEditing
                  ? '修改证书信息；新选择的附件会增量加入，不会解绑原有文件。'
                  : '保存后直接归档到成果墙，不生成申报记录。'
              }}
            </p>
          </div>
          <button type="button" class="au-close" aria-label="关闭" @click="emit('close')">
            <X :size="14" />
          </button>
        </header>

        <div class="au-body">
          <label class="au-field">
            <span class="au-label">证书名称 <em>*</em></span>
            <input
              v-model="title"
              class="au-input"
              autocomplete="off"
              maxlength="200"
              placeholder="按证书全称填写"
            />
            <span v-if="errors.title" class="au-error">{{ errors.title }}</span>
          </label>

          <div class="au-field">
            <span class="au-label">证书分类</span>
            <div class="au-chips">
              <button
                v-for="option in categoryOptions"
                :key="option.value"
                type="button"
                class="au-chip"
                :class="{ 'au-chip--active': category === option.value }"
                @click="category = option.value"
              >
                {{ option.label }}
              </button>
            </div>
          </div>

          <div class="au-row">
            <label class="au-field">
              <span class="au-label">颁发单位</span>
              <input
                v-model="issuer"
                class="au-input"
                autocomplete="off"
                placeholder="如：校团委 / 省级教育部门"
              />
            </label>
            <label class="au-field">
              <span class="au-label">获得日期</span>
              <el-date-picker
                v-model="eventAt"
                class="au-date"
                type="date"
                placeholder="选择证书落款日期"
                format="YYYY-MM-DD"
                value-format="YYYY-MM-DD"
                :disabled-date="isFutureDate"
              />
              <span v-if="errors.eventAt" class="au-error">{{ errors.eventAt }}</span>
            </label>
          </div>

          <div class="au-row">
            <label class="au-field">
              <span class="au-label">证书编号</span>
              <input
                v-model="certificateNo"
                class="au-input"
                autocomplete="off"
                placeholder="选填"
              />
            </label>
            <label class="au-field">
              <span class="au-label">获奖等级</span>
              <el-select v-model="awardLevel" clearable placeholder="请选择" class="u-w-full">
                <el-option
                  v-for="option in awardLevelOptions"
                  :key="option.value"
                  :label="option.label"
                  :value="option.value"
                />
              </el-select>
            </label>
          </div>

          <div class="au-row">
            <label class="au-field">
              <span class="au-label">个人角色</span>
              <el-select v-model="participantRole" clearable placeholder="请选择" class="u-w-full">
                <el-option
                  v-for="option in roleOptions"
                  :key="option.value"
                  :label="option.label"
                  :value="option.value"
                />
              </el-select>
            </label>
            <label class="au-field">
              <span class="au-label">所属学期</span>
              <el-select
                v-model="semesterId"
                clearable
                placeholder="不选则按日期自动归集"
                class="u-w-full"
              >
                <el-option
                  v-for="semester in semesters"
                  :key="semester.value"
                  :label="semester.label"
                  :value="semester.value"
                />
              </el-select>
            </label>
          </div>

          <div class="au-field">
            <span class="au-label">证书文件 <em v-if="!isEditing">*</em></span>
            <input
              ref="fileInputRef"
              class="au-file-input"
              type="file"
              multiple
              :accept="ACCEPT"
              @change="handleFiles"
            />
            <div class="au-file-actions">
              <button type="button" class="au-picker" @click="fileInputRef?.click()">
                <Upload :size="16" />
                添加附件
              </button>
              <button
                v-if="files.length"
                type="button"
                class="au-ocr"
                title="识别第一份附件中的证书信息"
                :disabled="ocrLoading"
                @click="recognizeFromFiles"
              >
                <Loader2 v-if="ocrLoading" :size="15" class="au-ocr__spin" />
                <Sparkles v-else :size="15" />
                {{ ocrLoading ? '识别中…' : '识别证书信息' }}
              </button>
            </div>
            <p class="au-hint">
              支持 jpg / png / pdf，单文件不超过 10MB、最多 6 份；第一份图片用作封面。
              添加后可点击「识别证书信息」自动提取证书字段。
            </p>
            <ul v-if="files.length" class="au-files">
              <li v-for="(file, index) in files" :key="`${file.name}-${index}`" class="au-file">
                <span class="au-file__index">{{ index + 1 }}</span>
                <ImageIcon v-if="isImage(file)" :size="14" />
                <FileText v-else :size="14" />
                <span class="au-file__name" :title="file.name">{{ file.name }}</span>
                <span v-if="index === 0" class="au-file__cover">封面候选</span>
                <span class="au-file__size">{{ fileSizeText(file.size) }}</span>
                <button
                  type="button"
                  class="au-file__move"
                  aria-label="上移"
                  :disabled="index === 0"
                  @click="movePage(index, -1)"
                >
                  <ChevronUp :size="13" />
                </button>
                <button
                  type="button"
                  class="au-file__move"
                  aria-label="下移"
                  :disabled="index === files.length - 1"
                  @click="movePage(index, 1)"
                >
                  <ChevronDown :size="13" />
                </button>
                <button
                  type="button"
                  class="au-file__remove"
                  aria-label="移除"
                  @click="removeFile(index)"
                >
                  <Trash2 :size="13" />
                </button>
              </li>
            </ul>
            <span v-if="errors.file" class="au-error">{{ errors.file }}</span>
          </div>

          <p v-if="submitError" class="au-error" role="alert">{{ submitError }}</p>
        </div>

        <footer class="au-foot">
          <button type="button" class="au-btn" @click="emit('close')">取消</button>
          <button
            type="button"
            class="au-btn au-btn--primary"
            :disabled="submitting"
            @click="submit"
          >
            {{ submitting ? '上传并保存中…' : isEditing ? '保存修改' : '保存并归档' }}
          </button>
        </footer>
      </div>
    </div>

    <CertificateOcrDialog
      v-model:visible="ocrVisible"
      :result="ocrResult"
      @apply="applyOcrFields"
    />
  </Teleport>
</template>

<style scoped lang="scss" src="./achievement-upload-dialog.scss"></style>
