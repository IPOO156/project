/**
 * 年度报告 Markdown 解析器（纯函数、无第三方依赖）
 *
 * 后端只返回 Markdown 正文，前端负责排版渲染。
 * 这里只解析为结构化数据，渲染层全部走文本插值，不使用 v-html，天然规避 XSS。
 * 支持：标题、段落、引用、无序/有序列表（含一层缩进）、表格、分隔线、代码块，
 * 以及行内加粗、斜体、行内代码与 http(s) 链接。
 */

export interface InlineSegment {
  text: string
  bold?: boolean
  italic?: boolean
  code?: boolean
  href?: string
}

export interface MarkdownListItem {
  level: number
  segments: InlineSegment[]
}

export type MarkdownBlock =
  | { type: 'heading'; level: number; segments: InlineSegment[] }
  | { type: 'paragraph'; segments: InlineSegment[] }
  | { type: 'quote'; paragraphs: InlineSegment[][] }
  | { type: 'list'; ordered: boolean; items: MarkdownListItem[] }
  | { type: 'table'; headers: InlineSegment[][]; rows: InlineSegment[][][] }
  | { type: 'divider' }
  | { type: 'code'; lang: string; content: string }

const LINK_PATTERN = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/
const HEADING_MARKER_PATTERN = /^#{1,6}[ \t]+/
const DIVIDER_PATTERN = /^(?:-{3,}|\*{3,}|_{3,})$/
const ORDERED_MARKER_PATTERN = /^\d+[.)]$/
const LIST_MARKER_PATTERN = /^([-*+]|\d+[.)])[ \t]+/

/** 表格分隔行：每个单元格形如 --- / :--- / ---: / :---: */
function isTableSeparator(line: string): boolean {
  const trimmed = line.trim()
  if (!trimmed.includes('-')) return false
  const body = trimmed.replace(/^\|/, '').replace(/\|$/, '')
  const cells = body.split('|')
  return cells.length > 0 && cells.every((cell) => /^:?-{2,}:?$/.test(cell.trim()))
}

interface ParsedListItem {
  indent: string
  marker: string
  content: string
}

function parseListItem(line: string): ParsedListItem | null {
  let index = 0
  while (index < line.length && (line[index] === ' ' || line[index] === '\t')) index += 1
  const indent = line.slice(0, index)
  const rest = line.slice(index)
  const markerMatch = rest.match(LIST_MARKER_PATTERN)
  if (!markerMatch) return null
  return {
    indent,
    marker: markerMatch[1] ?? '',
    content: rest.slice(markerMatch[0].length),
  }
}

function parseHeading(trimmed: string): { level: number; text: string } | null {
  const marker = trimmed.match(HEADING_MARKER_PATTERN)
  if (!marker) return null
  const level = marker[0].trim().length
  return { level, text: trimmed.slice(marker[0].length) }
}

/** 中文与中文之间直接拼接，避免软换行被替换成多余空格 */
function isCjk(char: string): boolean {
  return /[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF]/.test(char)
}

function joinSoftLines(lines: string[]): string {
  let result = ''
  for (const raw of lines) {
    const line = raw.trim()
    if (!line) continue
    if (!result) {
      result = line
      continue
    }
    const prev = result[result.length - 1] ?? ''
    const next = line[0] ?? ''
    result += isCjk(prev) && isCjk(next) ? line : ` ${line}`
  }
  return result
}

/** 解析行内标记：**加粗**、*斜体*、`代码`、[文本](http(s)链接) */
export function parseInline(text: string): InlineSegment[] {
  const segments: InlineSegment[] = []
  let buffer = ''
  let i = 0

  const flush = () => {
    if (buffer) {
      segments.push({ text: buffer })
      buffer = ''
    }
  }

  while (i < text.length) {
    const char = text[i]

    if (char === '`') {
      const end = text.indexOf('`', i + 1)
      if (end > i + 1) {
        flush()
        segments.push({ text: text.slice(i + 1, end), code: true })
        i = end + 1
        continue
      }
    }

    if (char === '*' && text[i + 1] === '*') {
      const end = text.indexOf('**', i + 2)
      if (end > i + 2) {
        flush()
        for (const inner of parseInline(text.slice(i + 2, end))) {
          segments.push({ ...inner, bold: true })
        }
        i = end + 2
        continue
      }
    }

    if (char === '*') {
      const end = text.indexOf('*', i + 1)
      const innerText = end > i + 1 ? text.slice(i + 1, end) : ''
      // 斜体内容不能以空白开头/结尾，避免误伤「2 * 3 * 4」这类文本
      if (end > i + 1 && innerText.trim() === innerText) {
        flush()
        for (const inner of parseInline(innerText)) {
          segments.push({ ...inner, italic: true })
        }
        i = end + 1
        continue
      }
    }

    if (char === '[') {
      const link = text.slice(i).match(LINK_PATTERN)
      if (link) {
        flush()
        segments.push({ text: link[1], href: link[2] })
        i += link[0].length
        continue
      }
    }

    buffer += char
    i += 1
  }

  flush()
  return segments.length ? segments : [{ text }]
}

function splitTableRow(line: string): string[] {
  let row = line.trim()
  if (row.startsWith('|')) row = row.slice(1)
  if (row.endsWith('|')) row = row.slice(0, -1)
  return row.split('|').map((cell) => cell.trim())
}

function isTableStart(lines: string[], index: number): boolean {
  const current = lines[index] ?? ''
  const next = lines[index + 1] ?? ''
  return current.includes('|') && isTableSeparator(next)
}

function parseListItems(
  lines: string[],
  start: number,
  ordered: boolean,
): {
  items: MarkdownListItem[]
  nextIndex: number
} {
  const items: MarkdownListItem[] = []
  let i = start
  while (i < lines.length) {
    const parsed = parseListItem(lines[i] ?? '')
    if (!parsed) break
    const itemOrdered = ORDERED_MARKER_PATTERN.test(parsed.marker)
    if (itemOrdered !== ordered) break
    const level = Math.min(2, Math.floor(parsed.indent.replace(/\t/g, '  ').length / 2))
    items.push({ level, segments: parseInline(parsed.content) })
    i += 1
  }
  return { items, nextIndex: i }
}

/** 将 Markdown 文本解析为可渲染的块结构 */
export function parseMarkdown(raw: string): MarkdownBlock[] {
  const blocks: MarkdownBlock[] = []
  if (!raw) return blocks
  const lines = raw.replace(/\r\n?/g, '\n').split('\n')
  let i = 0

  while (i < lines.length) {
    const line = lines[i] ?? ''
    const trimmed = line.trim()

    if (!trimmed) {
      i += 1
      continue
    }

    // 代码块
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim()
      const codeLines: string[] = []
      i += 1
      while (i < lines.length && !(lines[i] ?? '').trim().startsWith('```')) {
        codeLines.push(lines[i] ?? '')
        i += 1
      }
      if (i < lines.length) i += 1
      blocks.push({ type: 'code', lang, content: codeLines.join('\n') })
      continue
    }

    // 分隔线
    if (DIVIDER_PATTERN.test(trimmed)) {
      blocks.push({ type: 'divider' })
      i += 1
      continue
    }

    // 标题
    const heading = parseHeading(trimmed)
    if (heading) {
      blocks.push({
        type: 'heading',
        level: heading.level,
        segments: parseInline(heading.text),
      })
      i += 1
      continue
    }

    // 表格
    if (isTableStart(lines, i)) {
      const headers = splitTableRow(lines[i] ?? '').map(parseInline)
      i += 2
      const rows: InlineSegment[][][] = []
      while (i < lines.length && (lines[i] ?? '').includes('|')) {
        const row = lines[i] ?? ''
        if (!row.trim()) break
        rows.push(splitTableRow(row).map(parseInline))
        i += 1
      }
      blocks.push({ type: 'table', headers, rows })
      continue
    }

    // 引用
    if (trimmed.startsWith('>')) {
      const paragraphs: InlineSegment[][] = []
      let current: string[] = []
      while (i < lines.length) {
        const cur = (lines[i] ?? '').trim()
        if (!cur.startsWith('>')) break
        const content = cur.replace(/^>\s?/, '')
        if (!content.trim()) {
          if (current.length) {
            paragraphs.push(parseInline(joinSoftLines(current)))
            current = []
          }
        } else {
          current.push(content)
        }
        i += 1
      }
      if (current.length) paragraphs.push(parseInline(joinSoftLines(current)))
      if (paragraphs.length) blocks.push({ type: 'quote', paragraphs })
      continue
    }

    // 列表
    const listItem = parseListItem(line)
    if (listItem) {
      const ordered = ORDERED_MARKER_PATTERN.test(listItem.marker)
      const { items, nextIndex } = parseListItems(lines, i, ordered)
      blocks.push({ type: 'list', ordered, items })
      i = nextIndex
      continue
    }

    // 普通段落：连续非空、非特殊起始行
    const paragraphLines: string[] = []
    while (i < lines.length) {
      const cur = lines[i] ?? ''
      const curTrimmed = cur.trim()
      if (!curTrimmed) break
      if (
        curTrimmed.startsWith('```') ||
        DIVIDER_PATTERN.test(curTrimmed) ||
        Boolean(parseHeading(curTrimmed)) ||
        curTrimmed.startsWith('>') ||
        Boolean(parseListItem(cur)) ||
        isTableStart(lines, i)
      ) {
        break
      }
      paragraphLines.push(cur)
      i += 1
    }
    if (paragraphLines.length) {
      blocks.push({ type: 'paragraph', segments: parseInline(joinSoftLines(paragraphLines)) })
    }
  }

  return blocks
}
