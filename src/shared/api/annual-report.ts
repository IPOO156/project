import type { RequestConfig } from './request'
import request from './request'

/**
 * 第十三章年度成长报告接口。
 * 三个请求统一 silent：失败不弹全局错误提示，由年度总结弹窗展示友好错误与重试。
 */
const SILENT: RequestConfig = { silent: true }

/* ===================== 年度成长总结报告（文档 13.x） ===================== */

/** 我的年度报告列表项（13.1 GET /profile/annual-reports） */
export interface AnnualReportSummary {
  year: number
  headline: string
  totalRecords: number
  honorCount: number
  activityCount: number
  volunteerCount: number
  practiceCount: number
  studyCount: number
  aiGenerated: boolean
  generatedAt: string
}

/** 学生信息 */
export interface AnnualReportStudent {
  name: string
  userNo: string
  school: string
  college: string
  major: string
  className: string
  grade: string
  degreeType: string
}

/** 年度数据汇总 */
export interface AnnualReportOverview {
  totalRecords: number
  honorCount: number
  activityCount: number
  volunteerCount: number
  practiceCount: number
  studyCount: number
  volunteerHours: number
  activeMonths: number
  totalCourses: number
  totalCredits: number
  averageScore: number
  weightedGpa: number
  rankInClass: number
  rankInMajor: number
  firstRecordDate: string
  lastRecordDate: string
  topCategory: string
  topCategoryName: string
}

/** 记录明细 Item */
export interface AnnualReportItem {
  id: string
  sourceType: string
  sourceId: number
  category: string
  typeLabel: string
  title: string
  subtitle: string | null
  date: string | null
  dateLabel: string | null
  period: string | null
  description: string | null
  metric: string | null
  volunteerHours: number | null
  tags: string[]
  highlight: boolean
  role: string | null
  organization: string | null
  location: string | null
}

/** 五个分类切片（honor / activity / volunteer / practice / study） */
export interface AnnualReportSection {
  code: string
  name: string
  englishName: string
  tagline: string
  count: number
  summary: string
  items: AnnualReportItem[]
}

/** 课程明细 */
export interface AnnualReportCourse {
  courseName: string
  courseCode: string
  courseType: string
  credit: number
  score: number
  gpa: number
  semesterName: string
  date: string
}

/** 学期汇总 */
export interface AnnualReportSemester {
  semesterName: string
  startDate: string
  endDate: string
  courseCount: number
  totalCredit: number
  weightedGpa: number
  averageScore: number
  rankInClass: number
  rankInMajor: number
}

/** 学习模块汇总 */
export interface AnnualReportLearning {
  totalCourses: number
  totalCredits: number
  averageScore: number
  weightedGpa: number
  rankInClass: number
  rankInMajor: number
  latestSemester: string
  courses: AnnualReportCourse[]
  semesters: AnnualReportSemester[]
}

/** 年度成长时间线条目 */
export interface AnnualReportTimelineItem {
  date: string
  dateLabel: string
  category: string
  categoryName: string
  title: string
  subtitle: string | null
  metric: string | null
  sourceType: string
}

/** 规则兜底叙事（仅 AI 不可用时有值） */
export interface AnnualReportNarrative {
  title?: string
  opening?: string
  chapters?: Array<{ title?: string; content?: string }>
  closing?: string
  keywords?: string[]
  quote?: string
  source?: string
}

/** 月度分布 */
export interface AnnualReportMonthlyItem {
  month: number
  label: string
  count: number
}

/** 分类占比 */
export interface AnnualReportCategoryItem {
  code: string
  name: string
  count: number
  percentage: number
}

/** 数据清洗统计 */
export interface AnnualReportDataQuality {
  scanned: number
  valid: number
  filtered: number
  invalidStatus: number
  outOfYear: number
  invalidContent: number
  duplicates: number
  irrelevant: number
  notes: string[]
}

/** 年度报告完整内容（13.2 / 13.3 响应 data） */
export interface AnnualReportDetail {
  year: number
  reportTitle: string
  headline: string
  student: AnnualReportStudent
  overview: AnnualReportOverview
  sections: AnnualReportSection[]
  learning: AnnualReportLearning
  timeline: AnnualReportTimelineItem[]
  narrative: AnnualReportNarrative | null
  monthlyDistribution: AnnualReportMonthlyItem[]
  categoryDistribution: AnnualReportCategoryItem[]
  dataQuality: AnnualReportDataQuality
  markdown: string
  generatedAt: string
  dataVersion: string
  aiGenerated: boolean
  aiModel: string | null
}

/** 生成参数 */
export interface GenerateAnnualReportParams {
  /** 报告年份，默认当前年份；需在 2000-2100 之间 */
  year?: number
  /** 是否强制重新生成；false 且快照未变化时直接复用已有报告 */
  forceRefresh?: boolean
}

/** 13.1 我的年度报告列表（按 year 倒序，未生成返回空数组） */
export function getAnnualReports(): Promise<AnnualReportSummary[]> {
  return request.get('/profile/annual-reports', SILENT)
}

/** 13.2 生成（或复用）年度成长报告 */
export function generateAnnualReport(
  params: GenerateAnnualReportParams = {},
): Promise<AnnualReportDetail> {
  return request.post('/profile/annual-reports', params, SILENT)
}

/** 13.3 获取年度报告结构化内容 */
export function getAnnualReport(year: number): Promise<AnnualReportDetail> {
  return request.get(`/profile/annual-reports/${year}`, SILENT)
}
