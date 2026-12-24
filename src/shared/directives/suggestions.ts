import type { Directive } from 'vue'
import type { SuggestionField } from '@/shared/api/common'
import { getSuggestions } from '@/shared/api/common'

/** 输入联想防抖时长：与文档要求一致（300ms） */
const DEBOUNCE_MS = 300
const MAX_PANEL_HEIGHT = 264
const VIEWPORT_GAP = 8

interface PreviousAria {
  autocomplete: string | null
  expanded: string | null
  controls: string | null
  haspopup: string | null
  browserAutocomplete: string | null
}

interface SuggestionState {
  input: HTMLInputElement | HTMLTextAreaElement
  panel: HTMLDivElement
  field: SuggestionField
  options: string[]
  activeIndex: number
  open: boolean
  timer: ReturnType<typeof setTimeout> | null
  blurTimer: ReturnType<typeof setTimeout> | null
  controller: AbortController | null
  seq: number
  suppressInput: boolean
  composing: boolean
  previousAria: PreviousAria
  onInput: () => void
  onFocus: () => void
  onBlur: () => void
  onKeydown: (event: Event) => void
  onCompositionStart: () => void
  onCompositionEnd: () => void
  onScroll: () => void
  onResize: () => void
  onDocPointerDown: (event: PointerEvent) => void
}

const states = new WeakMap<HTMLElement, SuggestionState>()
let nextId = 0
let activeState: SuggestionState | null = null

function actualInput(host: HTMLElement): HTMLInputElement | HTMLTextAreaElement | null {
  if (host instanceof HTMLInputElement || host instanceof HTMLTextAreaElement) return host
  return host.querySelector('input:not([type="hidden"]), textarea')
}

function isCanceled(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: string }).code === 'ERR_CANCELED'
  )
}

function clearTimer(state: SuggestionState) {
  if (state.timer) {
    clearTimeout(state.timer)
    state.timer = null
  }
}

function clearBlurTimer(state: SuggestionState) {
  if (state.blurTimer) {
    clearTimeout(state.blurTimer)
    state.blurTimer = null
  }
}

function createStateNode(text: string): HTMLDivElement {
  const node = document.createElement('div')
  node.className = 'mc-suggest-panel__state'
  node.textContent = text
  return node
}

function renderOptions(state: SuggestionState) {
  const items = state.options.map((value, index) => {
    const item = document.createElement('button')
    item.type = 'button'
    item.className = 'mc-suggest-panel__item'
    item.dataset.index = String(index)
    item.setAttribute('role', 'option')
    item.setAttribute('aria-selected', 'false')
    item.title = value
    item.textContent = value
    return item
  })
  state.panel.replaceChildren(...items)
}

function syncActive(state: SuggestionState) {
  const nodes = state.panel.querySelectorAll<HTMLElement>('.mc-suggest-panel__item')
  nodes.forEach((node, index) => {
    const active = index === state.activeIndex
    node.classList.toggle('is-active', active)
    node.setAttribute('aria-selected', String(active))
    if (active) node.scrollIntoView({ block: 'nearest' })
  })
}

function positionPanel(state: SuggestionState) {
  if (!state.open) return
  const rect = state.input.getBoundingClientRect()
  const viewportWidth = window.innerWidth
  const viewportHeight = window.innerHeight
  const width = Math.min(Math.max(rect.width, 180), viewportWidth - VIEWPORT_GAP * 2)
  state.panel.style.width = `${width}px`
  state.panel.style.left = `${Math.max(
    VIEWPORT_GAP,
    Math.min(rect.left, viewportWidth - width - VIEWPORT_GAP),
  )}px`

  const height = Math.min(state.panel.offsetHeight, MAX_PANEL_HEIGHT)
  let top = rect.bottom + 4
  if (top + height > viewportHeight - VIEWPORT_GAP) {
    const above = rect.top - 4 - height
    if (above >= VIEWPORT_GAP) top = above
  }
  state.panel.style.top = `${Math.max(VIEWPORT_GAP, top)}px`
}

function hidePanel(state: SuggestionState) {
  if (!state.open && state.panel.hidden) return
  state.open = false
  state.activeIndex = -1
  state.panel.hidden = true
  state.input.setAttribute('aria-expanded', 'false')
  if (activeState === state) activeState = null
}

function showPanel(state: SuggestionState) {
  if (!state.input.isConnected) return
  if (activeState && activeState !== state) hidePanel(activeState)
  activeState = state
  state.open = true
  state.panel.hidden = false
  state.input.setAttribute('aria-expanded', 'true')
  positionPanel(state)
}

function setInputValue(state: SuggestionState, value: string) {
  const { input } = state
  state.suppressInput = true
  try {
    const proto =
      input instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set
    if (setter) setter.call(input, value)
    else input.value = value
    input.dispatchEvent(new Event('input', { bubbles: true }))
  } finally {
    state.suppressInput = false
  }
}

function selectOption(state: SuggestionState, value: string) {
  setInputValue(state, value)
  state.options = []
  state.panel.replaceChildren()
  hidePanel(state)
}

async function load(state: SuggestionState, keyword: string) {
  state.controller?.abort()
  const controller = new AbortController()
  state.controller = controller
  const seq = ++state.seq

  if (document.activeElement === state.input && state.options.length === 0) {
    state.panel.replaceChildren(createStateNode('搜索中…'))
    showPanel(state)
  }

  try {
    const values = await getSuggestions(state.field, keyword, 10, controller.signal)
    if (seq !== state.seq) return
    const options = Array.isArray(values)
      ? values.filter(
          (value): value is string => typeof value === 'string' && Boolean(value.trim()),
        )
      : []
    state.options = options
    state.activeIndex = -1

    if (document.activeElement !== state.input || options.length === 0) {
      state.panel.replaceChildren()
      hidePanel(state)
      return
    }
    renderOptions(state)
    showPanel(state)
  } catch (error) {
    if (seq !== state.seq || isCanceled(error)) return
    // 联想是输入增强：接口不可用时保留普通输入，不弹错误、不清空用户内容。
    state.options = []
    state.panel.replaceChildren()
    hidePanel(state)
  }
}

function clearOptions(state: SuggestionState) {
  state.options = []
  state.activeIndex = -1
  state.panel.replaceChildren()
  hidePanel(state)
}

function scheduleLoad(state: SuggestionState, delay: number) {
  clearTimer(state)
  state.timer = setTimeout(() => {
    state.timer = null
    if (!state.input.isConnected) return
    const keyword = state.input.value.trim()
    if (!keyword) {
      state.controller?.abort()
      state.controller = null
      clearOptions(state)
      return
    }
    void load(state, keyword)
  }, delay)
}

function resetSuggestions(state: SuggestionState) {
  clearTimer(state)
  state.controller?.abort()
  state.controller = null
  state.seq += 1
  clearOptions(state)
}

/**
 * v-suggest="'competition'"：为现有 el-input / 原生 input 接入统一输入联想。
 * 使用自绘浮层而不是原生 datalist，保证样式与项目一致、无原生箭头，且能跟随每次输入持续刷新。
 * 失败时静默降级为普通输入框，不阻断提交。
 */
export const vSuggest: Directive<HTMLElement, SuggestionField> = {
  mounted(host, binding) {
    const input = actualInput(host)
    if (!input || !binding.value) return

    const panel = document.createElement('div')
    const panelId = `mc-suggest-panel-${++nextId}`
    panel.id = panelId
    panel.className = 'mc-suggest-panel'
    panel.setAttribute('role', 'listbox')
    panel.hidden = true
    document.body.appendChild(panel)

    const previousAria: PreviousAria = {
      autocomplete: input.getAttribute('aria-autocomplete'),
      expanded: input.getAttribute('aria-expanded'),
      controls: input.getAttribute('aria-controls'),
      haspopup: input.getAttribute('aria-haspopup'),
      browserAutocomplete: input.getAttribute('autocomplete'),
    }
    input.setAttribute('aria-autocomplete', 'list')
    input.setAttribute('aria-expanded', 'false')
    input.setAttribute('aria-controls', panelId)
    input.setAttribute('aria-haspopup', 'listbox')
    // 关闭浏览器原生自动填充弹层，避免和自定义联想面板叠加
    input.setAttribute('autocomplete', 'off')

    const state: SuggestionState = {
      input,
      panel,
      field: binding.value,
      options: [],
      activeIndex: -1,
      open: false,
      timer: null,
      blurTimer: null,
      controller: null,
      seq: 0,
      suppressInput: false,
      composing: false,
      previousAria,
      onInput: () => {
        if (state.suppressInput || state.composing) return
        if (!state.input.value.trim()) {
          resetSuggestions(state)
          return
        }
        state.controller?.abort()
        state.controller = null
        state.seq += 1
        // 输入已变化，旧关键词的联想项立即失效，避免误选过期候选
        clearOptions(state)
        scheduleLoad(state, DEBOUNCE_MS)
      },
      onFocus: () => {
        clearBlurTimer(state)
      },
      onBlur: () => {
        clearBlurTimer(state)
        state.blurTimer = setTimeout(() => {
          state.blurTimer = null
          if (document.activeElement !== state.input) hidePanel(state)
        }, 120)
      },
      onKeydown: (event) => {
        const { key } = event as KeyboardEvent
        if (key === 'Escape') {
          if (state.open) {
            event.preventDefault()
            hidePanel(state)
          }
          return
        }
        if (key === 'Tab') {
          hidePanel(state)
          return
        }
        if (!state.open || state.options.length === 0) return
        if (key === 'ArrowDown') {
          event.preventDefault()
          state.activeIndex =
            state.activeIndex >= state.options.length - 1 ? 0 : state.activeIndex + 1
          syncActive(state)
          return
        }
        if (key === 'ArrowUp') {
          event.preventDefault()
          state.activeIndex =
            state.activeIndex <= 0 ? state.options.length - 1 : state.activeIndex - 1
          syncActive(state)
          return
        }
        if (key === 'Enter' && state.activeIndex >= 0) {
          const value = state.options[state.activeIndex]
          if (typeof value === 'string') {
            event.preventDefault()
            selectOption(state, value)
          }
        }
      },
      onCompositionStart: () => {
        state.composing = true
      },
      onCompositionEnd: () => {
        state.composing = false
        if (!state.input.value.trim()) {
          resetSuggestions(state)
          return
        }
        state.controller?.abort()
        state.controller = null
        state.seq += 1
        clearOptions(state)
        scheduleLoad(state, DEBOUNCE_MS)
      },
      onScroll: () => {
        if (state.open) positionPanel(state)
      },
      onResize: () => {
        if (state.open) positionPanel(state)
      },
      onDocPointerDown: (event) => {
        const target = event.target as Node | null
        if (!target) return
        if (target === state.input || state.panel.contains(target)) return
        hidePanel(state)
      },
    }

    panel.addEventListener('pointerdown', (event) => {
      const target = (event.target as HTMLElement | null)?.closest<HTMLElement>(
        '.mc-suggest-panel__item',
      )
      if (!target) return
      // 鼠标按下时保持输入框焦点；触摸端直接在 pointerdown 完成选择，避免 click 被抑制
      if (event.pointerType === 'mouse') event.preventDefault()
      const index = Number(target.dataset.index)
      const value = state.options[index]
      if (typeof value === 'string') selectOption(state, value)
    })
    panel.addEventListener('click', (event) => {
      const target = (event.target as HTMLElement | null)?.closest<HTMLElement>(
        '.mc-suggest-panel__item',
      )
      if (!target) return
      const index = Number(target.dataset.index)
      const value = state.options[index]
      if (typeof value === 'string') selectOption(state, value)
    })

    input.addEventListener('input', state.onInput)
    input.addEventListener('focus', state.onFocus)
    input.addEventListener('blur', state.onBlur)
    input.addEventListener('keydown', state.onKeydown)
    input.addEventListener('compositionstart', state.onCompositionStart)
    input.addEventListener('compositionend', state.onCompositionEnd)
    window.addEventListener('scroll', state.onScroll, true)
    window.addEventListener('resize', state.onResize)
    document.addEventListener('pointerdown', state.onDocPointerDown, true)
    states.set(host, state)
  },
  updated(host, binding) {
    const state = states.get(host)
    if (!state) return
    if (!binding.value) {
      resetSuggestions(state)
      return
    }
    if (state.field === binding.value) return
    state.field = binding.value
    resetSuggestions(state)
  },
  unmounted(host) {
    const state = states.get(host)
    if (!state) return
    clearTimer(state)
    clearBlurTimer(state)
    state.controller?.abort()
    hidePanel(state)
    state.input.removeEventListener('input', state.onInput)
    state.input.removeEventListener('focus', state.onFocus)
    state.input.removeEventListener('blur', state.onBlur)
    state.input.removeEventListener('keydown', state.onKeydown)
    state.input.removeEventListener('compositionstart', state.onCompositionStart)
    state.input.removeEventListener('compositionend', state.onCompositionEnd)
    window.removeEventListener('scroll', state.onScroll, true)
    window.removeEventListener('resize', state.onResize)
    document.removeEventListener('pointerdown', state.onDocPointerDown, true)
    state.panel.remove()

    const { previousAria } = state
    const restore = (name: string, value: string | null) => {
      if (value === null) state.input.removeAttribute(name)
      else state.input.setAttribute(name, value)
    }
    restore('aria-autocomplete', previousAria.autocomplete)
    restore('aria-expanded', previousAria.expanded)
    restore('aria-controls', previousAria.controls)
    restore('aria-haspopup', previousAria.haspopup)
    restore('autocomplete', previousAria.browserAutocomplete)
    states.delete(host)
  },
}
