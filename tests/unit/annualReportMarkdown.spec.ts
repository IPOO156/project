import { describe, expect, it } from 'vitest'
import { parseInline, parseMarkdown } from '@/views/school/annual-report/utils/markdown'

describe('parseInline', () => {
  it('解析加粗、斜体、行内代码', () => {
    expect(parseInline('这是**重点**内容')).toEqual([
      { text: '这是' },
      { text: '重点', bold: true },
      { text: '内容' },
    ])
    expect(parseInline('*斜体* 与 `code`')).toEqual([
      { text: '斜体', italic: true },
      { text: ' 与 ' },
      { text: 'code', code: true },
    ])
  })

  it('只解析 http(s) 链接，且不解析其他协议', () => {
    expect(parseInline('详见 [学校官网](https://example.edu.cn)')).toEqual([
      { text: '详见 ' },
      { text: '学校官网', href: 'https://example.edu.cn' },
    ])
    expect(parseInline('[危险](javascript:alert(1))')).toEqual([
      { text: '[危险](javascript:alert(1))' },
    ])
  })

  it('未闭合的标记按普通文本保留', () => {
    expect(parseInline('**未闭合')).toEqual([{ text: '**未闭合' }])
  })
})

describe('parseMarkdown', () => {
  it('解析标题与段落，中文软换行不插入空格', () => {
    const blocks = parseMarkdown('# 年度标题\n\n第一行\n第二行\n\n## 章节')
    expect(blocks[0]).toMatchObject({ type: 'heading', level: 1 })
    expect(blocks[1]).toMatchObject({ type: 'paragraph' })
    if (blocks[1].type === 'paragraph') {
      expect(blocks[1].segments.map((s) => s.text).join('')).toBe('第一行第二行')
    }
    expect(blocks[2]).toMatchObject({ type: 'heading', level: 2 })
  })

  it('解析表格（含表头、数据行与单元格加粗）', () => {
    const blocks = parseMarkdown(
      ['| 指标 | 数值 |', '| --- | --- |', '| 成长记录 | **20** |', '| 荣誉 | 8 |'].join('\n'),
    )
    expect(blocks).toHaveLength(1)
    const table = blocks[0]
    expect(table.type).toBe('table')
    if (table.type === 'table') {
      expect(table.headers.map((cell) => cell.map((s) => s.text).join(''))).toEqual([
        '指标',
        '数值',
      ])
      expect(table.rows).toHaveLength(2)
      expect(table.rows[0]?.[1]).toEqual([{ text: '20', bold: true }])
    }
  })

  it('解析无序/有序列表与缩进层级', () => {
    const blocks = parseMarkdown('- 一级\n  - 二级\n- 一级二\n\n1. 第一步\n2. 第二步')
    expect(blocks[0]).toMatchObject({ type: 'list', ordered: false })
    if (blocks[0].type === 'list') {
      expect(blocks[0].items.map((item) => item.level)).toEqual([0, 1, 0])
    }
    expect(blocks[1]).toMatchObject({ type: 'list', ordered: true })
    if (blocks[1].type === 'list') {
      expect(blocks[1].items).toHaveLength(2)
    }
  })

  it('解析引用、分隔线与代码块', () => {
    const blocks = parseMarkdown('> 金句\n> 第二行\n\n---\n\n```js\nconst a = 1\n```')
    expect(blocks[0]).toMatchObject({ type: 'quote' })
    if (blocks[0].type === 'quote') {
      expect(blocks[0].paragraphs[0]?.map((s) => s.text).join('')).toBe('金句第二行')
    }
    expect(blocks[1]).toEqual({ type: 'divider' })
    expect(blocks[2]).toEqual({ type: 'code', lang: 'js', content: 'const a = 1' })
  })

  it('空输入返回空数组，HTML 标签仅作为文本保留', () => {
    expect(parseMarkdown('')).toEqual([])
    const blocks = parseMarkdown('<script>alert(1)</script>')
    expect(blocks[0]).toMatchObject({ type: 'paragraph' })
    if (blocks[0].type === 'paragraph') {
      expect(blocks[0].segments).toEqual([{ text: '<script>alert(1)</script>' }])
    }
  })
})
