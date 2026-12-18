import type {
  AIConversationMessage,
  AIRegenerateResult,
  AISendMessageResult,
  ChatAttachment,
  ChatMessage,
  Conversation,
  MessageFeedback,
  RichContent,
} from '../ai-chat.types'
/**
 * useAIChat - AI 助手对话核心 composable
 *
 * 前端优先接入后端真实接口（见《学生端接口文档》九、AI 对话模块）：
 *   - 会话列表/切换/删除 → getAIConversations / getAIConversationMessages / deleteAIConversation
 *   - 发送消息 → sendAIMessage（会话不存在时先 createAIConversation）
 *   - 重新生成 → regenerateAIMessage
 *
 * 后端不可用（网络错误 / 超时 / 接口未实现 404 / 网关 5xx 非业务响应）时，
 * 回退本地模拟回复与知识库逻辑并在消息上标注“离线模式”，保证纯前端也能演示。
 *
 * 状态设计：
 * - 会话、消息、请求控制器与代次均为模块级共享，AIChatDrawer 与 AIChat
 *   独立页始终展示同一会话，同一时刻只有一个活动流
 * - 旧 API 签名不变：sendMessage(text) / clearMessages() / formatTime
 *   AIChatDrawer 解构 { messages, loading, sendMessage } 零改动
 */
import { ElMessage } from 'element-plus'
import { ref } from 'vue'
// 真实接口 + 本地模拟回复（离线回退）与反馈占位实现
import {
  AIStreamPreflightError,
  submitFeedback as apiSubmitFeedback,
  createAIConversation,
  deleteAIConversation,
  getAIConversationMessages,
  getAIConversations,
  regenerateAIMessage,
  renameAIConversation,
  sendAIMessage,
  sendAIMessageStream,
} from '@/shared/api/ai-chat'
import { parseMarkdownToRichContent } from '../utils/richText'

// 重新导出类型，保持旧的 `import type { ChatMessage } from './useAIChat'` 可用
export type { ChatMessage, Conversation, MessageFeedback, RichContent }

/** 欢迎消息工厂（每次返回新对象，避免引用共享） */
function createWelcomeMessages(): ChatMessage[] {
  return [
    {
      id: 'welcome',
      role: 'ai',
      content:
        '你好！我是你的档案智能助手，可以帮你解答关于个人档案、奖项申报、成长记录等方面的问题。',
      time: formatTime(new Date()),
    },
  ]
}

/** 格式化时间 HH:mm */
function formatTime(date: Date): string {
  return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
}

/**
 * 判断错误是否属于“后端不可用”（应回退离线模式）：
 *   - 请求超时（ECONNABORTED）
 *   - 无 HTTP 响应（axios 网络层错误，如 ERR_NETWORK）
 *   - 404（接口未实现/路径不存在）
 *   - 5xx 且响应体非业务 JSON（如开发环境后端未启动，vite proxy 返回失败态）
 * 其余错误（拦截器转出的业务错误 code!=0、参数校验失败等）视为真实错误，走既有错误重试 UI。
 */
function isBackendUnavailable(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const e = err as { code?: string; response?: { status?: number; data?: unknown } }
  if (e.code === 'ECONNABORTED') return true
  if (!e.response) {
    // 拦截器把业务错误转成无 code 的普通 Error；带 code 的则多为 axios 网络层错误
    return typeof e.code === 'string' && e.code.length > 0
  }
  const status = e.response.status ?? 0
  if (status === 404) return true
  if (status >= 500) {
    const data = e.response.data
    return !(data && typeof data === 'object' && 'code' in data)
  }
  return false
}

// ── 模块级会话状态：抽屉与完整页必须共享同一份消息、请求和当前会话 ──
const conversations = ref<Conversation[]>([])
const currentConversationId = ref<number | null>(null)
const messages = ref<ChatMessage[]>(createWelcomeMessages())
const loading = ref(false)
/** 当前是否正在流式生成（用于发送/停止按钮切换） */
const isStreaming = ref(false)
/** 最近一次 AI 请求是否失败（用于展示“重新生成”重试入口） */
const error = ref(false)
/**
 * 当前是否处于离线回退状态：后端不可用、回复由本地模拟产生时为 true。
 * 用于顶栏展示真实连接状态，避免离线时仍显示“在线”。
 */
const offlineMode = ref(false)
/** 历史详情加载中：此时禁止发送，避免旧详情覆盖刚发出的消息 */
const historyLoading = ref(false)
/** 当前流式请求的中断控制器（停止生成 / 切换会话 / 清空时中断） */
let abortController: AbortController | null = null
/** 最近一次提问文本（无可重生成的本轮助手消息时，重发该问题） */
let lastUserText = ''
/** 最近一次提问的附件 ID（重新发送时需一并带上） */
let lastUserAttachmentIds: number[] = []
/** 本轮最近一条可重新生成的助手消息；新问题发出时立即失效 */
let lastAssistantMessageId: number | null = null
/**
 * 会话代次：发送/重生成/历史详情请求发起时捕获，响应写回前校验。
 * 清空、新建、切换会话都会递增，晚到的旧回复直接丢弃，避免落进新会话。
 */
let conversationEpoch = 0
/** 会话列表请求代次：账号 reset 后，旧账号的列表响应不得回填 */
let conversationListEpoch = 0
/** 进行中的会话列表请求，供多个挂载点复用，避免重复拉取 */
let conversationsRequest: Promise<void> | null = null

export function useAIChat() {
  /** 追加用户消息气泡（附件先在本地展示，后端只接收 attachmentIds） */
  function pushUserMessage(text: string, attachments: ChatAttachment[] = []) {
    messages.value.push({
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
      time: formatTime(new Date()),
      attachments: attachments.length ? attachments : undefined,
    })
  }

  /** 追加 AI 失败提示气泡，并标记错误状态 */
  function pushErrorMessage() {
    error.value = true
    messages.value.push({
      id: `ai-error-${Date.now()}`,
      role: 'ai',
      content: '抱歉，AI 助手暂时无法响应，请稍后重试。',
      time: formatTime(new Date()),
    })
  }

  /** 离线回退：调用本地模拟回复，并标记“离线模式” */
  async function requestOfflineReply(text: string): Promise<ChatMessage> {
    // 动态加载避免 sessionReset → useAIChat → offlineChat → stores → userStore 的初始化循环。
    const { sendMessage: apiSendMessageOffline } = await import('../services/offlineChat')
    const result = await apiSendMessageOffline(text)
    return {
      id: result.message.id,
      role: 'ai',
      content: result.message.content,
      time: result.message.time,
      richContent: result.message.richContent,
      offline: true,
    }
  }

  /** 确保当前会话存在；等待创建期间若已切换/清空/登出，则返回 null 并放弃本次请求 */
  async function ensureConversation(epoch: number): Promise<number | null> {
    if (epoch !== conversationEpoch) return null
    let cid = currentConversationId.value
    if (cid == null) {
      const conv = await createAIConversation()
      if (epoch !== conversationEpoch) return null
      cid = conv.conversationId
      currentConversationId.value = cid
      void loadConversations()
    }
    return cid
  }

  /** 在线发送（同步接口，作为旧后端/流式不可用时的降级路径）：返回助手消息 */
  async function requestOnlineReply(
    text: string,
    attachmentIds: number[] | undefined,
    epoch: number,
  ): Promise<ChatMessage | null> {
    const cid = await ensureConversation(epoch)
    if (cid == null || epoch !== conversationEpoch) return null
    const res: AISendMessageResult = await sendAIMessage(cid, text, attachmentIds)
    if (epoch !== conversationEpoch) return null
    offlineMode.value = false
    // 后端返回结构化富文本时优先按块渲染；未返回或 blocks 为空再退回本地 markdown 解析
    const richContent = res.richContent?.blocks?.length
      ? res.richContent
      : parseMarkdownToRichContent(res.content)
    return {
      id: String(res.messageId),
      role: 'ai',
      content: res.content,
      richContent,
      time: formatTime(new Date()),
    }
  }

  /** 中断当前流式请求（切换会话 / 清空 / 新建对话时调用） */
  function abortActiveStream() {
    conversationEpoch += 1
    abortController?.abort()
    abortController = null
    isStreaming.value = false
  }

  /** 标记用户主动停止：保留已收到的片段，未收到任何内容则移除空气泡 */
  function markStopped(msg: ChatMessage) {
    msg.streaming = false
    msg.stopped = true
    if (!msg.content) {
      const idx = messages.value.indexOf(msg)
      if (idx !== -1) messages.value.splice(idx, 1)
    }
  }

  /** 旧后端尚未实现流式接口（404/405/415） */
  function isStreamEndpointMissing(err: unknown): boolean {
    return (
      err instanceof AIStreamPreflightError &&
      (err.status === 404 || err.status === 405 || err.status === 415)
    )
  }

  /**
   * 流式请求彻底失败时的降级：
   * - 旧后端没有 /messages/stream → 退回同步接口，与改造前体验一致
   * - 后端不可用（网络/超时/5xx）→ 退回离线模拟回复
   * - 其余真实业务错误 → 错误气泡 + 重新生成入口
   */
  async function fallbackReply(
    text: string,
    streamError: unknown,
    attachmentIds: number[] | undefined,
    epoch: number,
  ) {
    let err = streamError
    if (isStreamEndpointMissing(err)) {
      try {
        const reply = await requestOnlineReply(text, attachmentIds, epoch)
        if (!reply || epoch !== conversationEpoch) return
        messages.value.push(reply)
        lastAssistantMessageId = Number(reply.id) || null
        error.value = false
        return
      } catch (syncErr) {
        if (epoch !== conversationEpoch) return
        err = syncErr
      }
    }
    if (isBackendUnavailable(err)) {
      const reply = await requestOfflineReply(text)
      if (epoch !== conversationEpoch) return
      offlineMode.value = true
      messages.value.push(reply)
      lastAssistantMessageId = null
      error.value = false
    } else if (epoch === conversationEpoch) {
      ElMessage.error(err instanceof Error ? err.message : '网络错误')
      pushErrorMessage()
    }
  }

  /**
   * 流式请求 AI 回复（9.4.1）：
   * 先插入助手占位气泡，delta 逐段追加；done 回填真实 messageId 供反馈/重新生成；
   * 用户停止或流未建立时按 markStopped / fallbackReply 收尾。
   */
  async function requestStreamingReply(text: string, attachmentIds?: number[]) {
    // 每次发送都是新一代请求：即使上一轮刚 done，也不能让旧 messageId 参与本轮重试。
    const epoch = ++conversationEpoch
    const placeholder: ChatMessage = {
      id: `ai-stream-${Date.now()}`,
      role: 'ai',
      content: '',
      time: formatTime(new Date()),
      streaming: true,
    }
    messages.value.push(placeholder)
    // 必须从数组中读回响应式代理再改字段：直接改 push 进去的原始对象不会触发重渲染，
    // 流式增量会全部看不到。
    const streamMsg = messages.value[messages.value.length - 1]
    const controller = new AbortController()
    abortController = controller
    isStreaming.value = true

    try {
      const cid = await ensureConversation(epoch)
      if (cid == null || epoch !== conversationEpoch) return
      await sendAIMessageStream(
        cid,
        text,
        {
          onDelta(chunk) {
            if (epoch === conversationEpoch) streamMsg.content += chunk
          },
          onDone(payload) {
            if (epoch !== conversationEpoch) return
            streamMsg.id = String(payload.messageId)
            streamMsg.streaming = false
            streamMsg.richContent = parseMarkdownToRichContent(streamMsg.content)
            streamMsg.time = formatTime(
              payload.createdAt ? new Date(payload.createdAt) : new Date(),
            )
            lastAssistantMessageId = payload.messageId
            offlineMode.value = false
            // 首条消息后后端会生成会话标题，刷新左侧列表（标题/最后时间/排序）
            void loadConversations()
          },
          onError(message) {
            if (epoch !== conversationEpoch) return
            streamMsg.streaming = false
            streamMsg.failed = true
            if (!streamMsg.content) {
              streamMsg.content = '抱歉，AI 助手暂时无法响应，请稍后重试。'
            }
            error.value = true
            ElMessage.error(message)
          },
        },
        controller.signal,
        attachmentIds,
      )
      if (controller.signal.aborted) markStopped(streamMsg)
    } catch (err) {
      if (controller.signal.aborted) {
        markStopped(streamMsg)
        return
      }
      // 流未建立成功：移除占位，按旧策略降级
      const idx = messages.value.indexOf(streamMsg)
      if (idx !== -1) messages.value.splice(idx, 1)
      await fallbackReply(text, err, attachmentIds, epoch)
    } finally {
      // 仅当前流仍是活跃流时复位，避免中断后新请求被旧请求的 finally 清掉
      if (abortController === controller) {
        abortController = null
        isStreaming.value = false
        loading.value = false
      }
      streamMsg.streaming = false
    }
  }

  /** 请求 AI 回复并写入消息列表；成功/离线回退清除错误状态，真实业务错误展示错误气泡 */
  async function requestAIReply(text: string, attachmentIds?: number[]) {
    if (loading.value || historyLoading.value) return
    // 新问题/重发开始后，上一轮助手消息不再属于本轮可 regenerate 对象。
    lastAssistantMessageId = null
    loading.value = true
    error.value = false
    try {
      await requestStreamingReply(text, attachmentIds)
    } finally {
      // 活跃流已在 requestStreamingReply 内复位；中断场景由调用方复位 loading
      if (isStreaming.value === false && abortController === null) loading.value = false
    }
  }

  /** 停止当前流式生成（仅中断本地连接；后端不会落库这条助手消息） */
  function stopGeneration() {
    abortController?.abort()
  }

  /** 重新生成：调用后端 regenerateAIMessage，失败时按同样策略回退 */
  async function requestRegenerate(cid: number, messageId: number) {
    if (loading.value || historyLoading.value) return
    const epoch = ++conversationEpoch
    // 本次 regenerate 再失败时，下一次 retry 应重发用户问题而非反复 regenerate 旧消息。
    lastAssistantMessageId = null
    loading.value = true
    try {
      const res: AIRegenerateResult = await regenerateAIMessage(cid, messageId)
      if (epoch !== conversationEpoch) return
      offlineMode.value = false
      lastAssistantMessageId = res.messageId
      const richContent = res.richContent?.blocks?.length
        ? res.richContent
        : parseMarkdownToRichContent(res.content)
      messages.value.push({
        id: String(res.messageId),
        role: 'ai',
        content: res.content,
        richContent,
        time: formatTime(new Date()),
      })
      error.value = false
    } catch (err) {
      if (epoch !== conversationEpoch) return
      if (isBackendUnavailable(err)) {
        const reply = await requestOfflineReply(lastUserText)
        if (epoch !== conversationEpoch) return
        offlineMode.value = true
        messages.value.push(reply)
        lastAssistantMessageId = null
        error.value = false
      } else {
        pushErrorMessage()
      }
    } finally {
      if (epoch === conversationEpoch) loading.value = false
    }
  }

  /**
   * 发送消息（真实接口优先，后端不可用时回退本地模拟回复）
   * - AIChatDrawer 调用 sendMessage(text) → 默认走 API
   * - AIChat 独立页可传 { delay } 控制思考动画时长（仅 UI 效果，与 API 响应无关）
   * - attachments 为已上传成功的附件（fileId 来自 POST /common/upload），请求只带 ID
   */
  async function sendMessage(
    text: string,
    _options?: { delay?: number; attachments?: ChatAttachment[] },
  ) {
    const trimmed = text.trim()
    if (!trimmed || loading.value || historyLoading.value) return

    const attachments = _options?.attachments ?? []
    lastUserText = trimmed
    lastUserAttachmentIds = attachments.map((a) => a.fileId)
    pushUserMessage(trimmed, attachments)
    await requestAIReply(trimmed, lastUserAttachmentIds)
  }

  /** 重新生成最近一次 AI 回复（在线有真实消息 ID 时走 regenerateAIMessage） */
  async function retry() {
    if (loading.value || historyLoading.value || !lastUserText) return
    const last = messages.value[messages.value.length - 1]
    if (last && last.role === 'ai' && (last.id.startsWith('ai-error-') || last.failed)) {
      messages.value.pop()
    }
    error.value = false
    const cid = currentConversationId.value
    const messageId = lastAssistantMessageId
    if (cid != null && messageId != null) {
      await requestRegenerate(cid, messageId)
    } else {
      await requestAIReply(lastUserText, lastUserAttachmentIds)
    }
  }

  /**
   * 清空消息（恢复欢迎语）— 旧 API 不变
   *
   * 同时解除当前会话绑定：清空后再发消息会新建后端会话，
   * 避免下一条消息继续追加到旧会话、切回历史时旧消息“复活”。
   * 旧会话本身仍保留在历史列表中，可手动删除。
   */
  function clearMessages() {
    abortActiveStream()
    messages.value = createWelcomeMessages()
    loading.value = false
    error.value = false
    lastAssistantMessageId = null
    lastUserText = ''
    lastUserAttachmentIds = []
    currentConversationId.value = null
    historyLoading.value = false
  }

  // ── 会话管理（真实接口）──

  /** 加载会话列表（GET /ai/conversations）；并发调用复用同一请求 */
  async function loadConversations() {
    if (conversationsRequest) return conversationsRequest
    const listEpoch = conversationListEpoch
    const request = (async () => {
      try {
        const res = await getAIConversations({ page: 1, per_page: 50 })
        if (listEpoch !== conversationListEpoch) return
        conversations.value = res.list ?? []
      } catch {
        if (listEpoch !== conversationListEpoch) return
        conversations.value = []
        offlineMode.value = true
      } finally {
        // reset 会递增 listEpoch 并开启新一代请求，旧请求不能清空新请求的复用锁。
        if (listEpoch === conversationListEpoch) conversationsRequest = null
      }
    })()
    conversationsRequest = request
    return request
  }

  /** 新建对话：重置为欢迎语；会话由后端在首条消息发送时按需创建 */
  function createConversation(): null {
    abortActiveStream()
    currentConversationId.value = null
    lastAssistantMessageId = null
    messages.value = createWelcomeMessages()
    error.value = false
    loading.value = false
    historyLoading.value = false
    lastUserText = ''
    lastUserAttachmentIds = []
    return null
  }

  /** 切换到指定历史对话（GET /ai/conversations/{id}/messages） */
  async function switchConversation(id: number) {
    const conv = conversations.value.find((c) => c.id === id)
    if (!conv) return
    // 切换会话即中断并作废在途请求：晚到的旧回复不得落入本次会话
    abortActiveStream()
    const epoch = conversationEpoch
    currentConversationId.value = id
    lastAssistantMessageId = null
    lastUserText = ''
    lastUserAttachmentIds = []
    loading.value = false
    error.value = false
    historyLoading.value = true
    try {
      const detail = await getAIConversationMessages(id)
      // 快速连点多个会话：只有仍是本次选择时才应用结果；加载期间禁止发送，
      // 因此这里可以整体替换消息，不会覆盖用户刚发出的新问题。
      if (epoch !== conversationEpoch || currentConversationId.value !== id) return
      const list: AIConversationMessage[] = detail.messages
      let lastUserIndex = -1
      for (let i = list.length - 1; i >= 0; i -= 1) {
        if (list[i]?.role === 'user') {
          lastUserIndex = i
          break
        }
      }
      // 只允许 regenerate 最后一条用户消息之后的助手回复；末尾用户消息未获回答时应重发。
      const lastAssistant = [...list.slice(lastUserIndex + 1)]
        .reverse()
        .find((m) => m.role === 'assistant')
      const lastUser = lastUserIndex >= 0 ? list[lastUserIndex] : undefined
      lastAssistantMessageId = lastAssistant ? lastAssistant.id : null
      lastUserText = lastUser?.content ?? ''
      lastUserAttachmentIds = lastUser?.attachments?.map((a) => a.fileId) ?? []
      messages.value = list.map((m) => {
        const isAi = m.role === 'assistant'
        const richContent = isAi
          ? m.richContent?.blocks?.length
            ? m.richContent
            : parseMarkdownToRichContent(m.content)
          : undefined
        return {
          id: String(m.id),
          role: isAi ? ('ai' as const) : ('user' as const),
          content: m.content,
          richContent,
          time: formatTime(new Date(m.createdAt)),
          attachments: m.attachments?.length ? m.attachments : undefined,
          // 回显已提交反馈（后端 MessageItem 补 feedback 字段后生效；未返回/未反馈为 null）
          feedback: m.feedback ?? null,
        }
      })
    } catch {
      if (epoch === conversationEpoch && currentConversationId.value === id) {
        messages.value = createWelcomeMessages()
        lastAssistantMessageId = null
        lastUserText = ''
        lastUserAttachmentIds = []
      }
    } finally {
      // 旧请求的 finally 不得提前解除最新会话的加载锁。
      if (epoch === conversationEpoch && currentConversationId.value === id) {
        historyLoading.value = false
      }
    }
  }

  /** 删除指定历史对话（DELETE /ai/conversations/{id}），返回是否真的删除成功 */
  async function deleteConversation(id: number): Promise<boolean> {
    const idx = conversations.value.findIndex((c) => c.id === id)
    if (idx === -1) return true
    try {
      await deleteAIConversation(id)
    } catch {
      // 服务端删除失败时保留本地会话，由调用方提示，避免伪删除
      return false
    }
    conversations.value.splice(idx, 1)
    if (currentConversationId.value === id) {
      clearMessages()
    }
    return true
  }

  /**
   * 重命名历史对话（PUT /ai/conversations/{id}）
   * 乐观更新本地标题；后端失败不回滚（接口未实现时静默降级）。
   */
  async function renameConversation(id: number, title: string) {
    const conv = conversations.value.find((c) => c.id === id)
    if (!conv) return
    const trimmed = title.trim()
    if (!trimmed) return
    const oldTitle = conv.title
    conv.title = trimmed
    try {
      await renameAIConversation(id, trimmed)
    } catch {
      // 后端未实现重命名接口时回滚本地标题，避免与服务端不一致
      conv.title = oldTitle
    }
  }

  /** 账号切换/登出时清空全部 AI 会话状态，并使旧账号的列表与详情响应失效 */
  function reset() {
    conversationListEpoch += 1
    conversationsRequest = null
    conversations.value = []
    offlineMode.value = false
    clearMessages()
  }

  /** 设置消息反馈（真实消息走 POST /ai/messages/{messageId}/feedback 持久化；离线/本地消息仅本地切换） */
  async function setFeedback(msgId: string, feedback: MessageFeedback) {
    const msg = messages.value.find((m) => m.id === msgId)
    if (!msg) return
    // 再次点击同一反馈则取消
    const newFeedback = msg.feedback === feedback ? null : feedback
    msg.feedback = newFeedback
    // 仅对后端真实消息（数字 messageId）上报反馈；离线模拟/欢迎语/错误气泡等本地消息
    // 无后端消息 ID，上报会返回「消息不存在」，只做本地切换
    if (newFeedback && /^\d+$/.test(msgId)) {
      apiSubmitFeedback(Number(msgId), newFeedback).catch(() => {})
    }
  }

  return {
    // 旧 API（不变）
    messages,
    loading,
    sendMessage,
    clearMessages,
    formatTime,
    // 流式
    isStreaming,
    stopGeneration,
    // 新增 API
    error,
    offlineMode,
    retry,
    conversations,
    currentConversationId,
    historyLoading,
    loadConversations,
    reset,
    createConversation,
    switchConversation,
    deleteConversation,
    renameConversation,
    setFeedback,
  }
}
