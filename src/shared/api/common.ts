import type { AxiosProgressEvent } from 'axios'
import type { RequestConfig } from './request'
import request from './request'

/* ===================== 文件通用接口 ===================== */

/** 文件上传（POST /common/upload） */
export interface UploadResult {
  fileId: number
  fileName: string
  fileUrl: string
  objectKey: string
  fileSize: number
  fileType: string
}

export function uploadFile(payload: {
  file: File
  type?: string
  module?: string
  /** 上传进度回调（透传至 axios onUploadProgress，现有调用不受影响） */
  onUploadProgress?: (event: AxiosProgressEvent) => void
}): Promise<UploadResult> {
  const formData = new FormData()
  formData.append('file', payload.file)
  formData.append('type', payload.type ?? 'evidence')
  formData.append('module', payload.module ?? 'archive')
  return request.post('/common/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: payload.onUploadProgress,
  })
}

/** 文件预览（GET /common/files/{fileId}/preview） */
export interface FilePreview {
  fileId: number
  fileName: string
  fileUrl: string
  objectKey: string
  fileType: string
  previewUrl: string
  canPreview: boolean
}

export function previewFile(fileId: number): Promise<FilePreview> {
  return request.get(`/common/files/${fileId}/preview`)
}

/** 文件下载（GET /common/files/{fileId}/download） */
export function downloadFile(fileId: number): Promise<void> {
  return request.get(`/common/files/${fileId}/download`, { responseType: 'blob' })
}

/** 删除未提交附件（DELETE /common/files/{fileId}） */
export function deleteFile(fileId: number): Promise<void> {
  return request.delete(`/common/files/${fileId}`)
}

/* ===================== 证书/佐证材料 OCR 识别（2.1.7） ===================== */

/** 识别建议字段：未识别到的字段不返回 */
export interface CertificateOcrFields {
  /** 证书/奖项名称 */
  certificateName?: string
  /** 颁发单位/主办单位 */
  issuingUnit?: string
  /** 证书编号 */
  certificateNo?: string
  /** 获得日期，统一格式 yyyy-MM-dd；无法确定时省略 */
  obtainedTime?: string
  /** 获奖等级识别原文（如「一等奖」） */
  awardLevel?: string
  /** 命中的 award_level 字典编码，未命中时省略 */
  awardLevelCode?: string
  /** 本人角色识别原文 */
  participantRole?: string
  /** 命中的 participant_role 字典编码，未命中时省略 */
  participantRoleCode?: string
  /** 获奖人/持证人姓名 */
  winnerName?: string
  /** 竞赛/活动名称 */
  competitionName?: string
  /** 作品/项目名称 */
  workName?: string
}

/** OCR 识别结果（POST /common/files/{fileId}/ocr） */
export interface CertificateOcrResult {
  fileId: number
  fileName: string
  mimeType: string
  /** 是否识别出有效证书信息；AI 未配置或调用失败时为 false */
  recognized: boolean
  /** 识别来源：image / pdf_text / pdf_render */
  source?: string
  /** 实际使用的大模型名称，降级时为空 */
  modelName?: string | null
  /** 识别耗时（毫秒），降级时为空 */
  generationTimeMs?: number | null
  fields?: CertificateOcrFields
  /** 证书主要原文（截断返回），便于人工核对 */
  rawText?: string
  /** 提示信息；正常识别时为空数组 */
  warnings?: string[]
}

/**
 * 证书/佐证材料 OCR 识别（POST /common/files/{fileId}/ocr）。
 * 仅返回建议值，不落库；失败降级时返回 recognized=false 与 warnings，不阻断上传与填表。
 * 视觉大模型识别耗时高于普通接口（含图片压缩、PDF 首页渲染），单独放宽超时。
 */
export function recognizeCertificate(fileId: number): Promise<CertificateOcrResult> {
  return request.post(`/common/files/${fileId}/ocr`, undefined, { timeout: 60_000 })
}

/** 上传头像（POST /common/upload/avatar） */
export function uploadAvatar(file: File): Promise<{ avatarUrl: string; objectKey: string }> {
  const formData = new FormData()
  formData.append('file', file)
  return request.post('/common/upload/avatar', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
}

/* ===================== 登录页公开统计（11.1） ===================== */

/** 登录页公开统计概览（GET /public/statistics，免鉴权白名单） */
export interface PublicStatistics {
  /** 在校学生数：COUNT(student_profiles) 全部未软删除行 */
  studentCount: number
  /** 档案条目数：COUNT(archives) 全部未软删除档案 */
  archiveCount: number
  /** 待审申请数：archives.status=1 与 award_applications.status=1 之和 */
  pendingApplicationCount: number
  /** 服务可用率（配置项 public.stats.service-availability，默认 99.9%） */
  serviceAvailability: string
  /** 系统稳定率（配置项 public.stats.system-stability，默认 99.99%） */
  systemStability: string
  /** 统计时间（yyyy-MM-dd HH:mm:ss） */
  statTime: string
}

export function getPublicStatistics(): Promise<PublicStatistics> {
  return request.get('/public/statistics')
}

/* ===================== 学期下拉 ===================== */

export interface SemesterOption {
  value: number
  label: string
  name: string
  isCurrent: number
  /** 学期开始日期（yyyy-MM-dd）：后端新增字段，用于日期与学期联动校验 */
  startDate?: string
  /** 学期结束日期（yyyy-MM-dd）：后端新增字段，日期不得晚于该日期 */
  endDate?: string
}

/** 学期下拉选项（GET /common/semesters） */
export function getSemesters(): Promise<SemesterOption[]> {
  return request.get('/common/semesters')
}

/* ===================== 字典数据 ===================== */

export interface DictOption {
  value: string
  label: string
  sort: number
}

/** 字典数据（GET /common/dict） */
export function getDict(dictType: string): Promise<DictOption[]> {
  return request.get('/common/dict', { params: { dictType } })
}

/* ===================== 输入联想（2.6） ===================== */

/** 联想字段编码；中文枚举名由后端兼容，前端统一传英文编码。 */
export type SuggestionField =
  | 'competition'
  | 'company'
  | 'project'
  | 'award'
  | 'certificate'
  | 'issuing_unit'
  | 'internship_company'
  | 'department'
  | 'activity'
  | 'organization_unit'

/**
 * 输入联想（GET /common/suggestions）。
 * 失败时由调用方静默降级为普通输入框，不阻断申报。
 */
export function getSuggestions(
  field: SuggestionField,
  keyword = '',
  limit = 10,
  signal?: AbortSignal,
): Promise<string[]> {
  return request.get('/common/suggestions', {
    params: { field, keyword: keyword.trim() || undefined, limit },
    signal,
    silent: true,
  } as RequestConfig)
}

/* ===================== 指标树 ===================== */

export interface CommonIndicator {
  indicatorId: number
  indicatorCode: string
  indicatorName: string
  level: number
  weight: number
  dimensionCode?: string
  dimensionName?: string
  children?: CommonIndicator[]
}

export interface IndicatorTree {
  versionId: number
  versionName: string
  effectiveAt: string
  indicators: CommonIndicator[]
}

/** 指标树查询（GET /common/indicators） */
export function getIndicators(versionId?: number): Promise<IndicatorTree> {
  return request.get('/common/indicators', { params: versionId ? { versionId } : undefined })
}
