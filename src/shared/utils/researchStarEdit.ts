import type { ApplicationType } from '@/shared/types/types'
import { RESEARCH_STAR_TYPES } from '@/shared/api/submission/contracts'

/** 后端 8.3 目前只有新建/提交接口，没有科研之星主记录及子项更新接口。 */
export const RESEARCH_STAR_EDIT_DISABLED_REASON = '当前后端不支持编辑，请查看或重新申报'

export function isResearchStarEditDisabled(type: unknown): boolean {
  return RESEARCH_STAR_TYPES.includes(type as ApplicationType)
}
