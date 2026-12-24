// @vitest-environment jsdom
import type { SeasonMilestone } from '@/views/school/annual-report/components/SeasonSwitcher.types'
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, defineComponent, h, nextTick } from 'vue'
import SeasonSwitcher from '@/views/school/annual-report/components/SeasonSwitcher.vue'

const items: SeasonMilestone[] = [
  {
    quarter: 'Q1',
    date: '01 — 03 月',
    title: '从一个想法，到一次出发',
    description: '完成核心产品架构升级。',
    tag: '产品焕新',
    stat: '12',
    statLabel: '个城市完成业务布局',
  },
  {
    quarter: 'Q2',
    date: '04 — 06 月',
    title: '越过边界，与更大的世界连接',
    description: '客户服务网络扩展至全国。',
    tag: '市场拓展',
    stat: '300+',
    statLabel: '家生态合作伙伴',
  },
  {
    quarter: 'Q3',
    date: '07 — 09 月',
    title: '把难题，变成前进的阶梯',
    description: '重点项目集中交付。',
    tag: '技术攻坚',
    stat: '99.99%',
    statLabel: '核心服务可用性',
  },
  {
    quarter: 'Q4',
    date: '10 — 12 月',
    title: '收获不是终点，而是新的起点',
    description: '年度客户大会顺利举行。',
    tag: '价值共创',
    stat: '860',
    statLabel: '名同事并肩同行',
  },
]

let app: ReturnType<typeof createApp> | null = null
let host: HTMLDivElement | null = null

function mount(data: SeasonMilestone[], onUpdate?: (index: number) => void) {
  host = document.createElement('div')
  document.body.appendChild(host)
  app = createApp(
    defineComponent({
      setup() {
        return () =>
          h(SeasonSwitcher, {
            items: data,
            'onUpdate:modelValue': onUpdate,
          })
      },
    }),
  )
  app.mount(host)
  return host
}

afterEach(() => {
  app?.unmount()
  host?.remove()
  app = null
  host = null
})

function tabsOf(el: HTMLElement): HTMLButtonElement[] {
  return [...el.querySelectorAll<HTMLButtonElement>('[role="tab"]')]
}

describe('seasonSwitcher 季度切换', () => {
  it('默认展示第一季，标签与面板 ARIA 对应', async () => {
    const el = mount(items)
    await nextTick()

    const tabs = tabsOf(el)
    expect(tabs).toHaveLength(4)
    expect(tabs[0]?.getAttribute('aria-selected')).toBe('true')
    expect(tabs[0]?.tabIndex).toBe(0)
    expect(tabs[1]?.getAttribute('aria-selected')).toBe('false')
    expect(tabs[1]?.tabIndex).toBe(-1)

    const panel = el.querySelector('[role="tabpanel"]')
    expect(panel?.getAttribute('aria-labelledby')).toBe(tabs[0]?.id)
    expect(el.querySelector('.season-spread__art')?.getAttribute('data-quarter')).toBe('Q1')
    expect(el.querySelector('.season-spread__copy h3')?.textContent).toBe('从一个想法，到一次出发')
    expect(el.querySelector('.season-stat strong')?.textContent).toBe('12')
    expect(el.querySelector('.season-arrows > span')?.textContent).toBe('01 / 04')
  })

  it('点击标签切换季度并抛出 update:modelValue', async () => {
    const emitted: number[] = []
    const el = mount(items, (index) => emitted.push(index))
    await nextTick()

    tabsOf(el)[1]?.click()
    await nextTick()

    expect(emitted).toEqual([1])
    expect(tabsOf(el)[1]?.getAttribute('aria-selected')).toBe('true')
    expect(el.querySelector('.season-spread__art')?.getAttribute('data-quarter')).toBe('Q2')
    expect(el.querySelector('.season-spread__copy h3')?.textContent).toBe(
      '越过边界，与更大的世界连接',
    )
    expect(el.querySelector('.season-stat strong')?.textContent).toBe('300+')
    expect(el.querySelector('.season-arrows > span')?.textContent).toBe('02 / 04')
  })

  it('键盘左右方向键循环切换，Home/End 跳转首尾', async () => {
    const el = mount(items)
    await nextTick()
    const activeTab = () => el.querySelector<HTMLButtonElement>('.season-tab.is-active')

    activeTab()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
    await nextTick()
    expect(el.querySelector('.season-spread__art')?.getAttribute('data-quarter')).toBe('Q4')

    activeTab()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await nextTick()
    expect(el.querySelector('.season-spread__art')?.getAttribute('data-quarter')).toBe('Q1')

    activeTab()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
    await nextTick()
    expect(el.querySelector('.season-spread__art')?.getAttribute('data-quarter')).toBe('Q4')

    activeTab()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
    await nextTick()
    expect(el.querySelector('.season-spread__art')?.getAttribute('data-quarter')).toBe('Q1')
  })

  it('上一章 / 下一章按钮可循环切换', async () => {
    const el = mount(items)
    await nextTick()

    const prev = el.querySelector<HTMLButtonElement>('button[aria-label="上一季度"]')
    const next = el.querySelector<HTMLButtonElement>('button[aria-label="下一季度"]')

    prev?.click()
    await nextTick()
    expect(el.querySelector('.season-arrows > span')?.textContent).toBe('04 / 04')

    next?.click()
    await nextTick()
    expect(el.querySelector('.season-arrows > span')?.textContent).toBe('01 / 04')
  })

  it('数据为空时展示空态且不渲染标签', async () => {
    const el = mount([])
    await nextTick()

    expect(tabsOf(el)).toHaveLength(0)
    expect(el.querySelector('[role="tabpanel"]')).toBeNull()
    expect(el.querySelector('.season-empty')?.textContent).toContain('暂无可展示的季度篇章')
  })
})
