/** 年鉴「四季篇章」中单个季度的展示数据 */
export interface SeasonMilestone {
  /** 季度标识，如 Q1 */
  quarter: string
  /** 月份范围，如 01 — 03 月 */
  date: string
  /** 季度主标题 */
  title: string
  /** 季度描述 */
  description: string
  /** 季度标签，如 产品焕新 */
  tag: string
  /** 核心数据 */
  stat: string
  /** 核心数据说明 */
  statLabel: string
}
