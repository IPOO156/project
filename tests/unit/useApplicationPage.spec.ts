// @vitest-environment jsdom
import type { FormRecord } from '@/shared/composables/useFormRecords'
import { ElMessageBox } from 'element-plus'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h } from 'vue'
import { useApplicationPage } from '@/shared/composables/useApplicationPage'

const mocks = vi.hoisted(() => ({
  getActivities: vi.fn(),
  getActivityDetail: vi.fn(),
  deleteActivity: vi.fn(),
  withdrawActivity: vi.fn(),
  getProfileInfo: vi.fn(),
  submitApplication: vi.fn(),
  mapDetailToForm: vi.fn(),
  checkDuplicateBeforeSubmit: vi.fn(),
  clearDraft: vi.fn(),
  saveNow: vi.fn(),
  saveNowWithStatus: vi.fn(),
  flushForSubmit: vi.fn(),
  resumeAutosave: vi.fn(),
  setRecordId: vi.fn(),
  warning: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  routerReplace: vi.fn(),
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    warning: mocks.warning,
    success: mocks.success,
    error: mocks.error,
  },
  ElMessageBox: { confirm: vi.fn(), prompt: vi.fn() },
}))
vi.mock('vue-router', () => ({
  useRoute: () => ({ query: {} }),
  useRouter: () => ({ replace: mocks.routerReplace }),
}))
vi.mock('@/shared/api/activities', () => ({
  getActivities: mocks.getActivities,
  getActivityDetail: mocks.getActivityDetail,
  deleteActivity: mocks.deleteActivity,
  withdrawActivity: mocks.withdrawActivity,
}))
vi.mock('@/shared/api/student', () => ({ getProfileInfo: mocks.getProfileInfo }))
vi.mock('@/shared/api/applications', () => ({ correctApplication: vi.fn() }))
vi.mock('@/shared/api/submission', () => ({
  activityCategoryOf: () => 'archive',
  deriveRecordTitle: (data: Record<string, unknown>) => String(data.name ?? ''),
  mapDetailToForm: mocks.mapDetailToForm,
  submitApplication: mocks.submitApplication,
  ARCHIVE_TYPE_ALIASES: { competition: ['academic_competition'] },
  STATUS_MAP: { 0: 'draft', 1: 'pending' },
}))
vi.mock('@/shared/composables/useDuplicateCheck', () => ({
  checkDuplicateBeforeSubmit: mocks.checkDuplicateBeforeSubmit,
}))
vi.mock('@/shared/composables/useFormDraft', () => ({
  useFormDraft: () => ({
    clearDraft: mocks.clearDraft,
    saveNow: mocks.saveNow,
    saveNowWithStatus: mocks.saveNowWithStatus,
    flushForSubmit: mocks.flushForSubmit,
    resumeAutosave: mocks.resumeAutosave,
    setRecordId: mocks.setRecordId,
  }),
}))

type Page = ReturnType<typeof useApplicationPage<Record<string, unknown>>>

let app: ReturnType<typeof createApp> | undefined
let page: Page

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: Error) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function record(id: string): FormRecord {
  return {
    id,
    type: 'competition',
    typeLabel: '学科竞赛',
    title: `记录 ${id}`,
    submitDate: '',
    semester: '',
  }
}

async function flushPromises() {
  await Promise.resolve()
  await Promise.resolve()
  await Promise.resolve()
}

function mountPage(
  emptyForm: () => Record<string, unknown> = () => ({
    name: '',
    semester: '',
    proofMaterials: [],
  }),
  requiredFields: { key: string; label: string }[] = [],
  applicationType = 'competition',
) {
  app = createApp({
    setup() {
      page = useApplicationPage(
        applicationType,
        '学科竞赛',
        emptyForm,
        'competition',
        requiredFields,
      )
      return () => h('div')
    },
  })
  app.mount(document.createElement('div'))
  return page
}

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  mocks.getActivities.mockReset().mockResolvedValue({ total: 0, list: [] })
  mocks.getActivityDetail.mockReset()
  mocks.deleteActivity.mockReset()
  mocks.withdrawActivity.mockReset()
  mocks.getProfileInfo.mockReset()
  mocks.submitApplication.mockReset().mockResolvedValue({})
  mocks.mapDetailToForm.mockReset().mockImplementation((_type, detail) => {
    return (detail as { form?: Record<string, unknown> }).form ?? {}
  })
  mocks.checkDuplicateBeforeSubmit.mockReset().mockResolvedValue(true)
  mocks.clearDraft.mockReset().mockResolvedValue(undefined)
  mocks.saveNow.mockReset().mockResolvedValue(true)
  mocks.saveNowWithStatus.mockReset().mockResolvedValue({
    backendSaved: true,
    localStatus: 'saved',
  })
  mocks.flushForSubmit.mockReset().mockResolvedValue(undefined)
  mocks.resumeAutosave.mockReset()
  mocks.setRecordId.mockReset()
  mocks.warning.mockReset()
  mocks.success.mockReset()
  mocks.error.mockReset()
  mocks.routerReplace.mockReset().mockResolvedValue(undefined)
})

afterEach(() => {
  app?.unmount()
  app = undefined
  vi.clearAllTimers()
  vi.useRealTimers()
})

describe('useApplicationPage 编辑详情竞态', () => {
  it('慢响应 A 晚于 B 返回时不得覆盖 B 的表单和编辑目标', async () => {
    const first = deferred<Record<string, unknown>>()
    const second = deferred<Record<string, unknown>>()
    mocks.getActivityDetail.mockImplementation((id: number) => {
      return id === 1 ? first.promise : second.promise
    })
    mountPage()

    const editA = page.handleEditClick(record('1'))
    const editB = page.handleEditClick(record('2'))
    second.resolve({ form: { name: 'B 的内容' } })
    await editB
    expect(page.editingId.value).toBe('2')
    expect(page.form.name).toBe('B 的内容')

    first.resolve({ form: { name: 'A 的过期内容' } })
    await editA

    expect(page.editingId.value).toBe('2')
    expect(page.form.name).toBe('B 的内容')
    expect(mocks.warning).not.toHaveBeenCalled()
  })

  it('取消后晚到的编辑响应不得重新回填或进入编辑态', async () => {
    const detail = deferred<Record<string, unknown>>()
    mocks.getActivityDetail.mockReturnValue(detail.promise)
    mountPage()

    const editing = page.handleEditClick(record('1'))
    page.handleCancel()
    detail.resolve({ form: { name: '取消后才到的内容' } })
    await editing

    expect(page.editingId.value).toBeNull()
    expect(page.form.name).toBe('')
  })

  it('旧编辑请求失败时不显示当前操作的警告', async () => {
    const first = deferred<Record<string, unknown>>()
    mocks.getActivityDetail.mockImplementationOnce(() => first.promise)
    mountPage()

    const editingA = page.handleEditClick(record('1'))
    page.handleEditClick(record('2'))
    // 第二次请求未单独 mock，返回 undefined 并立即完成。
    await flushPromises()
    mocks.warning.mockClear()

    first.reject(new Error('旧请求失败'))
    await editingA

    expect(mocks.warning).not.toHaveBeenCalled()
  })
})

describe('useApplicationPage 提交前附件校验', () => {
  function mountWithProof(proofMaterials: unknown[]) {
    mountPage(
      () => ({ name: '竞赛', semester: '', proofMaterials }),
      [{ key: 'name', label: '名称' }],
    )
  }

  it('uploading 文件阻止提交并明确提示，不进入查重', async () => {
    mountWithProof([{ name: '证书.pdf', status: 'uploading' }])

    await page.handleSubmit()

    expect(mocks.warning).toHaveBeenCalledWith(expect.stringContaining('附件仍在上传'))
    expect(mocks.checkDuplicateBeforeSubmit).not.toHaveBeenCalled()
    expect(mocks.submitApplication).not.toHaveBeenCalled()
  })

  it('失败或没有有效 fileId 的文件阻止提交', async () => {
    mountWithProof([{ name: '失败.pdf', status: 'fail' }])
    await page.handleSubmit()
    expect(mocks.warning).toHaveBeenCalledWith(expect.stringContaining('上传失败'))

    mocks.warning.mockClear()
    page.form.proofMaterials = [{ name: '无 id.pdf', status: 'success' }]
    await page.handleSubmit()
    expect(mocks.warning).toHaveBeenCalledWith(expect.stringContaining('有效文件 id'))
    expect(mocks.checkDuplicateBeforeSubmit).not.toHaveBeenCalled()
  })

  it('已有 response.fileId 的编辑回显可正常提交', async () => {
    mountWithProof([{ name: '旧附件.pdf', status: 'success', response: { data: { id: 31 } } }])

    await page.handleSubmit()

    expect(mocks.submitApplication).toHaveBeenCalledTimes(1)
  })
})

describe('useApplicationPage 草稿保存与正式提交', () => {
  it('正式提交先暂停并等待草稿保存，再重新读取 archiveId 作为 recordId', async () => {
    const flush = deferred<void>()
    mocks.flushForSubmit.mockReturnValue(flush.promise)
    mountPage(
      () => ({ name: '竞赛', semester: '', proofMaterials: [{ fileId: 9 }] }),
      [{ key: 'name', label: '名称' }],
    )

    const submitting = page.handleSubmit()
    await flushPromises()
    expect(mocks.checkDuplicateBeforeSubmit).toHaveBeenCalledTimes(1)
    expect(mocks.submitApplication).not.toHaveBeenCalled()

    // 模拟在途 createDraft 在 flush 期间回填 id；doSubmit 必须在 await 之后重新读取。
    page.form.archiveId = 77
    flush.resolve()
    await submitting

    expect(mocks.flushForSubmit).toHaveBeenCalledTimes(1)
    expect(mocks.submitApplication).toHaveBeenCalledWith(
      expect.objectContaining({ archiveId: 77, recordId: 77 }),
    )
    expect(mocks.resumeAutosave).toHaveBeenCalledTimes(1)
  })

  it('后端与本地均保存失败时提示错误，且不 reset/cancel；saveNow 布尔调用仍可用', async () => {
    mocks.saveNowWithStatus.mockResolvedValue({
      backendSaved: false,
      localStatus: 'failed',
    })
    mocks.saveNow.mockResolvedValue(false)
    mountPage(() => ({ name: '仍需保留的输入', semester: '', proofMaterials: [] }))

    await page.handleEditClick(record('1'))
    mocks.getActivityDetail.mockResolvedValue(undefined)
    await page.handleSaveDraft()

    expect(mocks.error).toHaveBeenCalledWith(expect.stringContaining('本地存储均不可用'))
    expect(mocks.success).not.toHaveBeenCalled()
    expect(page.form.name).toBe('仍需保留的输入')
    expect(page.editingId.value).toBe('1')
  })

  it('后端失败但本地成功时仍提示本地保存，并按原交互重置/退出编辑', async () => {
    mocks.saveNowWithStatus.mockResolvedValue({
      backendSaved: false,
      localStatus: 'saved',
    })
    mountPage()
    page.form.name = '本地草稿'

    await page.handleSaveDraft()

    expect(mocks.success).toHaveBeenCalledWith('草稿已保存到本地')
    expect(page.editingId.value).toBeNull()
    expect(page.currentStatus.value).toBe('')
  })

  it('空表单保存草稿不提示成功，也不执行多余的 cancel/reset', async () => {
    mocks.saveNowWithStatus.mockResolvedValue({
      backendSaved: false,
      localStatus: 'empty',
    })
    mountPage()
    const cancelSpy = vi.spyOn(page, 'handleCancel')

    await page.handleSaveDraft()

    expect(mocks.success).not.toHaveBeenCalled()
    expect(mocks.warning).not.toHaveBeenCalledWith('草稿已保存')
    expect(cancelSpy).not.toHaveBeenCalled()
    expect(page.currentStatus.value).toBe('')
  })

  it('正式提交进行中不启动新的手动草稿保存', async () => {
    const flush = deferred<void>()
    mocks.flushForSubmit.mockReturnValue(flush.promise)
    mountPage(
      () => ({ name: '竞赛', semester: '', proofMaterials: [{ fileId: 9 }] }),
      [{ key: 'name', label: '名称' }],
    )

    const submitting = page.handleSubmit()
    await flushPromises()
    expect(page.submitting.value).toBe(true)
    await page.handleSaveDraft()
    expect(mocks.saveNowWithStatus).not.toHaveBeenCalled()

    flush.resolve()
    await submitting
  })

  it('提交失败后恢复 autosave，保留表单输入', async () => {
    mocks.submitApplication.mockRejectedValue(new Error('提交失败'))
    mountPage(
      () => ({ name: '不要清空', semester: '', proofMaterials: [{ fileId: 9 }] }),
      [{ key: 'name', label: '名称' }],
    )

    await page.handleSubmit()

    expect(mocks.resumeAutosave).toHaveBeenCalledTimes(1)
    expect(page.form.name).toBe('不要清空')
    expect(page.submitting.value).toBe(false)
  })
})

describe('useApplicationPage 撤回后的操作能力', () => {
  it('按真实 status=4 保留已撤销状态，并清除编辑/撤回开关、保留删除', async () => {
    vi.mocked(ElMessageBox.confirm).mockResolvedValue(
      'confirm' as unknown as Awaited<ReturnType<typeof ElMessageBox.confirm>>,
    )
    mocks.withdrawActivity.mockResolvedValue({ status: 4, statusLabel: '已撤销' })
    mountPage()
    // 等待首屏空列表落地，避免初始化响应在插入测试行后覆盖整个 records。
    await flushPromises()
    const row: FormRecord = {
      ...record('1'),
      status: 'pending',
      canEdit: false,
      canWithdraw: true,
      canDelete: false,
    }
    page.records.value.push(row)

    await page.handleWithdraw(row)
    const updated = page.records.value.find((item) => item.id === row.id)

    expect(updated?.status).toBe('withdrawn')
    expect(updated?.canWithdraw).toBe(false)
    expect(updated?.canEdit).toBe(false)
    expect(updated?.canDelete).toBe(true)
  })
})

describe('useApplicationPage 科研之星编辑限制', () => {
  it('直接调用编辑入口也会拦截，避免消息链接等路径静默新建', async () => {
    mountPage(undefined, [], 'paper')

    await page.handleEditClick(record('1'))

    expect(mocks.warning).toHaveBeenCalledWith('当前后端不支持编辑，请查看或重新申报')
    expect(page.editingId.value).toBeNull()
    expect(mocks.getActivityDetail).not.toHaveBeenCalled()
    expect(mocks.submitApplication).not.toHaveBeenCalled()
  })
})

describe('useApplicationPage 纠错详情竞态', () => {
  it('打开另一条纠错后，旧详情不得补进当前快照', async () => {
    const first = deferred<Record<string, unknown>>()
    const second = deferred<Record<string, unknown>>()
    mocks.getActivityDetail.mockImplementation((id: number) => {
      return id === 1 ? first.promise : second.promise
    })
    mountPage()

    const correctionA = page.handleCorrection(record('1'))
    const correctionB = page.handleCorrection(record('2'))
    second.resolve({ form: { name: 'B 的完整字段' } })
    await correctionB
    expect(page.correctionData.value?.id).toBe('2')

    first.resolve({ form: { name: 'A 的过期字段' } })
    await correctionA

    expect(page.correctionData.value?.id).toBe('2')
    expect(page.originalSnapshot.value?.name).toBe('B 的完整字段')
  })

  it('关闭纠错后晚到响应不得重新回填，失败警告也只属于当前请求', async () => {
    const detail = deferred<Record<string, unknown>>()
    mocks.getActivityDetail.mockReturnValue(detail.promise)
    mountPage()

    const correction = page.handleCorrection(record('1'))
    page.closeCorrection()
    detail.reject(new Error('关闭后失败'))
    await correction

    expect(page.correctionVisible.value).toBe(false)
    expect(page.originalSnapshot.value).toBeNull()
    expect(mocks.warning).not.toHaveBeenCalled()
  })
})
