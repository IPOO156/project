// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref } from 'vue'
import ChatInput from '@/views/school/ai-chat/components/ChatInput.vue'
import QuickQuestions from '@/views/school/ai-chat/components/QuickQuestions.vue'

let app: ReturnType<typeof createApp> | null = null
let host: HTMLDivElement | null = null

afterEach(() => {
  app?.unmount()
  host?.remove()
  app = null
  host = null
})

describe('chatInput 历史加载', () => {
  it('加载中禁用输入与发送，回车也不会发送；加载完成后恢复', async () => {
    const historyLoading = ref(true)
    const onSend = vi.fn()
    host = document.createElement('div')
    document.body.appendChild(host)
    app = createApp(
      defineComponent({
        setup() {
          return () =>
            h(ChatInput, {
              loading: false,
              historyLoading: historyLoading.value,
              onSend,
            })
        },
      }),
    )
    app.mount(host)
    await nextTick()

    const textarea = host.querySelector('textarea') as HTMLTextAreaElement
    const sendButton = host.querySelector('button[aria-label="发送"]') as HTMLButtonElement

    expect(textarea.disabled).toBe(true)
    expect(sendButton.disabled).toBe(true)

    textarea.value = '历史加载中的问题'
    textarea.dispatchEvent(new Event('input', { bubbles: true }))
    textarea.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    )
    expect(onSend).not.toHaveBeenCalled()

    historyLoading.value = false
    await nextTick()
    expect(textarea.disabled).toBe(false)
    expect(sendButton.disabled).toBe(false)

    textarea.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    )
    expect(onSend).toHaveBeenCalledTimes(1)
    expect(onSend.mock.calls[0]?.[0]).toBe('历史加载中的问题')
  })

  it('历史加载中禁用快捷问题，完成后可点击', async () => {
    const historyLoading = ref(true)
    const onAsk = vi.fn()
    host = document.createElement('div')
    document.body.appendChild(host)
    app = createApp({
      render() {
        return h(QuickQuestions, {
          questions: [{ id: 1, label: '问题', question: '快捷问题', icon: 'sparkles' }],
          visible: true,
          historyLoading: historyLoading.value,
          onAsk,
        })
      },
    })
    app.mount(host)
    await nextTick()

    const chip = host.querySelector('button.qq__chip') as HTMLButtonElement
    expect(chip.disabled).toBe(true)
    chip.click()
    expect(onAsk).not.toHaveBeenCalled()

    historyLoading.value = false
    await nextTick()
    expect(chip.disabled).toBe(false)
    chip.click()
    expect(onAsk).toHaveBeenCalledWith('快捷问题')
  })
})
