import { describe, expect, it, vi } from 'vitest'
import { recommendApplicationTypes } from '@/shared/api/applications'
import { APPLICATION_KEY_BY_ARCHIVE_TYPE } from '@/shared/api/submission/archive-type'

const post = vi.hoisted(() => vi.fn())
vi.mock('@/shared/api/request', () => ({ default: { post } }))

describe('aI 申报类型推荐', () => {
  it('10 个档案类型均映射到申报中心现有 tab，不包含已关闭的奖项新增类型', () => {
    expect(Object.keys(APPLICATION_KEY_BY_ARCHIVE_TYPE)).toHaveLength(10)
    expect(APPLICATION_KEY_BY_ARCHIVE_TYPE).toMatchObject({
      academic_competition: 'competition',
      innovation_entrepreneurship: 'innovation',
      academic_research: 'research',
      honor_certificate: 'certificate',
      social_practice: 'social-practice',
      book_review: 'book-report',
    })
    expect(Object.keys(APPLICATION_KEY_BY_ARCHIVE_TYPE)).not.toContain('competition_star')
  })

  it('只提交去除首尾空白的 description，并使用静默请求', async () => {
    post.mockResolvedValue({ candidates: [], fallback: true, tip: 'x' })
    await recommendApplicationTypes('  参加数学建模竞赛  ')
    expect(post).toHaveBeenCalledWith(
      '/ai/type-recommend',
      { description: '参加数学建模竞赛' },
      expect.objectContaining({ timeout: 30_000, silent: true }),
    )
  })
})
