import type { ApplicationType } from '@/shared/types/types'

/**
 * 契约要求的 archiveType（/activities 列表 archiveType 字段，下划线风格）与前端 type key 的别名映射。
 * 实测确认（2026-08-22）：competition→academic_competition、certificate→honor_certificate、
 * innovation→innovation_entrepreneurship、research→academic_research、training→training_project、
 * socialPractice→social_practice、bookReport→book_review；scholarship/internship/organization 与列表字段同名无需别名。
 */
export const ARCHIVE_TYPE_ALIASES: Record<string, string[]> = {
  bookReport: ['book_review'],
  competition: ['academic_competition'],
  innovation: ['innovation_entrepreneurship'],
  research: ['academic_research'],
  certificate: ['honor_certificate'],
  training: ['training_project'],
  socialPractice: ['social_practice'],
  competitionStar: ['competition_star'],
  innovationStar: ['innovation_star'],
  scientificProject: ['research_project', 'scientific_project'],
  softwareCopyright: ['software_copyright'],
  paper: ['published_paper'],
}

/**
 * ARCHIVE_TYPE_ALIASES 反向映射：后端 archive_type（下划线别名）→ 前端 ApplicationType key。
 * mapActivityToSubmission 归一化 /activities 列表记录类型用（模块加载后初始化，函数调用时已就绪）。
 */
export const ARCHIVE_TYPE_TO_KEY: Record<string, ApplicationType> = {}
for (const [key, aliases] of Object.entries(ARCHIVE_TYPE_ALIASES)) {
  for (const alias of aliases) ARCHIVE_TYPE_TO_KEY[alias] = key as ApplicationType
}

/**
 * AI 选型推荐返回 ArchiveTypeEnum；以下为申报中心 10 个分类的反向映射。
 * organization / scholarship / internship 的枚举编码与前端 key 相同。
 */
export const APPLICATION_KEY_BY_ARCHIVE_TYPE: Record<string, string> = {
  academic_competition: 'competition',
  scholarship: 'scholarship',
  innovation_entrepreneurship: 'innovation',
  academic_research: 'research',
  honor_certificate: 'certificate',
  internship: 'internship',
  organization: 'organization',
  training_project: 'training',
  social_practice: 'social-practice',
  book_review: 'book-report',
}
