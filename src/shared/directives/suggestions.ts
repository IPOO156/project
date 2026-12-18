import type { Directive } from 'vue'
import type { SuggestionField } from '@/shared/api/common'
import { getSuggestions } from '@/shared/api/common'

interface SuggestionState {
  input: HTMLInputElement | HTMLTextAreaElement
  list: HTMLDataListElement
  field: SuggestionField
  timer: ReturnType<typeof setTimeout> | null
  controller: AbortController | null
  seq: number
  loadedKeyword: string | null
  onInput: () => void
  onFocus: () => void
}

const states = new WeakMap<HTMLElement, SuggestionState>()
let nextId = 0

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

async function load(state: SuggestionState, keyword: string) {
  state.controller?.abort()
  const controller = new AbortController()
  state.controller = controller
  const seq = ++state.seq
  try {
    const values = await getSuggestions(state.field, keyword, 10, controller.signal)
    if (seq !== state.seq) return
    const options = Array.isArray(values)
      ? values.filter(
          (value): value is string => typeof value === 'string' && Boolean(value.trim()),
        )
      : []
    state.list.replaceChildren(
      ...options.map((value) => {
        const option = document.createElement('option')
        option.value = value
        return option
      }),
    )
    state.loadedKeyword = keyword
  } catch (error) {
    if (seq !== state.seq || isCanceled(error)) return
    // 联想是输入增强：接口不可用时保留普通输入，不弹错误、不清空用户内容。
    state.list.replaceChildren()
  }
}

function scheduleLoad(state: SuggestionState, delay: number) {
  clearTimer(state)
  state.timer = setTimeout(() => {
    state.timer = null
    void load(state, state.input.value.trim())
  }, delay)
}

/**
 * v-suggest="'competition'"：为现有 el-input / 原生 input 接入统一输入联想。
 * 使用原生 datalist，不改变表单值、样式和提交逻辑；失败时静默降级。
 */
export const vSuggest: Directive<HTMLElement, SuggestionField> = {
  mounted(host, binding) {
    const input = actualInput(host)
    if (!input || !binding.value) return

    const list = document.createElement('datalist')
    const listId = `mc-suggestions-${++nextId}`
    list.id = listId
    const previousList = input.getAttribute('list')
    input.setAttribute('list', listId)
    host.appendChild(list)

    const state: SuggestionState = {
      input,
      list,
      field: binding.value,
      timer: null,
      controller: null,
      seq: 0,
      loadedKeyword: null,
      onInput: () => scheduleLoad(state, 300),
      onFocus: () => {
        const keyword = input.value.trim()
        if (state.loadedKeyword !== keyword) scheduleLoad(state, 0)
      },
    }
    input.addEventListener('input', state.onInput)
    input.addEventListener('focus', state.onFocus)
    states.set(host, state)
    if (previousList) input.dataset.previousList = previousList
  },
  updated(host, binding) {
    const state = states.get(host)
    if (!state || !binding.value || state.field === binding.value) return
    state.field = binding.value
    state.loadedKeyword = null
    state.list.replaceChildren()
    scheduleLoad(state, 0)
  },
  unmounted(host) {
    const state = states.get(host)
    if (!state) return
    clearTimer(state)
    state.controller?.abort()
    state.input.removeEventListener('input', state.onInput)
    state.input.removeEventListener('focus', state.onFocus)
    const previousList = state.input.dataset.previousList
    if (previousList) state.input.setAttribute('list', previousList)
    else state.input.removeAttribute('list')
    state.list.remove()
    states.delete(host)
  },
}
