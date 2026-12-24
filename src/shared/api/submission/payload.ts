// 2.2 学期下拉：表单用学期名称字符串，契约要求 semesterId（Integer），提交时按名称解析 ID
import { getSemesters } from '../common'
import { APPLICATION_CONTRACTS } from './contracts'

/** 日期归一化为 YYYY-MM-DD（兼容 Date 对象、'YYYY-MM'、'YYYY-MM-DD' 及 ISO 时间串） */
function toDateString(value: unknown): string | undefined {
  if (value === undefined || value === null || value === '') return undefined
  if (typeof value === 'string') {
    const t = value.trim()
    // ISO 时间串：'2025-09-01T...' / '2025-09-01 12:00:00'，截取日期前缀
    const iso = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ]|$)/)
    if (iso) return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`
    // 仅年月：'YYYY-MM'，补全为当月 01 日
    const ym = t.match(/^(\d{4})-(\d{1,2})$/)
    if (ym) return `${ym[1]}-${ym[2].padStart(2, '0')}-01`
    return undefined
  }
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const y = value.getFullYear()
    const m = String(value.getMonth() + 1).padStart(2, '0')
    const d = String(value.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  }
  return undefined
}

/** 后端枚举字段仅接受 ASCII 枚举码：未知中文标签回退空串，避免 10003；普通文本字段不再走此逻辑 */
function asciiOrEmpty(value: unknown): string {
  if (value === undefined || value === null) return ''
  const s = String(value)
  // 逐字符判断是否纯 ASCII（charCodeAt > 127 即非 ASCII），避免正则直接匹配控制字符
  for (let i = 0; i < s.length; i++) {
    if (s.charCodeAt(i) > 127) return ''
  }
  return s
}

/** 前端角色 → 契约 participantRole（'individual' 对应契约 'solo'） */
function normalizeRole(role: unknown): 'leader' | 'member' | 'solo' | undefined {
  if (role === 'individual') return 'solo'
  if (role === 'leader' || role === 'member' || role === 'solo') return role
  return undefined
}

function validEvidenceFileId(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return undefined
  return value
}

/**
 * 提取单个附件的有效数字 id。兼容：
 * - 裸数字 / fileId / id；
 * - el-upload 成功响应 response.fileId；
 * - 统一响应体 response.data.fileId / response.data.id。
 */
function getEvidenceFileId(item: unknown): number | undefined {
  const direct = validEvidenceFileId(item)
  if (direct !== undefined) return direct
  if (!item || typeof item !== 'object') return undefined

  const fileRef = item as {
    fileId?: unknown
    id?: unknown
    response?: {
      fileId?: unknown
      id?: unknown
      data?: { fileId?: unknown; id?: unknown }
    }
  }
  const candidates = [
    fileRef.fileId,
    fileRef.id,
    fileRef.response?.fileId,
    fileRef.response?.id,
    fileRef.response?.data?.fileId,
    fileRef.response?.data?.id,
  ]
  for (const candidate of candidates) {
    const id = validEvidenceFileId(candidate)
    if (id !== undefined) return id
  }
  return undefined
}

/** proofMaterials（Element Plus UploadUserFile[]）→ evidenceFileIds（fileId 数组） */
function toEvidenceFileIds(proofMaterials: unknown): number[] {
  if (!Array.isArray(proofMaterials)) return []
  const ids: number[] = []
  for (const item of proofMaterials) {
    const id = getEvidenceFileId(item)
    if (id !== undefined) ids.push(id)
  }
  return ids
}

export type ProofMaterialIssue = 'uploading' | 'failed' | 'missing-file-id' | null

/** 提交前检查附件是否仍在上传、已失败或缺少可提交的有效文件 id；空数组由必填校验处理。 */
function inspectProofMaterials(proofMaterials: unknown): ProofMaterialIssue {
  if (!Array.isArray(proofMaterials) || proofMaterials.length === 0) return null
  for (const item of proofMaterials) {
    if (item && typeof item === 'object') {
      const status = (item as { status?: unknown }).status
      if (status === 'uploading') return 'uploading'
      if (status === 'fail' || status === 'error') return 'failed'
    }
    if (getEvidenceFileId(item) !== undefined) continue
    // 成果墙附件在选材时已把真实 fileId 写入条目；文档只要求 evidenceFileIds。
    return 'missing-file-id'
  }
  return null
}

let semesterIdMap: Record<string, number> | null = null

/** 学期名称字符串 → 学期 ID（Integer）。表单 semester 为 '2024-2025-1' 格式名称，契约要求 ID。 */
export async function resolveSemesterId(value: unknown): Promise<number | undefined> {
  if (typeof value === 'number') return value
  const name = typeof value === 'string' ? value.trim() : ''
  if (!name) return undefined
  if (!semesterIdMap) {
    const map: Record<string, number> = {}
    try {
      const list = await getSemesters()
      // 空列表不写缓存：后端配置暂未就绪时缓存 {} 会让整个会话都解析不到学期 ID
      if (!list || list.length === 0) return undefined
      for (const s of list) {
        if (s.name) map[s.name] = s.value
        map[String(s.value)] = s.value
      }
      // 仅在成功时写入缓存：拉取失败后下次提交会重试，避免整个会话都缺 semesterId（报告 #8）
      semesterIdMap = map
    } catch {
      return undefined
    }
  }
  const id = semesterIdMap[name]
  if (id === undefined) console.warn(`[submission] 学期名称未匹配到 ID：${name}`)
  return id
}

/** 通用可选字段（契约 7.x / 8.x 均含：participantRole / certificateNo / issuingUnit / validUntil），非空才带上 */
function appendCommonFields(payload: Record<string, unknown>, data: Record<string, unknown>): void {
  const role = normalizeRole(data.role)
  if (role) payload.participantRole = role
  if (data.certNumber) payload.certificateNo = String(data.certNumber)
  if (data.issuingAuthority) payload.issuingUnit = String(data.issuingAuthority)
  if (data.validityPeriod) payload.validUntil = toDateString(data.validityPeriod)
  // 取得时间（扩展字段 acquisitionDate）→ 契约字段 obtainedTime；类型已映射 obtainedTime 时不覆盖
  if (data.acquisitionDate && payload.obtainedTime === undefined) {
    payload.obtainedTime = toDateString(data.acquisitionDate)
  }
}

/** 构建契约 payload：字段重命名 + 日期归一化 + 学期解析 + 通用字段 */
export async function buildContractPayload(
  type: string,
  data: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const contract = APPLICATION_CONTRACTS[type]
  if (!contract) throw new Error(`未配置申报类型契约：${type}`)

  const payload: Record<string, unknown> = {
    semesterId: await resolveSemesterId(data.semester),
    isDraft: data.isDraft ?? 0,
    evidenceFileIds: toEvidenceFileIds(data.proofMaterials),
  }

  for (const [backendKey, frontKey] of Object.entries(contract.mapping)) {
    const raw = data[frontKey]
    if (raw === undefined || raw === null || raw === '') continue
    if (contract.dateFields.includes(backendKey)) {
      payload[backendKey] = toDateString(raw)
      continue
    }
    // 后端枚举字段：中文 label → 枚举码；普通文本字段原样提交（中文不再静默置空）
    if (contract.enumMap?.[backendKey]) {
      payload[backendKey] = contract.enumMap[backendKey][String(raw)] ?? asciiOrEmpty(raw)
    } else {
      payload[backendKey] = raw
    }
  }

  appendCommonFields(payload, data)
  return payload
}

/**
 * 纠错载荷：把完整表单（详情快照 + 变更项）按契约映射成后端字段名。
 *
 * 文档要求 correctedData 为「修正后的完整申报数据」；调用方会同时平铺一份，
 * 兼容只读平铺字段的历史后端实现。
 */
export async function buildCorrectionPayload(
  type: string,
  changed: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const contract = APPLICATION_CONTRACTS[type]
  if (!contract) throw new Error(`未配置申报类型契约：${type}`)

  const payload: Record<string, unknown> = {}

  if ('semester' in changed) {
    const semesterId = await resolveSemesterId(changed.semester)
    if (semesterId !== undefined) payload.semesterId = semesterId
  }
  if (changed.title) payload.title = String(changed.title)

  for (const [backendKey, frontKey] of Object.entries(contract.mapping)) {
    if (!(frontKey in changed)) continue
    const raw = changed[frontKey]
    if (raw === undefined || raw === null || raw === '') continue
    if (contract.dateFields.includes(backendKey)) {
      payload[backendKey] = toDateString(raw)
      continue
    }
    if (contract.enumMap?.[backendKey]) {
      payload[backendKey] = contract.enumMap[backendKey][String(raw)] ?? asciiOrEmpty(raw)
    } else {
      payload[backendKey] = raw
    }
  }

  appendCommonFields(payload, changed)
  return payload
}

export { inspectProofMaterials, normalizeRole, toDateString, toEvidenceFileIds }
