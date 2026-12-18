// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, reactive } from 'vue'

const api = vi.hoisted(() => ({
  createDraft: vi.fn(),
  autosaveApplication: vi.fn(),
  autosaveAward: vi.fn(),
  buildContractPayload: vi.fn(),
}))

vi.mock('@/shared/api/submission', () => ({
  activityCategoryOf: () => 'archive',
  buildContractPayload: api.buildContractPayload,
  createDraft: api.createDraft,
}))
vi.mock('@/shared/api/applications', () => ({ autosaveApplication: api.autosaveApplication }))
vi.mock('@/shared/api/awards', () => ({ autosaveAward: api.autosaveAward }))

const { useFormDraft } = await import('@/shared/composables/useFormDraft')

/** 当前用户（id=2）命名空间下的竞赛草稿键 */
const DRAFT_KEY = 'form_draft_competition::u2'

let app: ReturnType<typeof createApp> | undefined

/**
 * 通过真实组件挂载获取 setup 上下文（onMounted/watch 才能正常工作）。
 * 表单用普通对象即可：本测试只手动调用 saveNow，不依赖深层 watch 的防抖。
 */
function mountDraft(form: Record<string, unknown>, extras?: Record<string, unknown>) {
  let draft!: ReturnType<typeof useFormDraft>
  app = createApp({
    setup() {
      draft = useFormDraft('competition', form, {
        enableBackend: true,
        enableLeaveGuard: false,
        autoRestore: false,
        type: 'competition',
        minDraftFields: ['competitionName'],
        extras,
      })
      return () => h('div')
    },
  })
  app.mount(document.createElement('div'))
  return draft
}

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('user_info_cache', JSON.stringify({ id: 2 }))
  api.createDraft.mockReset()
  api.autosaveApplication.mockReset()
  api.autosaveAward.mockReset()
  api.buildContractPayload.mockReset().mockResolvedValue({})
  app = undefined
})

describe('useFormDraft 保存草稿与后端联动', () => {
  it('首次保存建后端草稿成功后删除本地副本，表单记录后端 id', async () => {
    api.createDraft.mockResolvedValue(12)
    const form: Record<string, unknown> = { competitionName: '草稿杯' }
    const draft = mountDraft(form)

    const saved = await draft.saveNow()

    expect(saved).toBe(true)
    expect(api.createDraft).toHaveBeenCalledWith(
      'competition',
      expect.objectContaining({ competitionName: '草稿杯' }),
    )
    expect(form.archiveId).toBe(12)
    // 后端已有该草稿，本地副本删除后列表不会出现「本地 + 后端」两行
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull()
    app?.unmount()
  })

  it('建后端草稿失败时保留本地草稿，并返回未同步后端', async () => {
    api.createDraft.mockRejectedValue(new Error('boom'))
    const form: Record<string, unknown> = { competitionName: '草稿杯' }
    const draft = mountDraft(form)

    const saved = await draft.saveNow()

    expect(saved).toBe(false)
    expect(form.archiveId).toBeUndefined()
    const raw = JSON.parse(localStorage.getItem(DRAFT_KEY) as string)
    expect(raw.competitionName).toBe('草稿杯')
    expect(raw.__backendId).toBeUndefined()
    app?.unmount()
  })

  it('必填字段不齐时不调建草稿接口，仅本地保存', async () => {
    const form: Record<string, unknown> = { school: '某学院' }
    const draft = mountDraft(form)

    const saved = await draft.saveNow()

    expect(saved).toBe(false)
    expect(api.createDraft).not.toHaveBeenCalled()
    expect(JSON.parse(localStorage.getItem(DRAFT_KEY) as string).school).toBe('某学院')
    app?.unmount()
  })

  it('已有后端 id 时走 autosave，成功后删除本地副本', async () => {
    api.autosaveApplication.mockResolvedValue(undefined)
    const form: Record<string, unknown> = { competitionName: '草稿杯', archiveId: 5 }
    const draft = mountDraft(form)

    const saved = await draft.saveNow()

    expect(saved).toBe(true)
    expect(api.createDraft).not.toHaveBeenCalled()
    expect(api.autosaveApplication).toHaveBeenCalledWith(5, expect.anything())
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull()
    app?.unmount()
  })

  it('autosave 失败时保留本地副本并记录关联的后端 id', async () => {
    api.autosaveApplication.mockRejectedValue(new Error('boom'))
    const form: Record<string, unknown> = { competitionName: '草稿杯', archiveId: 5 }
    const draft = mountDraft(form)

    const saved = await draft.saveNow()

    expect(saved).toBe(false)
    const raw = JSON.parse(localStorage.getItem(DRAFT_KEY) as string)
    expect(raw.competitionName).toBe('草稿杯')
    // 列表据此识别本地草稿与后端记录为同一份，避免重复展示
    expect(raw.__backendId).toBe(5)
    app?.unmount()
  })

  it('本地 setItem 失败时返回 failed，即使后端也失败也不伪装成已保存', async () => {
    api.createDraft.mockRejectedValue(new Error('backend down'))
    const form: Record<string, unknown> = { competitionName: '草稿杯' }
    const draft = mountDraft(form)
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded')
    })

    try {
      const result = await draft.saveNowWithStatus()

      expect(result).toEqual({ backendSaved: false, localStatus: 'failed' })
      // 旧 API 仍保持 boolean，兼容既有调用方。
      await expect(draft.saveNow()).resolves.toBe(false)
    } finally {
      setItem.mockRestore()
      app?.unmount()
    }
  })

  it('空表单返回 empty，不写 localStorage，也不请求建草稿', async () => {
    const form: Record<string, unknown> = { competitionName: '' }
    const draft = mountDraft(form)

    const result = await draft.saveNowWithStatus()

    expect(result).toEqual({ backendSaved: false, localStatus: 'empty' })
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull()
    expect(api.createDraft).not.toHaveBeenCalled()
    app?.unmount()
  })

  it('只有后端记录 id、没有可见内容时同样视为空表单，不发 autosave', async () => {
    const form: Record<string, unknown> = { competitionName: '', archiveId: 55 }
    const draft = mountDraft(form)

    const result = await draft.saveNowWithStatus()

    expect(result).toEqual({ backendSaved: false, localStatus: 'empty' })
    expect(api.autosaveApplication).not.toHaveBeenCalled()
    expect(api.createDraft).not.toHaveBeenCalled()
    app?.unmount()
  })

  it('flushForSubmit 等待在途及已排队保存完成，使随后提交能读到后端草稿 id', async () => {
    let resolveCreate!: (id: number) => void
    api.createDraft.mockReturnValue(
      new Promise<number>((resolve) => {
        resolveCreate = resolve
      }),
    )
    api.autosaveApplication.mockResolvedValue(undefined)
    const form: Record<string, unknown> = { competitionName: '草稿杯' }
    const draft = mountDraft(form)

    const first = draft.saveNow()
    const queued = draft.saveNow()
    let flushed = false
    const flushing = draft.flushForSubmit().then(() => {
      flushed = true
    })
    await Promise.resolve()
    expect(flushed).toBe(false)

    resolveCreate(41)
    await flushing
    await Promise.all([first, queued])

    expect(flushed).toBe(true)
    expect(form.archiveId).toBe(41)
    expect(api.createDraft).toHaveBeenCalledTimes(1)
    expect(api.autosaveApplication).toHaveBeenCalledTimes(1)
    app?.unmount()
  })

  it('并发保存只建一次草稿，在途请求结束后的最新内容合并为 autosave', async () => {
    let resolveCreate!: (id: number) => void
    api.createDraft.mockReturnValue(
      new Promise<number>((resolve) => {
        resolveCreate = resolve
      }),
    )
    api.autosaveApplication.mockResolvedValue(undefined)
    const form: Record<string, unknown> = { competitionName: '草稿杯' }
    const draft = mountDraft(form)

    // 连点/慢网：第一次 createDraft 未返回时再次保存，不得重复 POST 建草稿
    const first = draft.saveNow()
    const second = draft.saveNow()
    expect(api.createDraft).toHaveBeenCalledTimes(1)

    resolveCreate(33)
    await Promise.all([first, second])

    expect(api.createDraft).toHaveBeenCalledTimes(1)
    expect(api.autosaveApplication).toHaveBeenCalledTimes(1)
    expect(form.archiveId).toBe(33)
    app?.unmount()
  })
})

describe('useFormDraft 扩展字段（本人角色等）', () => {
  function extras() {
    return reactive({
      role: 'individual',
      certNumber: 'C-2026-001',
      issuingAuthority: '',
      acquisitionDate: '',
      validityPeriod: '',
    })
  }

  it('首次保存草稿时扩展字段并入建草稿请求体', async () => {
    api.createDraft.mockResolvedValue(21)
    const form: Record<string, unknown> = { competitionName: '草稿杯' }
    const draft = mountDraft(form, extras())

    const saved = await draft.saveNow()

    expect(saved).toBe(true)
    expect(api.createDraft).toHaveBeenCalledWith(
      'competition',
      expect.objectContaining({
        competitionName: '草稿杯',
        role: 'individual',
        certNumber: 'C-2026-001',
      }),
    )
    app?.unmount()
  })

  it('已有后端 id 时扩展字段并入 autosave 请求体', async () => {
    api.autosaveApplication.mockResolvedValue(undefined)
    const form: Record<string, unknown> = { competitionName: '草稿杯', archiveId: 5 }
    const draft = mountDraft(form, extras())

    await draft.saveNow()

    expect(api.buildContractPayload).toHaveBeenCalledWith(
      'competition',
      expect.objectContaining({ role: 'individual', certNumber: 'C-2026-001', isDraft: 1 }),
    )
    app?.unmount()
  })

  it('后端保存失败时扩展字段写入本地快照，编辑回填不丢', async () => {
    api.createDraft.mockRejectedValue(new Error('boom'))
    const form: Record<string, unknown> = { competitionName: '草稿杯' }
    const draft = mountDraft(form, extras())

    const saved = await draft.saveNow()

    expect(saved).toBe(false)
    const raw = JSON.parse(localStorage.getItem(DRAFT_KEY) as string)
    expect(raw.role).toBe('individual')
    expect(raw.certNumber).toBe('C-2026-001')
    app?.unmount()
  })
})
