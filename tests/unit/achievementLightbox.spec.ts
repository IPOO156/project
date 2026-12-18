// @vitest-environment jsdom
import type { AchievementDetail, AchievementListItem } from '@/shared/api/achievements'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive } from 'vue'
import AchievementLightbox from '@/views/school/achievements/components/AchievementLightbox.vue'

const api = vi.hoisted(() => ({
  getAchievementFileDownload: vi.fn(),
  previewFile: vi.fn(),
  downloadFromUrl: vi.fn(),
}))

vi.mock('@/shared/api/achievements', () => ({
  getAchievementFileDownload: api.getAchievementFileDownload,
}))
vi.mock('@/shared/api/common', () => ({
  previewFile: api.previewFile,
}))
vi.mock('@/shared/utils/download', () => ({
  downloadFromUrl: api.downloadFromUrl,
}))

const item: AchievementListItem = {
  id: '1',
  title: '2025-2026三好学生',
  category: 'honor',
  categoryLabel: '荣誉',
  level: '校级',
  issuer: '成都东软学院',
  certificateNo: 'E260002034',
  eventAt: '2025-12-17',
  thumbnailUrl: 'https://example.com/thumb.jpg',
  fileCount: 1,
  updatedAt: '2025-12-18 10:00:00',
}

function detail(over: Partial<AchievementDetail> = {}): AchievementDetail {
  return {
    id: '1',
    title: item.title,
    category: 'honor',
    categoryLabel: '荣誉',
    level: '校级',
    issuer: '成都东软学院',
    certificateNo: 'E260002034',
    participantRole: '独立完成',
    eventAt: '2025-12-17',
    semester: null,
    evidenceFileIds: [11],
    extra: {},
    attachments: [
      {
        fileId: '11',
        fileName: 'cert.jpg',
        mimeType: 'image/jpeg',
        size: 1000,
        url: 'https://example.com/cert.jpg',
        previewUrl: 'https://example.com/preview.jpg',
        uploadedAt: '2025-12-18 10:00:00',
        isPrimary: true,
        sortOrder: 0,
      },
    ],
    fields: [],
    updatedAt: '2025-12-18 10:00:00',
    ...over,
  }
}

let app: ReturnType<typeof createApp> | null = null
let host: HTMLDivElement | null = null
const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
const originalClientHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')
const originalOffsetParent = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetParent')

async function mountLightbox(targetItem = item, targetDetail: AchievementDetail | null = detail()) {
  host = document.createElement('div')
  document.body.appendChild(host)
  app = createApp({
    render: () =>
      h(AchievementLightbox, {
        item: targetItem,
        detail: targetDetail,
        loading: false,
        error: false,
      }),
  })
  app.mount(host)
  await nextTick()
}

async function openPreview() {
  const stage = document.querySelector<HTMLElement>('.aw-lightbox__stage')
  if (!stage) throw new Error('stage not found')
  stage.click()
  await nextTick()
  await nextTick()
}

beforeEach(() => {
  api.getAchievementFileDownload.mockReset()
  api.previewFile.mockReset()
  api.downloadFromUrl.mockReset()
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get: () => 800,
  })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
    configurable: true,
    get: () => 500,
  })
  Object.defineProperty(HTMLElement.prototype, 'offsetParent', {
    configurable: true,
    get(this: HTMLElement) {
      return this.parentElement
    },
  })
})

afterEach(() => {
  app?.unmount()
  host?.remove()
  app = null
  host = null
  if (originalClientWidth)
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth)
  else delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientWidth
  if (originalClientHeight)
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', originalClientHeight)
  else delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientHeight
  if (originalOffsetParent)
    Object.defineProperty(HTMLElement.prototype, 'offsetParent', originalOffsetParent)
  else delete (HTMLElement.prototype as unknown as Record<string, unknown>).offsetParent
  vi.restoreAllMocks()
})

describe('achievementLightbox 预览交互', () => {
  it('图片加载前显示加载态，加载后可缩放并受上下限约束', async () => {
    await mountLightbox()
    await openPreview()

    expect(document.querySelector('.aw-preview')).not.toBeNull()
    expect(document.querySelector('.aw-preview__loading')?.textContent).toContain('正在加载图片')

    const img = document.querySelector<HTMLImageElement>('.aw-preview__image')
    if (!img) throw new Error('preview image not found')
    Object.defineProperty(img, 'naturalWidth', { configurable: true, value: 800 })
    Object.defineProperty(img, 'naturalHeight', { configurable: true, value: 520 })
    img.dispatchEvent(new Event('load'))
    await nextTick()

    expect(document.querySelector('.aw-preview__loading')).toBeNull()
    const widthAt100 = Number.parseFloat(img.style.width)
    expect(widthAt100).toBeGreaterThan(0)

    const zoomIn = document.querySelector<HTMLButtonElement>('button[aria-label="放大"]')
    const zoomOut = document.querySelector<HTMLButtonElement>('button[aria-label="缩小"]')
    if (!zoomIn || !zoomOut) throw new Error('zoom controls not found')

    zoomIn.click()
    await nextTick()
    expect(document.querySelector('.aw-preview__scale')?.textContent).toContain('125%')
    expect(Number.parseFloat(img.style.width)).toBeGreaterThan(widthAt100)

    for (let i = 0; i < 10; i += 1) zoomIn.click()
    await nextTick()
    expect(document.querySelector('.aw-preview__scale')?.textContent).toContain('300%')
    expect(zoomIn.disabled).toBe(true)

    for (let i = 0; i < 20; i += 1) zoomOut.click()
    await nextTick()
    expect(document.querySelector('.aw-preview__scale')?.textContent).toContain('50%')
    expect(zoomOut.disabled).toBe(true)
  })

  it('预览焦点陷阱在预览层内部按顺序遍历', async () => {
    await mountLightbox()
    await openPreview()

    const preview = document.querySelector<HTMLElement>('.aw-preview')
    const buttons = Array.from(
      preview?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href]') ?? [],
    )
    expect(buttons.length).toBeGreaterThan(2)
    const middle = buttons[1]
    middle.focus()

    const tabEvent = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    window.dispatchEvent(tabEvent)
    expect(tabEvent.defaultPrevented).toBe(false)

    const last = buttons[buttons.length - 1]
    last.focus()
    const wrapEvent = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    window.dispatchEvent(wrapEvent)
    expect(wrapEvent.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(buttons[0])
  })

  it('左侧高清图加载失败时回退缩略图', async () => {
    await mountLightbox()
    const stageImg = document.querySelector<HTMLImageElement>('.aw-lightbox__image')
    expect(stageImg?.getAttribute('src')).toBe('https://example.com/preview.jpg')

    stageImg?.dispatchEvent(new Event('error'))
    await nextTick()
    const fallbackImg = document.querySelector<HTMLImageElement>('.aw-lightbox__image')
    expect(fallbackImg?.getAttribute('src')).toBe('https://example.com/thumb.jpg')
  })

  it('切换条目后，未完成的旧预览请求不会重新弹出预览层', async () => {
    const deferredPreview: {
      resolve?: (value: { canPreview: boolean; previewUrl: string }) => void
    } = {}
    api.previewFile.mockImplementation(
      () =>
        new Promise((resolve) => {
          deferredPreview.resolve = resolve
        }),
    )
    const state = reactive<{
      item: AchievementListItem | null
      detail: AchievementDetail | null
    }>({
      item: { ...item, id: '1' },
      detail: detail({
        attachments: [
          {
            fileId: '99',
            fileName: 'cert.jpg',
            mimeType: 'image/jpeg',
            size: 1000,
            url: 'https://example.com/cert.jpg',
            previewUrl: null,
            uploadedAt: '2025-12-18 10:00:00',
            isPrimary: true,
            sortOrder: 0,
          },
        ],
      }),
    })
    host = document.createElement('div')
    document.body.appendChild(host)
    app = createApp({
      render: () =>
        h(AchievementLightbox, {
          item: state.item,
          detail: state.detail,
          loading: false,
          error: false,
        }),
    })
    app.mount(host)
    await nextTick()

    const previewBtn = document.querySelector<HTMLButtonElement>('.lb-file__preview')
    if (!previewBtn) throw new Error('preview button not found')
    previewBtn.click()
    await nextTick()
    expect(api.previewFile).toHaveBeenCalledWith(99)

    state.item = { ...item, id: '2', title: '新条目' }
    state.detail = null
    await nextTick()
    deferredPreview.resolve?.({ canPreview: true, previewUrl: 'https://example.com/stale.jpg' })
    await Promise.resolve()
    await nextTick()
    await nextTick()

    expect(document.querySelector('.aw-preview')).toBeNull()
  })

  it('图片已加载但容器暂无尺寸时保持加载态，尺寸恢复后再展示', async () => {
    await mountLightbox()
    await openPreview()
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      get: () => 0,
    })
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
      configurable: true,
      get: () => 0,
    })

    const img = document.querySelector<HTMLImageElement>('.aw-preview__image')
    if (!img) throw new Error('preview image not found')
    Object.defineProperty(img, 'naturalWidth', { configurable: true, value: 800 })
    Object.defineProperty(img, 'naturalHeight', { configurable: true, value: 520 })
    img.dispatchEvent(new Event('load'))
    await nextTick()
    expect(document.querySelector('.aw-preview__loading')).not.toBeNull()

    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      get: () => 800,
    })
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
      configurable: true,
      get: () => 500,
    })
    window.dispatchEvent(new Event('resize'))
    await nextTick()
    expect(document.querySelector('.aw-preview__loading')).toBeNull()
    expect(document.querySelector('.aw-preview__image')?.classList.contains('is-ready')).toBe(true)
  })

  it('预览失败后重试成功会清除错误态并展示新图', async () => {
    api.previewFile
      .mockResolvedValueOnce({ canPreview: true, previewUrl: 'https://example.com/old.jpg' })
      .mockResolvedValueOnce({ canPreview: true, previewUrl: 'https://example.com/new.jpg' })
    const customDetail = detail({
      attachments: [
        {
          fileId: '99',
          fileName: 'cert.jpg',
          mimeType: 'image/jpeg',
          size: 1000,
          url: 'https://example.com/cert.jpg',
          previewUrl: null,
          uploadedAt: '2025-12-18 10:00:00',
          isPrimary: false,
          sortOrder: 0,
        },
      ],
    })
    await mountLightbox(item, customDetail)

    const previewBtn = document.querySelector<HTMLButtonElement>('.lb-file__preview')
    if (!previewBtn) throw new Error('preview button not found')
    previewBtn.click()
    await Promise.resolve()
    await nextTick()
    await nextTick()
    expect(document.querySelector('.aw-preview__image')?.getAttribute('src')).toBe(
      'https://example.com/old.jpg',
    )

    document.querySelector('.aw-preview__image')?.dispatchEvent(new Event('error'))
    await nextTick()
    const retryBtn = document.querySelector<HTMLButtonElement>('.aw-preview__error-actions button')
    if (!retryBtn) throw new Error('retry button not found')
    retryBtn.click()
    await Promise.resolve()
    await nextTick()
    await nextTick()

    expect(document.querySelector('.aw-preview__error')).toBeNull()
    expect(document.querySelector('.aw-preview__image')?.getAttribute('src')).toBe(
      'https://example.com/new.jpg',
    )
  })

  it('拒绝不安全的预览地址', async () => {
    const unsafeDetail = detail({
      attachments: [
        {
          fileId: 'abc',
          fileName: 'cert.jpg',
          mimeType: 'image/jpeg',
          size: 1000,
          url: 'javascript:alert(1)',
          previewUrl: 'javascript:alert(1)',
          uploadedAt: '2025-12-18 10:00:00',
          isPrimary: true,
          sortOrder: 0,
        },
      ],
    })
    await mountLightbox(item, unsafeDetail)

    const previewBtn = document.querySelector<HTMLButtonElement>('.lb-file__preview')
    if (!previewBtn) throw new Error('preview button not found')
    previewBtn.click()
    await nextTick()

    expect(document.querySelector('.aw-preview')).toBeNull()
    expect(api.previewFile).not.toHaveBeenCalled()
    expect(document.body.textContent).toContain('预览地址获取失败')
  })

  it('切换条目后旧下载请求不会污染新条目状态', async () => {
    const deferredDownload: { resolve?: (value: { url: string; fileName?: string }) => void } = {}
    api.getAchievementFileDownload.mockImplementation(
      () =>
        new Promise((resolve) => {
          deferredDownload.resolve = resolve
        }),
    )
    const state = reactive<{
      item: AchievementListItem | null
      detail: AchievementDetail | null
    }>({
      item: { ...item, id: '1' },
      detail: detail({
        attachments: [
          {
            fileId: '11',
            fileName: 'cert.jpg',
            mimeType: 'image/jpeg',
            size: 1000,
            url: 'https://example.com/cert.jpg',
            previewUrl: 'https://example.com/preview.jpg',
            uploadedAt: '2025-12-18 10:00:00',
            isPrimary: true,
            sortOrder: 0,
          },
        ],
      }),
    })
    host = document.createElement('div')
    document.body.appendChild(host)
    app = createApp({
      render: () =>
        h(AchievementLightbox, {
          item: state.item,
          detail: state.detail,
          loading: false,
          error: false,
        }),
    })
    app.mount(host)
    await nextTick()

    const downloadBtn = document.querySelector<HTMLButtonElement>('.lb-btn--primary')
    if (!downloadBtn) throw new Error('download button not found')
    downloadBtn.click()
    await nextTick()
    expect(api.getAchievementFileDownload).toHaveBeenCalledWith('1', '11')

    state.item = { ...item, id: '2', title: '新条目' }
    state.detail = null
    await nextTick()
    deferredDownload.resolve?.({ url: 'https://example.com/file.jpg', fileName: 'cert.jpg' })
    await Promise.resolve()
    await nextTick()

    expect(api.downloadFromUrl).not.toHaveBeenCalled()
  })
})
