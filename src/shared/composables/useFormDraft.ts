import type { ApplicationType } from '@/shared/types/types'
import { ElMessageBox } from 'element-plus'
import { onBeforeUnmount, onMounted, watch } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { deleteActivity } from '@/shared/api/activities'
import { autosaveApplication } from '@/shared/api/applications'
import { autosaveAward } from '@/shared/api/awards'
import { activityCategoryOf, buildContractPayload, createDraft } from '@/shared/api/submission'
import { DRAFT_PREFIX } from '@/shared/constants/storageKeys'
import { scopedStorageKey } from '@/shared/utils/storageScope'

const DEBOUNCE_MS = 800

/**
 * 不写入本地草稿（localStorage）的高敏字段：学号、证件号。
 * 这些值可随登录档案/表单重新带出，跳过只影响「本地草稿回填」这一个场景，不影响表单结构与提交；
 * 但能避免明文 PII 随草稿长期留在磁盘上（共用电脑、XSS 读取 localStorage）。
 * 当前各申报页表单均未包含这些字段，属预防性约束；日后新增字段时按小写 key 匹配即生效。
 */
const PII_DRAFT_KEYS = new Set([
  'studentid',
  'studentno',
  'studentnumber',
  'idcard',
  'idcardno',
  'idnumber',
  'identityno',
  'certno',
])

function isNonEmpty(data: Record<string, unknown>): boolean {
  return Object.entries(data).some(([key, v]) => {
    // 记录 id 只是保存定位信息，不代表用户填写了内容；否则清空字段后仍会误判为非空表单。
    if (key === 'archiveId' || key === 'applicationId' || key === '__backendId') return false
    if (v == null || v === '') return false
    if (Array.isArray(v) && v.length === 0) return false
    return true
  })
}

/** 单字段是否为空（undefined/null/''/空数组）——与 useApplicationPage 必填校验判定一致 */
function fieldEmpty(v: unknown): boolean {
  return v == null || v === '' || (Array.isArray(v) && v.length === 0)
}

export function useFormDraft<T extends Record<string, unknown>>(
  key: string,
  form: T,
  options?: {
    afterRestore?: () => void
    enableBackend?: boolean
    enableLeaveGuard?: boolean
    /** 挂载时是否自动把草稿回填进表单（默认 true）；申报页传 false：表单默认空白，草稿只通过下拉记录"编辑"回填 */
    autoRestore?: boolean
    /** 申报/报名类型 key（如 competition / competitionStar），用于区分档案 autosaveApplication 与奖项 autosaveAward */
    type?: string
    /**
     * 新建后端草稿（isDraft=1）前必须非空的字段 key（通常为各类型页必填字段）。
     * 扩展表含 NOT NULL 列（如 archive_competitions.competition_type/award_level），
     * 必填字段缺失时 POST 会被后端以 409「数据校验失败」拦截并全局弹错；
     * 传入后，字段未齐全时跳过建草稿，仅本地 localStorage 兜底（表单填齐后自动建草稿）。
     */
    minDraftFields?: string[]
    /**
     * 与主表单分开维护的扩展字段（如本人角色、证书编号）。
     * 保存草稿/自动保存时并入请求体与本地快照，避免「保存草稿」只存 form 导致扩展信息丢失。
     */
    extras?: Record<string, unknown>
  },
) {
  // 按登录用户隔离：换账号登录时不能读到上一个学生的草稿
  const storageKey = scopedStorageKey(DRAFT_PREFIX + key)
  const enableBackend = options?.enableBackend !== false
  const enableLeaveGuard = options?.enableLeaveGuard !== false
  const autoRestore = options?.autoRestore !== false
  const applicationType = options?.type ?? key
  const minDraftFields = options?.minDraftFields
  const extras = options?.extras
  // 档案类走 /applications/{archiveId}/autosave，奖项之星类走 /awards/{applicationId}/autosave
  // applicationType 由各类型页常量传入（对应 ApplicationType）
  const category = activityCategoryOf(applicationType as ApplicationType)
  let timer: ReturnType<typeof setTimeout> | undefined
  let hasDirtyData = false
  // 本地草稿写入版本：后端保存是异步的，只有期间没有更新的本地内容时才允许删除本地副本，
  // 否则会把用户刚输入、尚未落后端的内容清掉
  let localDraftVersion = 0
  // 后端保存串行化：同一时刻只允许一个 createDraft/autosave 在途。
  // 慢网或连点时，后续保存合并为「当前请求结束后再存一次最新内容」，
  // 避免首次 createDraft 尚未返回 id 时重复 POST 出多条草稿。
  let backendSaveInFlight: Promise<boolean> | null = null
  let queuedBackendSave: Promise<boolean> | null = null
  // 正式提交期间暂停新的防抖/显式后端保存；flushForSubmit 只等待提交前已开始的请求。
  let backendSavePaused = false
  // 草稿代次：clearDraft（提交成功/重置表单）后递增，使在途请求的响应失效，
  // 防止提交后把已作废的草稿 id 回写进表单，留下孤儿草稿。
  let draftEpoch = 0

  /**
   * 主表单 + 非空扩展字段：扩展信息独立于 form 维护，草稿与后端请求体都必须一并带上，
   * 否则「保存草稿」后本人角色等字段在数据库里为空（提交路径 doSubmit 已合并，草稿路径此前遗漏）。
   */
  function collectPayload(): Record<string, unknown> {
    const data: Record<string, unknown> = { ...form }
    if (extras) {
      for (const [k, v] of Object.entries(extras)) {
        if (v == null || v === '') continue
        data[k] = v
      }
    }
    return data
  }

  function saveLocal(): 'saved' | 'empty' | 'failed' {
    // 空表单不写 localStorage：保存草稿后清空表单会触发深 watcher，不能因此抹掉已存草稿
    const payload = collectPayload()
    if (!isNonEmpty(payload)) return 'empty'
    try {
      const snapshot: Record<string, unknown> = { ...payload }
      // 后端记录 id（archiveId/applicationId）由 setRecordId 维护，不写入草稿内容；
      // 但把 id 记到 __backendId 供列表合并时识别「本地草稿 = 某条后端草稿」，
      // 避免同一份草稿在记录列表里显示成两行。
      delete snapshot.archiveId
      delete snapshot.applicationId
      // 学号/证件号等 PII 不落本地草稿，避免明文长期留在磁盘
      for (const k of Object.keys(snapshot)) {
        if (PII_DRAFT_KEYS.has(k.toLowerCase())) delete snapshot[k]
      }
      // 过滤后已无内容（表单只剩 PII 字段）则不写，避免留下空快照
      if (Object.keys(snapshot).length === 0) return 'empty'
      // 但把后端记录 id 记到 __backendId 供列表合并时识别「本地草稿 = 某条后端草稿」
      const id = currentId()
      if (id != null) snapshot.__backendId = id
      localStorage.setItem(storageKey, JSON.stringify(snapshot))
      localDraftVersion += 1
      return 'saved'
    } catch {
      // 本地也不可用时调用方必须知道，不能提示“已保存”或清空仍需保留的输入。
      return 'failed'
    }
  }

  /** 后端已落库后删除本地草稿副本；表单内的后端 id 保留，后续 autosave 仍指向同一条记录 */
  function removeLocalDraft() {
    try {
      localStorage.removeItem(storageKey)
    } catch {
      /* ignore */
    }
  }

  /** 当前待自动保存的后端记录 id（档案 archiveId / 奖项 applicationId），无则说明尚未在服务端建过草稿记录 */
  function currentId(): number | null {
    const raw = category === 'award' ? form.applicationId : form.archiveId
    const n = Number(raw)
    return Number.isFinite(n) && n > 0 ? n : null
  }

  /** 回填/清除后端记录 id：首次建草稿成功后写入，重置表单或切换编辑记录时清除 */
  function setRecordId(id: number | null): void {
    // 表单类型 T 由各页 emptyForm 决定，后端记录 id 字段未必在其已知键内，按动态键写入
    const target = form as Record<string, unknown>
    if (category === 'award') {
      target.applicationId = id == null ? undefined : id
    } else {
      target.archiveId = id == null ? undefined : id
    }
  }

  /**
   * 草稿自动保存（7.0 PUT /applications/{archiveId}/autosave、8.1.1 PUT /awards/{applicationId}/autosave）。
   * 无 id 的新记录：先用对应 submit 接口（isDraft=1）建草稿并取回 id 回填表单；已有 id：直接走 autosave 增量保存。
   * 接口失败静默降级，不打断用户输入（本地 localStorage 已兜底）。
   * 返回是否已把当前内容落到服务端（未开启/字段不齐/接口失败均为 false）。
   */
  async function doSaveToBackend(): Promise<boolean> {
    const payload = collectPayload()
    if (!enableBackend || !isNonEmpty(payload)) return false
    const version = localDraftVersion
    const epoch = draftEpoch
    try {
      const id = currentId()
      if (id == null) {
        // 扩展表含 NOT NULL 列，必填字段缺失时后端会以 409 拒绝建草稿；此时仅本地保存，填齐后自动建草稿
        if (minDraftFields?.some((k) => fieldEmpty(form[k]))) return false
        const created = await createDraft(applicationType, payload)
        if (created == null) return false
        // 请求期间用户已提交/重置表单：这次新建的草稿已作废，尽力删除，避免孤儿记录
        if (epoch !== draftEpoch) {
          try {
            await deleteActivity(created, category)
          } catch {
            /* 删除失败仅保留一条后端草稿，不阻断提交流程 */
          }
          return false
        }
        setRecordId(created)
        // 后端草稿已生成：本地副本与其是同一份，删除后列表只剩后端这一条。
        // 若请求期间又有新的本地写入，保留本地副本，等下一次保存处理。
        if (localDraftVersion === version) removeLocalDraft()
        return true
      }
      const body = await buildContractPayload(applicationType, { ...payload, isDraft: 1 })
      if (category === 'award') await autosaveAward(id, body)
      else await autosaveApplication(id, body)
      // 自动保存成功即后端已是最新内容，本地副本不再需要；
      // 若期间表单已被提交/重置，则只返回结果，不再触碰本地副本与 id。
      if (epoch !== draftEpoch) return false
      if (localDraftVersion === version) removeLocalDraft()
      return true
    } catch {
      // 保存失败保留本地草稿兜底；列表按 __backendId 识别，不会与后端草稿重复展示
      return false
    }
  }

  function startBackendSave(run: () => Promise<boolean>): Promise<boolean> {
    const task = run().finally(() => {
      backendSaveInFlight = null
    })
    backendSaveInFlight = task
    return task
  }

  /**
   * 串行保存入口：在途时不再并发发起请求，而是排队等当前请求结束后补存一次最新内容。
   * 返回的 Promise 在「本次内容已尝试落库」后结算，供 saveNow 等待。
   * 代次在「请求发起时」捕获：若排队期间表单已被提交/重置，直接跳过，避免提交后又补建一条草稿。
   */
  function saveToBackend(): Promise<boolean> {
    if (backendSavePaused) return Promise.resolve(false)
    const epochAtRequest = draftEpoch
    const run = () => {
      // paused 只拦截新的 saveToBackend 调用；暂停前已入队的任务仍需在 flush 时执行完。
      if (epochAtRequest !== draftEpoch) return Promise.resolve(false)
      return doSaveToBackend()
    }
    if (backendSaveInFlight) {
      if (!queuedBackendSave) {
        queuedBackendSave = backendSaveInFlight
          .catch(() => false)
          .then(() => {
            queuedBackendSave = null
            return startBackendSave(run)
          })
      }
      return queuedBackendSave
    }
    return startBackendSave(run)
  }
  function save() {
    saveLocal()
    // 仅当表单/扩展信息实际有内容才标记脏数据：空白表单（如保存草稿/提交后 resetForm 触发深 watcher）不弹离开提示
    hasDirtyData = isNonEmpty(collectPayload())
    void saveToBackend()
  }

  async function clearDraft() {
    // 作废在途保存：提交成功/重置后，晚到的 createDraft 响应不得再回写 id
    draftEpoch += 1
    clearTimeout(timer)
    timer = undefined
    try {
      localStorage.removeItem(storageKey)
    } catch {
      /* ignore */
    }
    // 文档无草稿删除接口（7.0/8.1.1 仅有 autosave），此处仅清理本地 localStorage；
    // 后端草稿记录保留为 status=0，如需删除由动态记录模块 DELETE /activities/{activityId} 承担（见 useApplicationPage.removeRecord）
    setRecordId(null)
    hasDirtyData = false
  }

  /**
   * 立即保存（本地同步写入 + 后端异步落库），并分别报告后端与本地结果。
   * 空表单不写本地、不请求后端；提交暂停期间只做本地保存，不启动新的后端请求。
   */
  async function saveNowWithStatus(): Promise<{
    backendSaved: boolean
    localStatus: 'saved' | 'empty' | 'failed'
  }> {
    clearTimeout(timer)
    const localStatus = saveLocal()
    const backendSaved = enableBackend && localStatus !== 'empty' ? await saveToBackend() : false
    hasDirtyData = isNonEmpty(collectPayload())
    return { backendSaved, localStatus }
  }

  /** 兼容既有 boolean 调用方：仅表示后端是否保存成功。 */
  async function saveNow(): Promise<boolean> {
    const { backendSaved } = await saveNowWithStatus()
    return backendSaved
  }

  /**
   * 正式提交前调用：暂停新的自动/显式后端保存，并等待提交前已在途及已排队的保存全部结束。
   * 不额外发起一次保存，避免在 submit 前夕又制造新的 createDraft。
   */
  async function flushForSubmit(): Promise<void> {
    clearTimeout(timer)
    timer = undefined
    backendSavePaused = true
    let pending = queuedBackendSave ?? backendSaveInFlight
    while (pending) {
      await pending
      // 等待期间当前任务可能刚补了一次排队保存；每次重新读取下一个待处理 Promise。
      pending = queuedBackendSave ?? backendSaveInFlight
    }
  }

  /** 正式提交失败/结束后恢复自动保存；成功路径会紧接着 clearDraft，无需补存旧表单。 */
  function resumeAutosave(): void {
    backendSavePaused = false
  }

  async function restoreDraft() {
    // 文档无草稿列表查询接口：后端草稿（status=0）随 GET /activities 一并返回，
    // 故此处仅从 localStorage 恢复本地未提交内容；真实草稿的列表"编辑"回填由 useApplicationPage/useFormRecords 承担
    try {
      const raw = localStorage.getItem(storageKey)
      if (raw) {
        const data = JSON.parse(raw)
        if (isNonEmpty(data)) {
          Object.keys(data).forEach((k) => {
            if (k in form) Object.assign(form, { [k]: data[k] })
            else if (extras && k in extras) Object.assign(extras, { [k]: data[k] })
          })
        }
      }
    } catch {
      /* ignore */
    }
    options?.afterRestore?.()
  }

  onMounted(() => {
    if (autoRestore) restoreDraft()
  })
  watch(
    // 扩展字段与主表单分开维护，任一变化都要触发自动保存
    () => (extras ? [form, extras] : [form]),
    () => {
      clearTimeout(timer)
      timer = setTimeout(save, DEBOUNCE_MS)
    },
    { deep: true, flush: 'post' },
  )

  function promptUnsaved(): Promise<boolean> {
    return new Promise((resolve) => {
      ElMessageBox.confirm('您有未保存的草稿内容，是否保存后离开？', '未保存提示', {
        confirmButtonText: '保存并离开',
        cancelButtonText: '继续编辑',
        distinguishCancelAndClose: true,
        type: 'warning',
      })
        .then(() => {
          // 离开页面不等待后端响应：本地草稿已同步写入，后端落库在后台继续
          void saveNow()
          resolve(true)
        })
        .catch((action: string) => {
          if (action === 'close') {
            ElMessageBox.confirm('清空草稿后将丢失数据，确定清空吗？', '清空确认', {
              confirmButtonText: '清空草稿',
              cancelButtonText: '取消',
              type: 'warning',
            })
              .then(() => {
                clearDraft()
                resolve(true)
              })
              .catch(() => resolve(false))
          } else {
            resolve(false)
          }
        })
    })
  }

  if (enableLeaveGuard) {
    onBeforeRouteLeave(async (_to, _from, next) => {
      // 表单空白（含保存草稿/提交后的重置态、防抖窗口内）不弹未保存提示，仅"填了内容"才拦截
      if (!hasDirtyData || !isNonEmpty(form)) {
        next()
        return
      }
      const ok = await promptUnsaved()
      ok ? next() : next(false)
    })
  }

  function handleBeforeUnload(event: BeforeUnloadEvent) {
    if (hasDirtyData) {
      event.preventDefault()
      event.returnValue = ''
    }
  }
  if (enableLeaveGuard && typeof window !== 'undefined') {
    window.addEventListener('beforeunload', handleBeforeUnload)
    onBeforeUnmount(() => window.removeEventListener('beforeunload', handleBeforeUnload))
  }

  return {
    clearDraft,
    saveNow,
    saveNowWithStatus,
    flushForSubmit,
    resumeAutosave,
    setRecordId,
    hasDirtyData: () => hasDirtyData,
  }
}
