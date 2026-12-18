// @vitest-environment jsdom
import type { Conversation } from '@/views/school/ai-chat/ai-chat.types'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createAIConversation,
  getAIConversationMessages,
  getAIConversations,
  regenerateAIMessage,
  sendAIMessageStream,
} from '@/shared/api/ai-chat'
import { resetUserScopedStores } from '@/stores/sessionReset'
import { useAIChat } from '@/views/school/ai-chat/composables/useAIChat'

vi.mock('@/shared/api/ai-chat', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/api/ai-chat')>()
  return {
    ...actual,
    createAIConversation: vi.fn(),
    getAIConversations: vi.fn(),
    getAIConversationMessages: vi.fn(),
    regenerateAIMessage: vi.fn(),
    sendAIMessageStream: vi.fn(),
  }
})

const mockedStream = vi.mocked(sendAIMessageStream)
const mockedCreate = vi.mocked(createAIConversation)
const mockedList = vi.mocked(getAIConversations)
const mockedHistory = vi.mocked(getAIConversationMessages)
const mockedRegenerate = vi.mocked(regenerateAIMessage)

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function conversation(id: number): Conversation {
  return {
    id,
    title: `会话 ${id}`,
    status: 1,
    statusLabel: '正常',
    createdAt: '2026-12-04T10:00:00+08:00',
  }
}

beforeEach(() => {
  setActivePinia(createPinia())
  // 每个用例从同一个模块级初始状态开始，同时中止可能残留的流并作废旧列表请求。
  useAIChat().reset()

  mockedStream.mockReset()
  mockedCreate.mockReset()
  mockedList.mockReset()
  mockedHistory.mockReset()
  mockedRegenerate.mockReset()

  mockedCreate.mockResolvedValue({
    conversationId: 7,
    title: '测试会话',
    status: 1,
    createdAt: '2026-12-04T10:00:00+08:00',
  })
  mockedList.mockResolvedValue({
    total: 0,
    list: [],
    pagination: { page: 1, per_page: 50, total: 0, total_pages: 0 },
  })
  mockedHistory.mockResolvedValue({ conversationId: 1, title: '历史', messages: [] })
  mockedRegenerate.mockResolvedValue({
    messageId: 101,
    role: 'assistant',
    content: '重新生成的回复',
    callStatus: 1,
    isRetry: true,
    createdAt: '2026-12-04T10:00:00+08:00',
  })
  mockedStream.mockImplementation(async (_cid, _text, handlers) => {
    handlers.onDone({ messageId: 500, role: 'assistant' })
  })
})

describe('useAIChat 失败重试', () => {
  it.each(['business', 'stream'] as const)(
    '上一轮成功、新一轮%s失败后，retry 重发本轮问题而不是重生成上一轮消息',
    async (failureKind) => {
      const failure = deferred<void>()
      mockedStream
        .mockImplementationOnce(async (_cid, _text, handlers) => {
          handlers.onDone({ messageId: 101, role: 'assistant' })
        })
        .mockImplementationOnce(async (_cid, _text, handlers) => {
          if (failureKind === 'stream') {
            handlers.onError('本轮流式回复失败')
            return
          }
          await failure.promise
          throw new Error('本轮业务失败')
        })
        .mockImplementationOnce(async (_cid, _text, handlers) => {
          handlers.onDone({ messageId: 202, role: 'assistant' })
        })

      const chat = useAIChat()
      await chat.sendMessage('上一轮问题')

      const sending = chat.sendMessage('本轮问题', {
        attachments: [
          {
            fileId: 55,
            fileName: '材料.pdf',
          },
        ],
      })
      await vi.waitFor(() => expect(mockedStream).toHaveBeenCalledTimes(2))
      if (failureKind === 'business') failure.reject(new Error('本轮业务失败'))
      await sending

      await chat.retry()

      expect(mockedRegenerate).not.toHaveBeenCalled()
      expect(mockedStream).toHaveBeenCalledTimes(3)
      expect(mockedStream.mock.calls[2]?.[1]).toBe('本轮问题')
      expect(mockedStream.mock.calls[2]?.[4]).toEqual([55])
    },
  )
})

describe('useAIChat 历史会话重试', () => {
  it('历史末尾用户消息尚无对应助手回复时，retry 重发该问题而不是更早的助手消息', async () => {
    mockedHistory.mockResolvedValueOnce({
      conversationId: 1,
      title: '历史',
      messages: [
        {
          id: 101,
          role: 'assistant',
          content: '上一轮回复',
          createdAt: '2026-12-04T10:00:00+08:00',
        },
        {
          id: 102,
          role: 'user',
          content: '最后一个未回答的问题',
          attachments: [{ fileId: 66, fileName: '附件.pdf' }],
          createdAt: '2026-12-04T10:01:00+08:00',
        },
      ],
    })

    const chat = useAIChat()
    chat.conversations.value = [conversation(1)]
    await chat.switchConversation(1)
    await chat.retry()

    expect(mockedRegenerate).not.toHaveBeenCalled()
    expect(mockedStream).toHaveBeenCalledTimes(1)
    expect(mockedStream.mock.calls[0]?.[1]).toBe('最后一个未回答的问题')
    expect(mockedStream.mock.calls[0]?.[4]).toEqual([66])
  })
})

describe('useAIChat 历史加载', () => {
  it('详情加载期间禁止发送，最新历史完成后恢复发送', async () => {
    const detail = deferred<Awaited<ReturnType<typeof getAIConversationMessages>>>()
    mockedHistory.mockReturnValueOnce(detail.promise)

    const chat = useAIChat()
    chat.conversations.value = [conversation(1)]

    const switching = chat.switchConversation(1)
    // 修复前发送不会被历史加载阻塞；先等待它结束，避免留下未完成的流。
    await chat.sendMessage('加载中的问题')
    const streamCallsDuringHistory = mockedStream.mock.calls.length
    const historyLoadingDuring = chat.historyLoading?.value

    detail.resolve({ conversationId: 1, title: '历史', messages: [] })
    await switching

    expect(streamCallsDuringHistory).toBe(0)
    expect(historyLoadingDuring).toBe(true)
    expect(chat.historyLoading?.value).toBe(false)

    await chat.sendMessage('加载后的问题')
    expect(mockedStream).toHaveBeenCalledTimes(1)
    expect(mockedStream.mock.calls[0]?.[1]).toBe('加载后的问题')
  })

  it('快速切换时只应用最新会话的历史响应', async () => {
    const firstDetail = deferred<Awaited<ReturnType<typeof getAIConversationMessages>>>()
    const secondDetail = deferred<Awaited<ReturnType<typeof getAIConversationMessages>>>()
    mockedHistory.mockReturnValueOnce(firstDetail.promise).mockReturnValueOnce(secondDetail.promise)

    const chat = useAIChat()
    chat.conversations.value = [conversation(1), conversation(2)]

    const firstSwitch = chat.switchConversation(1)
    const secondSwitch = chat.switchConversation(2)

    secondDetail.resolve({
      conversationId: 2,
      title: '第二会话',
      messages: [
        {
          id: 202,
          role: 'assistant',
          content: '第二会话回复',
          createdAt: '2026-12-04T10:00:00+08:00',
        },
      ],
    })
    await secondSwitch

    firstDetail.resolve({
      conversationId: 1,
      title: '第一会话',
      messages: [
        {
          id: 101,
          role: 'assistant',
          content: '第一会话旧回复',
          createdAt: '2026-12-04T10:00:00+08:00',
        },
      ],
    })
    await firstSwitch

    expect(chat.currentConversationId.value).toBe(2)
    expect(chat.messages.value.map((message) => message.content)).toEqual(['第二会话回复'])
    expect(chat.historyLoading?.value).toBe(false)
  })
})

describe('useAIChat 多实例共享', () => {
  it('抽屉与完整页看到同一份消息及 loading/isStreaming 状态', async () => {
    const gate = deferred<void>()
    mockedStream.mockImplementation(async (_cid, _text, handlers) => {
      handlers.onDone({ messageId: 303, role: 'assistant' })
      await gate.promise
    })

    const drawer = useAIChat()
    const page = useAIChat()
    const sending = drawer.sendMessage('共享问题')
    await vi.waitFor(() => expect(mockedStream).toHaveBeenCalledTimes(1))

    const pageSeesStreaming = page.isStreaming.value
    const pageSeesLoading = page.loading.value
    gate.resolve()
    await sending

    expect(drawer.messages.value).toBe(page.messages.value)
    expect(pageSeesStreaming).toBe(true)
    expect(pageSeesLoading).toBe(true)
    expect(page.messages.value.some((message) => message.content === '共享问题')).toBe(true)
    expect(page.messages.value.some((message) => message.id === '303')).toBe(true)
  })

  it('一端新建或清空会话，另一端立即同步；重复加载列表复用同一请求', async () => {
    const list = deferred<Awaited<ReturnType<typeof getAIConversations>>>()
    mockedList.mockReturnValueOnce(list.promise)
    const drawer = useAIChat()
    const page = useAIChat()

    const firstLoad = drawer.loadConversations()
    const secondLoad = page.loadConversations()
    expect(mockedList).toHaveBeenCalledTimes(1)
    list.resolve({
      total: 1,
      list: [conversation(1)],
      pagination: { page: 1, per_page: 50, total: 1, total_pages: 1 },
    })
    await Promise.all([firstLoad, secondLoad])

    await page.switchConversation(1)
    expect(drawer.currentConversationId.value).toBe(1)
    expect(drawer.messages.value.map((message) => message.id)).toEqual([])

    drawer.createConversation()
    expect(page.currentConversationId.value).toBeNull()
    expect(page.messages.value.map((message) => message.id)).toEqual(['welcome'])

    page.currentConversationId.value = 1
    page.messages.value.push({ id: 'draft', role: 'user', content: '待清空', time: '10:00' })
    drawer.clearMessages()
    expect(page.currentConversationId.value).toBeNull()
    expect(page.messages.value.map((message) => message.id)).toEqual(['welcome'])
  })

  it('任一端停止生成都会中断同一个活动流', async () => {
    const gate = deferred<void>()
    let signal: AbortSignal | undefined
    mockedStream.mockImplementation(async (_cid, _text, _handlers, abortSignal) => {
      signal = abortSignal
      await gate.promise
    })

    const drawer = useAIChat()
    const page = useAIChat()
    const sending = drawer.sendMessage('停止共享流')
    await vi.waitFor(() => expect(mockedStream).toHaveBeenCalledTimes(1))

    page.stopGeneration()
    const abortedByOtherInstance = signal?.aborted
    gate.resolve()
    await sending

    expect(abortedByOtherInstance).toBe(true)
    expect(page.isStreaming.value).toBe(false)
  })

  it('reset 使登出前的建会话与发送流程失效，不用旧账号会话继续请求', async () => {
    const creating = deferred<Awaited<ReturnType<typeof createAIConversation>>>()
    mockedCreate.mockReturnValueOnce(creating.promise)
    const chat = useAIChat()
    const sending = chat.sendMessage('登出前的问题')
    await vi.waitFor(() => expect(mockedCreate).toHaveBeenCalledTimes(1))

    chat.reset()
    creating.resolve({
      conversationId: 88,
      title: '旧账号会话',
      status: 1,
      createdAt: '2026-12-04T10:00:00+08:00',
    })
    await sending

    expect(chat.currentConversationId.value).toBeNull()
    expect(mockedStream).not.toHaveBeenCalled()
    expect(chat.messages.value.map((message) => message.id)).toEqual(['welcome'])
    expect(chat.loading.value).toBe(false)
  })

  it('reset 使登出前发出的会话列表响应失效，不回填旧账号数据', async () => {
    const oldList = deferred<Awaited<ReturnType<typeof getAIConversations>>>()
    mockedList.mockReturnValueOnce(oldList.promise)
    const chat = useAIChat()
    const loadingList = chat.loadConversations()

    chat.reset?.()
    oldList.resolve({
      total: 1,
      list: [conversation(99)],
      pagination: { page: 1, per_page: 50, total: 1, total_pages: 1 },
    })
    await loadingList

    expect(chat.conversations.value).toEqual([])
  })

  it('集中账号重置会清空 AI 会话、消息和当前会话绑定', () => {
    const chat = useAIChat()
    chat.conversations.value = [conversation(1)]
    chat.currentConversationId.value = 1
    chat.messages.value.push({ id: 'local', role: 'user', content: '旧账号问题', time: '10:00' })

    resetUserScopedStores()

    expect(chat.conversations.value).toEqual([])
    expect(chat.currentConversationId.value).toBeNull()
    expect(chat.messages.value).toHaveLength(1)
    expect(chat.messages.value[0]?.id).toBe('welcome')
    expect(chat.loading.value).toBe(false)
    expect(chat.isStreaming.value).toBe(false)
    expect(chat.error.value).toBe(false)
  })
})
