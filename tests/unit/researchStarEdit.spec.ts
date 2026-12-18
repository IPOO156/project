import { describe, expect, it } from 'vitest'
import {
  isResearchStarEditDisabled,
  RESEARCH_STAR_EDIT_DISABLED_REASON,
} from '@/shared/utils/researchStarEdit'

describe('科研之星编辑禁用范围', () => {
  it('仅科研项目、软著、论文三类禁用编辑', () => {
    expect(isResearchStarEditDisabled('scientificProject')).toBe(true)
    expect(isResearchStarEditDisabled('softwareCopyright')).toBe(true)
    expect(isResearchStarEditDisabled('paper')).toBe(true)

    expect(isResearchStarEditDisabled('competitionStar')).toBe(false)
    expect(isResearchStarEditDisabled('innovationStar')).toBe(false)
    expect(isResearchStarEditDisabled('competition')).toBe(false)
    expect(isResearchStarEditDisabled(undefined)).toBe(false)
  })

  it('提示明确说明后端不支持编辑，并引导查看或重新申报', () => {
    expect(RESEARCH_STAR_EDIT_DISABLED_REASON).toBe('当前后端不支持编辑，请查看或重新申报')
  })
})
