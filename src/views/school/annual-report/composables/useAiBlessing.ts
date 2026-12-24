import type { Ref } from 'vue'
import type { AnnualReportDetail } from '@/shared/api/annual-report'
import { computed, ref, watch } from 'vue'
import {
  createAIConversation,
  deleteAIConversation,
  getAIConversations,
  sendAIMessage,
} from '@/shared/api/ai-chat'

export interface AnnualAiProfile {
  persona: string
  personaDesc: string
  personaTags: string[]
  headline: string
  blessing: string
}

const cache = new Map<string, AnnualAiProfile>()
const ANNUAL_AI_TITLE_PATTERN = /^年度成长总结 · \d{4} (?:AI 画像|寄语)$/
let legacyCleanupStarted = false

/**
 * 清理旧版本遗留在「档案智能助手」历史里的年度总结临时会话。
 * 只匹配本模块生成的固定标题，不影响用户自己的对话。
 */
function cleanupLegacyAnnualConversations() {
  if (legacyCleanupStarted) return
  legacyCleanupStarted = true
  void (async () => {
    try {
      const result = await getAIConversations({ page: 1, per_page: 50 })
      const list = Array.isArray(result?.list) ? result.list : []
      const legacy = list.filter((item) => ANNUAL_AI_TITLE_PATTERN.test(item.title ?? ''))
      await Promise.allSettled(
        legacy.map((item) => deleteAIConversation(item.id, { silent: true })),
      )
    } catch {
      // 清理失败不影响年度总结展示
    }
  })()
}

const PERSONA_BY_CATEGORY: Record<string, { title: string; line: string }> = {
  honor: {
    title: '追光实干家',
    line: '你把努力写进了每一份荣誉里，也把「想要」变成了「拿到」。',
  },
  activity: {
    title: '校园发光体',
    line: '你在人群里很自在，把校园生活过得热气腾腾。',
  },
  volunteer: {
    title: '温暖行动派',
    line: '你愿意把时间分给别人，这份柔软是你很珍贵的底色。',
  },
  practice: {
    title: '实战派',
    line: '你走出课堂，把学到的本事真正用在了真实世界。',
  },
  study: {
    title: '长期主义者',
    line: '你坐得住冷板凳，把书读扎实，也把底气攒够了。',
  },
}

const DEFAULT_PERSONA = {
  title: '稳步向前的人',
  line: '你按自己的节奏，把这一年一步一步走扎实了。',
}

/** 基于真实数据生成年度画像与寄语（AI 不可用时的兜底，不编造事实） */
export function buildLocalAiProfile(report: AnnualReportDetail): AnnualAiProfile {
  const o = report.overview
  const persona = PERSONA_BY_CATEGORY[o.topCategory] ?? DEFAULT_PERSONA
  const facts: string[] = []
  if (o.totalRecords > 0) facts.push(`做了 ${o.totalRecords} 件事`)
  if (o.honorCount > 0) facts.push(`拿下 ${o.honorCount} 项荣誉`)
  if (o.volunteerHours > 0) facts.push(`把 ${o.volunteerHours} 小时分给了志愿服务`)
  if (o.weightedGpa > 0) facts.push(`加权绩点 ${o.weightedGpa.toFixed(2)}`)
  const personaDesc = `${
    facts.length > 0 ? `今年你${facts.join('，')}。` : '今年你按自己的节奏认真走过。'
  }${persona.line}`

  const tags: string[] = []
  const topSections = [...report.sections]
    .filter((section) => section.count > 0)
    .sort((a, b) => b.count - a.count)
  for (const section of topSections) {
    if (tags.length >= 2) break
    tags.push(section.name)
  }
  if (o.weightedGpa >= 3.5 && !tags.includes('学业')) tags.push(`绩点 ${o.weightedGpa.toFixed(2)}`)
  if (o.activeMonths >= 8 && tags.length < 4) tags.push('全年在线')
  if (tags.length < 3 && o.volunteerHours > 0 && !tags.includes('志愿服务')) {
    tags.push('志愿服务')
  }

  const blessingFacts: string[] = []
  if (o.honorCount > 0) blessingFacts.push(`拿下 ${o.honorCount} 项荣誉`)
  if (o.volunteerHours > 0) blessingFacts.push(`做了 ${o.volunteerHours} 小时志愿服务`)
  if (o.weightedGpa > 0) blessingFacts.push(`把加权绩点稳在 ${o.weightedGpa.toFixed(2)}`)
  if (blessingFacts.length === 0 && o.totalRecords > 0) {
    blessingFacts.push(`认真做了 ${o.totalRecords} 件事`)
  }
  const base =
    blessingFacts.length > 0
      ? `这一年，你${blessingFacts.join('，')}。`
      : '这一年，你认真做过的事，都记在这里。'
  const blessing = `${base}愿 ${report.year + 1} 年的你，继续向光而行，把想做的事一件件做成。`

  return {
    persona: persona.title,
    personaDesc,
    personaTags: [...new Set(tags)].slice(0, 4),
    headline: report.headline,
    blessing,
  }
}

function cleanLine(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return ''
  const firstLine =
    value
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line.length > 0) ?? ''
  return firstLine
    .replace(/^(年度画像|年度称号|画像|标题|寄语|一句话)[：:]\s*/, '')
    .replace(/^["“”'‘’「」]+|["“”'‘’「」]+$/g, '')
    .trim()
    .slice(0, maxLength)
}

function buildPrompt(report: AnnualReportDetail): string {
  const o = report.overview
  const honorItems = report.sections.find((section) => section.code === 'honor')?.items ?? []
  const honorTitles = honorItems
    .slice(0, 3)
    .map((item) => item.title)
    .join('、')
  const keywords = report.narrative?.keywords?.slice(0, 4).join('、')
  const categoryText = report.sections
    .filter((section) => section.count > 0)
    .map((section) => `${section.name} ${section.count} 件`)
    .join('、')
  const facts = [
    `年份：${report.year}`,
    `姓名：${report.student.name || '同学'}`,
    report.student.major ? `专业：${report.student.major}` : '',
    `今年做的事：${o.totalRecords} 件${categoryText ? `（${categoryText}）` : ''}`,
    o.honorCount > 0
      ? `拿下的荣誉：${o.honorCount} 项${honorTitles ? `（${honorTitles}）` : ''}`
      : '',
    o.volunteerHours > 0 ? `志愿服务：${o.volunteerHours} 小时（档案累计）` : '',
    o.weightedGpa > 0 ? `加权绩点：${o.weightedGpa.toFixed(2)}` : '',
    o.totalCredits > 0 ? `获得学分：${o.totalCredits}` : '',
    o.rankInClass > 0 ? `班级排名：第 ${o.rankInClass} 名` : '',
    `活跃月份：${o.activeMonths} 个月`,
    keywords ? `年度关键词：${keywords}` : '',
  ].filter(Boolean)

  return [
    '请根据下面这位学生的真实年度数据，写一份有创意、但不编造数据之外事实的年度总结文案。',
    '只输出一个 JSON 对象，不要 Markdown 代码块，不要解释，不要换行：',
    '{"persona":"...","personaDesc":"...","headline":"...","blessing":"..."}',
    '要求：',
    '1. persona：4 到 8 个字的年度称号/画像，有记忆点，贴合数据（例如「追光实干家」）；',
    '2. personaDesc：35 到 60 字，用第二人称「你」，说清你今年做成了什么、是个怎样的人；',
    `3. headline：12 到 20 字的年度标题，有画面感，可以包含 ${report.year}，不要空泛；`,
    `4. blessing：30 到 55 字，送给这位学生的一句话，温暖、真诚、有画面感，结尾提到 ${report.year + 1} 年。`,
    `数据：${facts.join('；')}。`,
  ].join('\n')
}

function parseAiProfile(raw: string, fallback: AnnualAiProfile): AnnualAiProfile | null {
  const cleaned = raw
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim()
  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  let parsed: Record<string, unknown>
  try {
    const value: unknown = JSON.parse(cleaned.slice(start, end + 1))
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null
    parsed = value as Record<string, unknown>
  } catch {
    return null
  }
  const persona = cleanLine(parsed.persona, 12)
  const personaDesc = cleanLine(parsed.personaDesc, 90)
  const headline = cleanLine(parsed.headline, 30)
  const blessing = cleanLine(parsed.blessing, 90)
  if (!persona && !personaDesc && !headline && !blessing) return null
  return {
    persona: persona || fallback.persona,
    personaDesc: personaDesc || fallback.personaDesc,
    personaTags: fallback.personaTags,
    headline: headline || fallback.headline,
    blessing: blessing || fallback.blessing,
  }
}

/**
 * 年度 AI 内容：年度画像、年度标题与一句话寄语。
 * 先用真实数据即时生成兜底版本，再调用 AI 接口润色；AI 不可用时静默保留兜底版本。
 */
export function useAiBlessing(reportRef: Ref<AnnualReportDetail | null>) {
  const profile = ref<AnnualAiProfile | null>(null)
  const loading = ref(false)
  const isAi = ref(false)
  let seq = 0

  const reportKey = computed(() =>
    reportRef.value ? `${reportRef.value.year}-${reportRef.value.generatedAt}` : '',
  )

  async function requestAi(report: AnnualReportDetail, key: string, currentSeq: number) {
    const cached = cache.get(key)
    if (cached) {
      if (currentSeq === seq) {
        profile.value = cached
        isAi.value = true
        loading.value = false
      }
      return
    }
    const fallback = profile.value ?? buildLocalAiProfile(report)
    let conversationId: number | null = null
    try {
      const conversation = await createAIConversation(
        { title: `年度成长总结 · ${report.year} AI 画像` },
        { silent: true },
      )
      conversationId = conversation.conversationId
      const message = await sendAIMessage(conversationId, buildPrompt(report), undefined, {
        silent: true,
      })
      const raw = message?.content ?? ''
      const parsed = parseAiProfile(raw, fallback)
      let next: AnnualAiProfile | null = null
      if (parsed) {
        next = parsed
      } else {
        const rawBlessing = cleanLine(raw, 90)
        if (rawBlessing) next = { ...fallback, blessing: rawBlessing }
      }
      if (!next) return
      cache.set(key, next)
      if (currentSeq === seq) {
        profile.value = next
        isAi.value = true
      }
    } catch {
      // AI 不可用时保持本地兜底画像与寄语，不打扰用户
    } finally {
      // 年度总结只借用 AI 生成文字，不在「档案智能助手」里留下临时对话
      if (conversationId !== null) {
        void deleteAIConversation(conversationId, { silent: true }).catch(() => {})
      }
      if (currentSeq === seq) loading.value = false
    }
  }

  watch(
    reportKey,
    (key) => {
      const report = reportRef.value
      seq += 1
      if (!report || !key) {
        profile.value = null
        loading.value = false
        isAi.value = false
        return
      }
      cleanupLegacyAnnualConversations()
      profile.value = buildLocalAiProfile(report)
      isAi.value = false
      loading.value = !cache.has(key)
      void requestAi(report, key, seq)
    },
    { immediate: true },
  )

  return {
    profile,
    persona: computed(() => profile.value?.persona ?? ''),
    personaDesc: computed(() => profile.value?.personaDesc ?? ''),
    personaTags: computed(() => profile.value?.personaTags ?? []),
    headline: computed(() => profile.value?.headline ?? ''),
    blessing: computed(() => profile.value?.blessing ?? ''),
    loading,
    isAi,
  }
}
