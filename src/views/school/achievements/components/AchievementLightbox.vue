<script setup lang="ts">
import type {
  AchievementAttachment,
  AchievementDetail,
  AchievementListItem,
} from '@/shared/api/achievements'
import { Download, ExternalLink, Eye, X, ZoomIn, ZoomOut } from 'lucide-vue-next'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { getAchievementFileDownload } from '@/shared/api/achievements'
import { previewFile } from '@/shared/api/common'
import { downloadFromUrl } from '@/shared/utils/download'
import { categoryLabelOf, formatEventDate } from '../composables/useAchievementWall'

const props = defineProps<{
  item: AchievementListItem | null
  detail: AchievementDetail | null
  loading: boolean
  error: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'retry'): void
  (e: 'edit'): void
}>()

const PREVIEW_MIN_SCALE = 0.5
const PREVIEW_MAX_SCALE = 3
const PREVIEW_SCALE_STEP = 0.25

const panelRef = ref<HTMLElement | null>(null)
const previewRef = ref<HTMLElement | null>(null)
const previewBodyRef = ref<HTMLDivElement | null>(null)
const closeRef = ref<HTMLButtonElement | null>(null)
const previewCloseRef = ref<HTMLButtonElement | null>(null)
const stageImageFailedUrl = ref('')
const downloadingId = ref('')
const downloadError = ref('')
const previewingId = ref('')
const previewError = ref('')
const previewOpen = ref(false)
const previewLoading = ref(false)
const previewUrlValue = ref('')
const previewName = ref('')
const previewIsImage = ref(true)
const previewScale = ref(1)
const previewImageFailed = ref(false)
const previewNatural = ref<{ width: number; height: number } | null>(null)
const previewViewport = ref({ width: 0, height: 0 })
const previewReturnFocus = ref<HTMLElement | null>(null)
const previewSourceFile = ref<AchievementAttachment | null>(null)
let previewRequestToken = 0
let downloadToken = 0
let previewResizeObserver: ResizeObserver | null = null

const titleId = 'aw-lightbox-title'

const categoryText = computed(() => (props.item ? categoryLabelOf(props.item) : ''))
const primaryFile = computed<AchievementAttachment | null>(() => {
  const files = props.detail?.attachments ?? []
  if (files.length === 0) return null
  return files.find((file) => file.isPrimary) ?? files[0]
})
/** 左侧展示优先用详情里的高清预览地址，失败时回退列表缩略图 */
const stageImageCandidates = computed(() => {
  const list: string[] = []
  const primary = primaryFile.value
  if (primary && isImageAttachment(primary) && primary.previewUrl) list.push(primary.previewUrl)
  const thumb = props.item?.thumbnailUrl
  if (thumb && !list.includes(thumb)) list.push(thumb)
  return list
})
const stageImageUrl = computed(
  () => stageImageCandidates.value.find((url) => url !== stageImageFailedUrl.value) || '',
)
const previewScalePercent = computed(() => `${Math.round(previewScale.value * 100)}%`)
const previewCanRetry = computed(() => {
  const rawId = previewSourceFile.value?.fileId
  if (rawId == null) return false
  return /^[1-9]\d*$/.test(String(rawId).trim())
})
/** 按容器等比缩放后的实际展示尺寸：放大后仍能溢出滚动，而不会被 max-width/max-height 压回原尺寸 */
const previewImageDisplaySize = computed(() => {
  const natural = previewNatural.value
  const viewport = previewViewport.value
  if (!natural || viewport.width <= 0 || viewport.height <= 0) return null
  const fit = Math.min(viewport.width / natural.width, viewport.height / natural.height)
  const scale = fit * previewScale.value
  return {
    width: Math.max(1, natural.width * scale),
    height: Math.max(1, natural.height * scale),
  }
})
const previewImageStyle = computed(() => {
  const size = previewImageDisplaySize.value
  if (!size) return undefined
  return { width: `${size.width}px`, height: `${size.height}px` }
})
const coverIssuer = computed(() => {
  if (!props.item) return ''
  const year = props.item.eventAt ? props.item.eventAt.slice(0, 4) : ''
  return [props.item.issuer, year].filter(Boolean).join(' · ')
})

/** 详情 fields 会重复返回上方已展示的基础字段，过滤掉避免右侧重复和出现滚动条 */
const DUPLICATE_FIELD_LABELS = new Set([
  '类型',
  '证书类型',
  '证书分类',
  '分类',
  '类别',
  '级别',
  '等级',
  '获奖等级',
  '时间',
  '日期',
  '获得日期',
  '获得时间',
  '获奖时间',
  '颁发/来源',
  '颁发来源',
  '颁发单位',
  '颁发机构',
  '发证单位',
  '发证机构',
  '来源',
  '证书编号',
  '编号',
  '个人角色',
  '角色',
  '学期',
  '所属学期',
])
const extraFields = computed(() =>
  (props.detail?.fields ?? []).filter(
    (field) => !DUPLICATE_FIELD_LABELS.has(field.label.replace(/\s+/g, '')),
  ),
)

function handleStageClick() {
  if (!primaryFile.value) return
  void handlePreview(primaryFile.value)
}

function handleStageImageError() {
  if (stageImageUrl.value) stageImageFailedUrl.value = stageImageUrl.value
}

watch(
  () => props.item?.id,
  () => {
    previewRequestToken += 1
    downloadToken += 1
    disconnectPreviewObserver()
    stageImageFailedUrl.value = ''
    downloadingId.value = ''
    downloadError.value = ''
    previewingId.value = ''
    previewError.value = ''
    previewOpen.value = false
    previewLoading.value = false
    previewUrlValue.value = ''
    previewScale.value = 1
    previewImageFailed.value = false
    previewSourceFile.value = null
    previewNatural.value = null
    previewViewport.value = { width: 0, height: 0 }
    previewReturnFocus.value = null
    if (props.item) {
      void nextTick(() => closeRef.value?.focus())
    }
  },
  { immediate: true },
)

watch([() => primaryFile.value?.fileId, () => props.item?.thumbnailUrl], () => {
  stageImageFailedUrl.value = ''
})

const previousOverflow = document.body.style.overflow

watch(
  () => !!props.item,
  (open) => {
    document.body.style.overflow = open ? 'hidden' : previousOverflow
  },
  { immediate: true },
)

function isImageAttachment(file: AchievementAttachment): boolean {
  return (
    String(file.mimeType || '')
      .toLowerCase()
      .startsWith('image/') || /\.(?:jpe?g|png|gif|webp|bmp|svg)$/i.test(file.fileName)
  )
}

function isPdfAttachment(file: AchievementAttachment): boolean {
  return (
    String(file.mimeType || '').toLowerCase() === 'application/pdf' || /\.pdf$/i.test(file.fileName)
  )
}

function measurePreviewViewport() {
  const body = previewBodyRef.value
  if (!body) return
  const style = getComputedStyle(body)
  const padX =
    (Number.parseFloat(style.paddingLeft) || 0) + (Number.parseFloat(style.paddingRight) || 0)
  const padY =
    (Number.parseFloat(style.paddingTop) || 0) + (Number.parseFloat(style.paddingBottom) || 0)
  previewViewport.value = {
    width: Math.max(0, body.clientWidth - padX),
    height: Math.max(0, body.clientHeight - padY),
  }
}

function isSafePreviewUrl(url: string) {
  if (!url) return false
  if (url.startsWith('/') && !url.startsWith('//')) return true
  try {
    const parsed = new URL(url, window.location.origin)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

function disconnectPreviewObserver() {
  previewResizeObserver?.disconnect()
  previewResizeObserver = null
}

function observePreviewBody() {
  disconnectPreviewObserver()
  if (typeof ResizeObserver === 'undefined') return
  const body = previewBodyRef.value
  if (!body) return
  previewResizeObserver = new ResizeObserver(() => {
    if (previewOpen.value && previewIsImage.value) measurePreviewViewport()
  })
  previewResizeObserver.observe(body)
}

function handlePreviewImageLoad(event: Event) {
  const img = event.target as HTMLImageElement
  previewNatural.value = {
    width: img.naturalWidth || img.width || 1,
    height: img.naturalHeight || img.height || 1,
  }
  measurePreviewViewport()
}

function handlePreviewResize() {
  if (previewOpen.value && previewIsImage.value) measurePreviewViewport()
}

function presentPreview(file: AchievementAttachment, url: string, returnFocus: HTMLElement | null) {
  previewSourceFile.value = file
  previewName.value = file.fileName
  previewUrlValue.value = url
  previewIsImage.value = isImageAttachment(file)
  previewScale.value = 1
  previewImageFailed.value = false
  previewNatural.value = null
  previewViewport.value = { width: 0, height: 0 }
  previewReturnFocus.value = returnFocus
  previewOpen.value = true
  void nextTick(() => {
    measurePreviewViewport()
    observePreviewBody()
    previewCloseRef.value?.focus()
  })
}

/** 附件预览：优先用详情返回的临时预览地址，缺失时按 fileId 现取 */
async function handlePreview(file: AchievementAttachment) {
  if (previewingId.value || previewLoading.value) return
  previewError.value = ''
  const itemId = props.item?.id
  const token = ++previewRequestToken
  const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null

  if (!(isImageAttachment(file) || isPdfAttachment(file))) {
    previewError.value = '该附件暂不支持在线预览，请下载查看'
    return
  }

  const directUrl = file.previewUrl
  if (directUrl && isSafePreviewUrl(directUrl)) {
    presentPreview(file, directUrl, returnFocus)
    return
  }

  const numericId = Number(file.fileId)
  if (!/^[1-9]\d*$/.test(String(file.fileId).trim()) || !Number.isSafeInteger(numericId)) {
    previewError.value = '预览地址获取失败，请稍后重试'
    return
  }

  previewingId.value = file.fileId
  previewLoading.value = true
  try {
    const info = await previewFile(numericId)
    if (token !== previewRequestToken || props.item?.id !== itemId) return
    if (!info.canPreview || !info.previewUrl || !isSafePreviewUrl(info.previewUrl)) {
      previewError.value = '该附件暂不支持在线预览，请下载查看'
      return
    }
    presentPreview(file, info.previewUrl, returnFocus)
  } catch {
    if (token !== previewRequestToken || props.item?.id !== itemId) return
    previewError.value = '预览地址获取失败，请稍后重试'
  } finally {
    if (token === previewRequestToken) {
      previewingId.value = ''
      previewLoading.value = false
    }
  }
}

function closePreview() {
  previewRequestToken += 1
  disconnectPreviewObserver()
  const returnFocus = previewReturnFocus.value
  previewOpen.value = false
  previewLoading.value = false
  previewUrlValue.value = ''
  previewSourceFile.value = null
  previewScale.value = 1
  previewImageFailed.value = false
  previewNatural.value = null
  previewViewport.value = { width: 0, height: 0 }
  previewReturnFocus.value = null
  if (returnFocus?.isConnected) {
    void nextTick(() => returnFocus.focus())
  }
}

function zoomBy(delta: number) {
  const next = Math.min(PREVIEW_MAX_SCALE, Math.max(PREVIEW_MIN_SCALE, previewScale.value + delta))
  previewScale.value = Math.round(next * 100) / 100
}

function resetZoom() {
  previewScale.value = 1
}

async function retryPreview() {
  const file = previewSourceFile.value
  const rawId = file?.fileId == null ? '' : String(file.fileId).trim()
  const numericId = Number(rawId)
  if (
    !file ||
    previewLoading.value ||
    !/^[1-9]\d*$/.test(rawId) ||
    !Number.isSafeInteger(numericId)
  ) {
    return
  }
  const itemId = props.item?.id
  const token = ++previewRequestToken
  previewLoading.value = true
  try {
    const info = await previewFile(numericId)
    if (token !== previewRequestToken || props.item?.id !== itemId || !previewOpen.value) return
    if (!info.canPreview || !info.previewUrl || !isSafePreviewUrl(info.previewUrl)) {
      previewImageFailed.value = true
      return
    }
    previewUrlValue.value = info.previewUrl
    previewScale.value = 1
    previewNatural.value = null
    previewImageFailed.value = false
  } catch {
    if (token !== previewRequestToken || props.item?.id !== itemId) return
    previewImageFailed.value = true
  } finally {
    if (token === previewRequestToken) previewLoading.value = false
  }
}

/** 原图下载：先取短时效地址，再交给浏览器落盘；失败保持弹窗并给可重试提示 */
async function handleDownload(file: AchievementAttachment) {
  if (!props.item || downloadingId.value) return
  const itemId = props.item.id
  const token = ++downloadToken
  downloadingId.value = file.fileId
  downloadError.value = ''
  try {
    const ticket = await getAchievementFileDownload(itemId, file.fileId)
    if (token !== downloadToken || props.item?.id !== itemId) return
    downloadFromUrl(ticket.url, ticket.fileName || file.fileName)
  } catch {
    if (token !== downloadToken || props.item?.id !== itemId) return
    downloadError.value = '下载失败，请稍后重试'
  } finally {
    if (token === downloadToken) downloadingId.value = ''
  }
}

function focusables(): HTMLElement[] {
  const root = previewOpen.value ? previewRef.value : panelRef.value
  if (!root) return []
  return Array.from(
    root.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((element) => element.offsetParent !== null)
}

function onKeydown(event: KeyboardEvent) {
  if (!props.item) return
  if (event.key === 'Escape') {
    event.preventDefault()
    if (previewOpen.value) {
      closePreview()
    } else {
      emit('close')
    }
    return
  }
  if (event.key !== 'Tab') return

  const nodes = focusables()
  if (nodes.length === 0) {
    event.preventDefault()
    return
  }
  const first = nodes[0]
  const last = nodes[nodes.length - 1]
  const active = document.activeElement as HTMLElement | null
  const activeRoot = previewOpen.value ? previewRef.value : panelRef.value

  if (event.shiftKey && (active === first || !activeRoot?.contains(active))) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && (active === last || !activeRoot?.contains(active))) {
    event.preventDefault()
    first.focus()
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('resize', handlePreviewResize)
})

onBeforeUnmount(() => {
  previewRequestToken += 1
  downloadToken += 1
  disconnectPreviewObserver()
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('resize', handlePreviewResize)
  document.body.style.overflow = previousOverflow
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="item"
      class="aw-lightbox"
      role="dialog"
      aria-modal="true"
      :aria-labelledby="titleId"
      @click.self="emit('close')"
    >
      <div ref="panelRef" class="aw-lightbox__panel">
        <button
          ref="closeRef"
          type="button"
          class="aw-lightbox__close"
          aria-label="关闭"
          @click="emit('close')"
        >
          <X :size="14" />
        </button>

        <div
          class="aw-lightbox__stage"
          :class="{
            'aw-lightbox__stage--clickable': Boolean(primaryFile),
            'aw-lightbox__stage--loading': previewLoading,
          }"
          :role="primaryFile ? 'button' : undefined"
          :tabindex="primaryFile ? 0 : undefined"
          :title="primaryFile ? '点击预览证书' : undefined"
          @click="handleStageClick"
          @keydown.enter="handleStageClick"
          @keydown.space.prevent="handleStageClick"
        >
          <img
            v-if="stageImageUrl"
            class="aw-lightbox__image"
            :src="stageImageUrl"
            :alt="item.title"
            @error="handleStageImageError"
          />
          <div
            v-else
            class="stage-paper"
            :class="{ 'stage-paper--photo': item.category === 'practice' }"
          >
            <span class="stage-paper__kicker">{{ categoryText }}</span>
            <span class="stage-paper__title">
              <span class="stage-paper__title-main">{{ item.title }}</span>
              <span v-if="item.level" class="stage-paper__title-level">{{ item.level }}</span>
            </span>
            <span class="stage-paper__rule"></span>
            <span class="stage-paper__issuer">{{ coverIssuer }}</span>
            <span class="stage-paper__seal">{{ categoryText }}</span>
          </div>
          <span v-if="primaryFile" class="aw-lightbox__stage-hint" aria-hidden="true">
            <Eye :size="13" />
            点击查看大图
          </span>
        </div>

        <aside class="aw-lightbox__side">
          <div class="aw-lightbox__kicker">{{ categoryText }} · 归档材料</div>
          <h2 :id="titleId" class="aw-lightbox__title">{{ item.title }}</h2>

          <dl class="aw-lightbox__rows">
            <div class="lrow">
              <dt>级别</dt>
              <dd>{{ item.level || '—' }}</dd>
            </div>
            <div class="lrow">
              <dt>时间</dt>
              <dd>{{ formatEventDate(item.eventAt) || '—' }}</dd>
            </div>
            <div class="lrow">
              <dt>颁发 / 来源</dt>
              <dd>{{ item.issuer || '—' }}</dd>
            </div>
            <div class="lrow">
              <dt>证书编号</dt>
              <dd>{{ detail?.certificateNo || item.certificateNo || '—' }}</dd>
            </div>
            <div class="lrow">
              <dt>个人角色</dt>
              <dd>{{ detail?.participantRole || '—' }}</dd>
            </div>
            <div v-if="detail?.semester" class="lrow">
              <dt>学期</dt>
              <dd>{{ detail.semester.name }}</dd>
            </div>
            <div v-for="field in extraFields" :key="field.label" class="lrow">
              <dt>{{ field.label }}</dt>
              <dd>{{ field.value }}</dd>
            </div>
          </dl>

          <div v-if="loading" class="lb-status">详情加载中…</div>
          <div v-else-if="error" class="lb-status lb-status--error">
            <span>详情加载失败</span>
            <button type="button" @click="emit('retry')">重试</button>
          </div>

          <div v-if="detail" class="lb-files">
            <div class="lb-files__head">
              <span class="lb-files__title">附件</span>
              <span class="lb-files__privacy">证书含个人信息，请勿随意外传</span>
            </div>
            <p v-if="detail.attachments.length === 0" class="lb-files__empty">
              暂无证书原件，请先补充材料
            </p>
            <ul v-else class="lb-files__list">
              <li v-for="file in detail.attachments" :key="file.fileId" class="lb-file">
                <button
                  type="button"
                  class="lb-file__name"
                  :title="file.fileName"
                  @click="handlePreview(file)"
                >
                  {{ file.fileName }}
                </button>
                <div class="lb-file__actions">
                  <button
                    type="button"
                    class="lb-file__preview"
                    :disabled="previewLoading || downloadingId !== ''"
                    @click="handlePreview(file)"
                  >
                    <Eye :size="12" />
                    {{ previewingId === file.fileId ? '加载中' : '预览' }}
                  </button>
                  <button
                    type="button"
                    class="lb-file__download"
                    :disabled="downloadingId !== ''"
                    @click="handleDownload(file)"
                  >
                    <Download :size="12" />
                    {{ downloadingId === file.fileId ? '下载中' : '下载' }}
                  </button>
                </div>
              </li>
            </ul>
            <p v-if="previewError" class="lb-files__error">{{ previewError }}</p>
            <p v-if="downloadError" class="lb-files__error">{{ downloadError }}</p>
          </div>

          <div v-if="detail" class="aw-lightbox__actions">
            <button type="button" class="lb-btn" @click="emit('edit')">编辑证书信息</button>
            <button
              v-if="primaryFile"
              type="button"
              class="lb-btn lb-btn--primary"
              :disabled="downloadingId !== ''"
              @click="handleDownload(primaryFile)"
            >
              <Download :size="14" />
              {{ downloadingId === primaryFile.fileId ? '下载中…' : '下载证书' }}
            </button>
            <span v-else class="lb-files__empty">该成果暂无可下载的证书</span>
          </div>
        </aside>
      </div>

      <div
        v-if="previewOpen"
        ref="previewRef"
        class="aw-preview"
        role="dialog"
        aria-modal="true"
        :aria-label="`预览 ${previewName}`"
        @click.self="closePreview"
      >
        <div class="aw-preview__panel">
          <header class="aw-preview__head">
            <span class="aw-preview__title" :title="previewName">{{ previewName }}</span>
            <div class="aw-preview__tools">
              <template v-if="previewIsImage">
                <button
                  type="button"
                  class="aw-preview__tool"
                  aria-label="缩小"
                  title="缩小"
                  :disabled="previewScale <= PREVIEW_MIN_SCALE"
                  @click="zoomBy(-PREVIEW_SCALE_STEP)"
                >
                  <ZoomOut :size="15" />
                </button>
                <button type="button" class="aw-preview__scale" title="重置缩放" @click="resetZoom">
                  {{ previewScalePercent }}
                </button>
                <button
                  type="button"
                  class="aw-preview__tool"
                  aria-label="放大"
                  title="放大"
                  :disabled="previewScale >= PREVIEW_MAX_SCALE"
                  @click="zoomBy(PREVIEW_SCALE_STEP)"
                >
                  <ZoomIn :size="15" />
                </button>
                <span class="aw-preview__divider" aria-hidden="true"></span>
              </template>
              <a
                class="aw-preview__tool"
                :href="previewUrlValue"
                target="_blank"
                rel="noopener noreferrer"
                title="在新窗口打开原文件"
                aria-label="在新窗口打开原文件"
              >
                <ExternalLink :size="15" />
              </a>
              <button
                ref="previewCloseRef"
                type="button"
                class="aw-preview__close"
                aria-label="关闭预览"
                @click="closePreview"
              >
                <X :size="14" />
              </button>
            </div>
          </header>
          <div
            ref="previewBodyRef"
            class="aw-preview__body"
            :class="{ 'aw-preview__body--image': previewIsImage }"
          >
            <template v-if="previewIsImage">
              <img
                v-if="!previewImageFailed"
                class="aw-preview__image"
                :class="{ 'is-ready': Boolean(previewImageDisplaySize) }"
                :src="previewUrlValue"
                :alt="previewName"
                :style="previewImageStyle"
                @load="handlePreviewImageLoad"
                @error="previewImageFailed = true"
              />
              <div v-else class="aw-preview__error" role="alert">
                <p>图片加载失败，预览链接可能已过期</p>
                <div class="aw-preview__error-actions">
                  <button
                    v-if="previewCanRetry"
                    type="button"
                    :disabled="previewLoading"
                    @click="retryPreview"
                  >
                    {{ previewLoading ? '刷新中…' : '重新获取预览' }}
                  </button>
                  <a :href="previewUrlValue" target="_blank" rel="noopener noreferrer">
                    在新窗口打开
                  </a>
                </div>
              </div>
            </template>
            <iframe v-else :src="previewUrlValue" :title="previewName"></iframe>
            <div
              v-if="previewIsImage && !previewImageFailed && !previewImageDisplaySize"
              class="aw-preview__loading"
            >
              正在加载图片…
            </div>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped lang="scss" src="./achievement-lightbox.scss"></style>
