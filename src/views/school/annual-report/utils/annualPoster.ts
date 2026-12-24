/**
 * 年度海报生成：用 Canvas 2D 把年度报告核心信息绘制成 1080×1440 分享海报。
 * 不依赖任何第三方库，纯前端导出 PNG。
 */
import type { AnnualReportDetail } from '@/shared/api/annual-report'

const W = 1080
const H = 1440
const SERIF = '"Noto Serif SC", "Songti SC", "SimSun", serif'
const SANS = '"PingFang SC", "Microsoft YaHei", sans-serif'

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + w - radius, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius)
  ctx.lineTo(x + w, y + h - radius)
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h)
  ctx.lineTo(x + radius, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const chars = Array.from(text)
  const lines: string[] = []
  let line = ''
  let index = 0
  let truncated = false
  while (index < chars.length) {
    const next = line + chars[index]
    if (ctx.measureText(next).width > maxWidth && line) {
      if (lines.length + 1 >= maxLines) {
        truncated = true
        break
      }
      lines.push(line)
      line = chars[index] ?? ''
    } else {
      line = next
    }
    index += 1
  }
  if (line && lines.length < maxLines) lines.push(line)
  if (truncated && lines.length > 0) {
    let last = lines[lines.length - 1] ?? ''
    while (last && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1)
    lines[lines.length - 1] = `${last}…`
  }
  return lines
}

function truncate(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text
  let result = text
  while (result.length > 0 && ctx.measureText(`${result}…`).width > maxWidth) {
    result = result.slice(0, -1)
  }
  return `${result}…`
}

function drawSpacedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  spacing: number,
) {
  ctx.textAlign = 'left'
  let cursor = x
  for (const char of Array.from(text)) {
    ctx.fillText(char, cursor, y)
    cursor += ctx.measureText(char).width + spacing
  }
}

function drawSpacedTextCentered(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  y: number,
  spacing: number,
) {
  const chars = Array.from(text)
  const total =
    chars.reduce((sum, char) => sum + ctx.measureText(char).width, 0) +
    spacing * Math.max(0, chars.length - 1)
  ctx.textAlign = 'left'
  let cursor = cx - total / 2
  for (const char of chars) {
    ctx.fillText(char, cursor, y)
    cursor += ctx.measureText(char).width + spacing
  }
}

function drawSeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  year: number,
) {
  ctx.save()
  ctx.strokeStyle = 'rgba(232, 203, 166, 0.78)'
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.stroke()

  ctx.strokeStyle = 'rgba(232, 203, 166, 0.32)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.arc(cx, cy, radius - 10, 0, Math.PI * 2)
  ctx.stroke()

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#e8cba6'
  ctx.font = `700 ${Math.round(radius * 0.46)}px ${SERIF}`
  ctx.fillText(String(year), cx, cy - radius * 0.1)
  ctx.fillStyle = 'rgba(232, 203, 166, 0.78)'
  ctx.font = `500 ${Math.round(radius * 0.17)}px ${SANS}`
  drawSpacedTextCentered(ctx, '成长见证', cx, cy + radius * 0.36, 3)
  ctx.restore()
}

/** 渲染年度海报，返回 PNG 的 dataURL（失败返回空字符串） */
export function renderAnnualPoster(report: AnnualReportDetail): string {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''

  const { overview, student, narrative } = report

  // 背景
  const bg = ctx.createLinearGradient(0, 0, W, H)
  bg.addColorStop(0, '#142b47')
  bg.addColorStop(0.55, '#1d3a5f')
  bg.addColorStop(1, '#24476f')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)

  // 暖色光晕
  const glow = ctx.createRadialGradient(W * 0.86, 80, 10, W * 0.86, 80, 540)
  glow.addColorStop(0, 'rgba(212, 165, 116, 0.28)')
  glow.addColorStop(1, 'rgba(212, 165, 116, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)

  // 细网格
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.045)'
  ctx.lineWidth = 1
  for (let x = 0; x <= W; x += 108) {
    ctx.beginPath()
    ctx.moveTo(x + 0.5, 0)
    ctx.lineTo(x + 0.5, H)
    ctx.stroke()
  }

  // 超大年份
  ctx.textAlign = 'right'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = 'rgba(212, 165, 116, 0.17)'
  ctx.font = `700 300px ${SERIF}`
  ctx.fillText(String(report.year), W - 54, 368)

  // 顶部英文眉标
  ctx.fillStyle = 'rgba(248, 250, 252, 0.62)'
  ctx.font = `500 22px ${SANS}`
  drawSpacedText(ctx, `ANNUAL GROWTH REPORT · ${report.year}`, 72, 96, 4)

  // 来源徽标
  const badge = report.aiGenerated ? 'AI 撰写' : '规则整理'
  ctx.font = `500 20px ${SANS}`
  const badgeWidth = ctx.measureText(badge).width + 44
  roundRect(ctx, W - 72 - badgeWidth, 64, badgeWidth, 44, 22)
  ctx.fillStyle = 'rgba(212, 165, 116, 0.12)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(212, 165, 116, 0.5)'
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.fillStyle = '#e8cba6'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(badge, W - 72 - badgeWidth / 2, 87)

  // 报告名与主标题
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = 'rgba(248, 250, 252, 0.66)'
  ctx.font = `400 26px ${SANS}`
  ctx.fillText(report.reportTitle, 72, 212)

  ctx.fillStyle = '#f8fafc'
  ctx.font = `700 72px ${SERIF}`
  const headlineLines = wrapLines(ctx, report.headline, W - 144, 2)
  headlineLines.forEach((line, index) => {
    ctx.fillText(line, 72, 306 + index * 96)
  })

  // 姓名与学号
  const owner = student.name || '同学'
  ctx.fillStyle = '#f8fafc'
  ctx.font = `600 36px ${SANS}`
  ctx.fillText(owner, 72, 532)
  const ownerWidth = ctx.measureText(owner).width
  if (student.userNo) {
    ctx.fillStyle = 'rgba(248, 250, 252, 0.55)'
    ctx.font = `400 24px ${SANS}`
    ctx.fillText(student.userNo, 72 + ownerWidth + 18, 532)
  }

  // 档案信息
  const meta = [student.college, student.major, student.className].filter(Boolean).join('  ·  ')
  if (meta) {
    ctx.fillStyle = 'rgba(248, 250, 252, 0.62)'
    ctx.font = `400 24px ${SANS}`
    ctx.fillText(truncate(ctx, meta, W - 144), 72, 578)
  }

  // 分隔线
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.16)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(72, 624)
  ctx.lineTo(W - 72, 624)
  ctx.stroke()

  // 三个核心数字
  const stats = [
    { label: '今年做的事', value: String(overview.totalRecords), unit: '件' },
    { label: '拿下的荣誉', value: String(overview.honorCount), unit: '项' },
    overview.volunteerHours > 0
      ? { label: '志愿服务', value: String(overview.volunteerHours), unit: '小时' }
      : { label: '活跃月份', value: String(overview.activeMonths), unit: '个月' },
  ]
  const columnWidth = (W - 144) / 3
  stats.forEach((stat, index) => {
    const x = 72 + columnWidth * index
    ctx.textAlign = 'left'
    ctx.fillStyle = 'rgba(248, 250, 252, 0.55)'
    ctx.font = `400 24px ${SANS}`
    ctx.fillText(stat.label, x, 702)
    ctx.fillStyle = '#f8fafc'
    ctx.font = `700 92px ${SERIF}`
    ctx.fillText(stat.value, x, 802)
    const valueWidth = ctx.measureText(stat.value).width
    ctx.fillStyle = 'rgba(232, 203, 166, 0.9)'
    ctx.font = `500 24px ${SANS}`
    ctx.fillText(stat.unit, x + valueWidth + 10, 802)
  })

  // 年度关键词
  const keywords =
    narrative?.keywords?.filter(Boolean) ??
    report.categoryDistribution
      .filter((item) => item.count > 0)
      .sort((a, b) => b.count - a.count)
      .map((item) => item.name)
      .slice(0, 4)
  if (keywords.length > 0) {
    ctx.fillStyle = 'rgba(248, 250, 252, 0.5)'
    ctx.font = `500 20px ${SANS}`
    drawSpacedText(ctx, 'KEYWORDS OF THE YEAR', 72, 886, 3)
    ctx.fillStyle = '#e8cba6'
    ctx.font = `700 40px ${SERIF}`
    const keywordText = keywords.map((word) => `#${word}`).join('  ')
    ctx.fillText(truncate(ctx, keywordText, W - 144), 72, 944)
  }

  // 年度高光卡片
  const allItems = report.sections.flatMap((section) => section.items)
  const highlight = allItems.find((item) => item.highlight) ?? allItems[0]
  if (highlight) {
    roundRect(ctx, 72, 1004, W - 144, 186, 24)
    ctx.fillStyle = 'rgba(248, 250, 252, 0.055)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.14)'
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.fillStyle = 'rgba(232, 203, 166, 0.9)'
    ctx.font = `500 20px ${SANS}`
    drawSpacedText(ctx, 'HIGHLIGHT OF THE YEAR', 104, 1052, 3)
    ctx.fillStyle = '#f8fafc'
    ctx.font = `700 36px ${SERIF}`
    const highlightLines = wrapLines(ctx, highlight.title, W - 144 - 64, 1)
    ctx.fillText(highlightLines[0] ?? highlight.title, 104, 1112)
    const sub = [highlight.dateLabel, highlight.subtitle || highlight.metric]
      .filter(Boolean)
      .join('  ·  ')
    if (sub) {
      ctx.fillStyle = 'rgba(248, 250, 252, 0.6)'
      ctx.font = `400 22px ${SANS}`
      ctx.fillText(truncate(ctx, sub, W - 144 - 64), 104, 1156)
    }
  }

  // 印章
  drawSeal(ctx, W - 184, 1300, 92, report.year)

  // 页脚
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = 'rgba(248, 250, 252, 0.42)'
  ctx.font = `400 20px ${SANS}`
  ctx.fillText('学生端档案管理系统 · 年度成长总结', 72, 1334)
  ctx.fillStyle = 'rgba(248, 250, 252, 0.32)'
  ctx.font = `400 18px ${SANS}`
  ctx.fillText(
    `生成于 ${report.generatedAt.slice(0, 10)}${student.college ? ` · ${student.college}` : ''}`,
    72,
    1368,
  )
  ctx.strokeStyle = 'rgba(212, 165, 116, 0.5)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(72, 1402)
  ctx.lineTo(192, 1402)
  ctx.stroke()

  return canvas.toDataURL('image/png')
}
