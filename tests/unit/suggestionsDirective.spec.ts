// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, withDirectives } from 'vue'
import { vSuggest } from '@/shared/directives/suggestions'

const api = vi.hoisted(() => ({
  getSuggestions: vi.fn(),
}))

vi.mock('@/shared/api/common', () => ({
  getSuggestions: api.getSuggestions,
}))

let app: ReturnType<typeof createApp> | null = null
let host: HTMLDivElement | null = null
let input: HTMLInputElement | null = null

function mountInput() {
  host = document.createElement('div')
  document.body.appendChild(host)
  app = createApp({
    render: () => withDirectives(h('input'), [[vSuggest, 'competition']]),
  })
  app.mount(host)
  input = host.querySelector('input')
  if (!input) throw new Error('input not mounted')
  return input
}

function panelEl(): HTMLElement | null {
  return document.querySelector<HTMLElement>('.mc-suggest-panel')
}

function panelItems(): string[] {
  return Array.from(panelEl()?.querySelectorAll('.mc-suggest-panel__item') ?? []).map(
    (node) => node.textContent ?? '',
  )
}

async function triggerInput(el: HTMLInputElement, value: string) {
  el.value = value
  el.dispatchEvent(new Event('input', { bubbles: true }))
  await nextTick()
}

beforeEach(() => {
  vi.useFakeTimers()
  api.getSuggestions.mockReset()
  HTMLElement.prototype.scrollIntoView = vi.fn()
})

afterEach(() => {
  app?.unmount()
  host?.remove()
  app = null
  host = null
  input = null
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('v-suggest 输入联想指令', () => {
  it('聚焦不请求，输入后防抖请求并渲染自定义面板', async () => {
    api.getSuggestions.mockResolvedValue(['Adobe', 'Autodesk'])
    const el = mountInput()

    el.focus()
    await nextTick()
    expect(api.getSuggestions).not.toHaveBeenCalled()
    expect(panelEl()?.hidden).toBe(true)

    await triggerInput(el, 'a')
    expect(api.getSuggestions).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(300)
    await nextTick()

    expect(api.getSuggestions).toHaveBeenCalledTimes(1)
    expect(api.getSuggestions.mock.calls[0]?.[0]).toBe('competition')
    expect(api.getSuggestions.mock.calls[0]?.[1]).toBe('a')
    expect(panelEl()?.hidden).toBe(false)
    expect(panelItems()).toEqual(['Adobe', 'Autodesk'])
    expect(el.getAttribute('list')).toBeNull()
    expect(document.querySelectorAll('datalist')).toHaveLength(0)
    expect(el.getAttribute('autocomplete')).toBe('off')
  })

  it('连续输入只按最终关键词请求，并丢弃过期响应', async () => {
    const deferredOld: { resolve?: (value: string[]) => void } = {}
    api.getSuggestions.mockImplementation((_field: string, keyword: string) => {
      if (keyword === 'a') {
        return new Promise<string[]>((resolve) => {
          deferredOld.resolve = resolve
        })
      }
      return Promise.resolve(['ACM-ICPC'])
    })
    const el = mountInput()
    el.focus()

    await triggerInput(el, 'a')
    await vi.advanceTimersByTimeAsync(300)
    await triggerInput(el, 'ac')
    await vi.advanceTimersByTimeAsync(300)
    await nextTick()

    expect(api.getSuggestions).toHaveBeenLastCalledWith(
      'competition',
      'ac',
      10,
      expect.any(AbortSignal),
    )
    expect(panelItems()).toEqual(['ACM-ICPC'])

    deferredOld.resolve?.(['旧结果'])
    await Promise.resolve()
    await nextTick()
    expect(panelItems()).toEqual(['ACM-ICPC'])
  })

  it('清空输入立即关闭面板并取消请求', async () => {
    api.getSuggestions.mockResolvedValue(['Adobe'])
    const el = mountInput()
    el.focus()

    await triggerInput(el, 'a')
    await vi.advanceTimersByTimeAsync(300)
    await nextTick()
    expect(panelEl()?.hidden).toBe(false)

    await triggerInput(el, '')
    expect(panelEl()?.hidden).toBe(true)
    expect(panelItems()).toEqual([])
    const callsBefore = api.getSuggestions.mock.calls.length
    await vi.advanceTimersByTimeAsync(300)
    expect(api.getSuggestions.mock.calls.length).toBe(callsBefore)
  })

  it('支持键盘上下选择与 Enter 回填', async () => {
    api.getSuggestions.mockResolvedValue(['Adobe', 'Autodesk'])
    const el = mountInput()
    el.focus()

    await triggerInput(el, 'a')
    await vi.advanceTimersByTimeAsync(300)
    await nextTick()

    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    await nextTick()
    expect(panelEl()?.querySelector('.is-active')?.textContent).toBe('Adobe')

    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await nextTick()
    expect(el.value).toBe('Adobe')
    expect(panelEl()?.hidden).toBe(true)
  })

  it('触摸端 pointerdown 可直接选中联想项', async () => {
    api.getSuggestions.mockResolvedValue(['Adobe', 'Autodesk'])
    const el = mountInput()
    el.focus()

    await triggerInput(el, 'a')
    await vi.advanceTimersByTimeAsync(300)
    await nextTick()

    const item = panelEl()?.querySelector<HTMLElement>('.mc-suggest-panel__item')
    if (!item) throw new Error('suggestion item not found')
    const event = new Event('pointerdown', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'pointerType', { value: 'touch' })
    item.dispatchEvent(event)
    await nextTick()

    expect(el.value).toBe('Adobe')
    expect(panelEl()?.hidden).toBe(true)
  })

  it('卸载时移除面板并恢复输入框属性', async () => {
    const el = mountInput()
    expect(el.getAttribute('aria-expanded')).toBe('false')
    expect(el.getAttribute('autocomplete')).toBe('off')

    app?.unmount()
    app = null
    await nextTick()

    expect(panelEl()).toBeNull()
    expect(el.getAttribute('aria-expanded')).toBeNull()
    expect(el.getAttribute('autocomplete')).toBeNull()
  })
})
