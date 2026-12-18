<script setup lang="ts">
import type { Conversation } from '../ai-chat.types'
/**
 * ChatSidebar - 左侧历史对话栏
 *
 * - 顶部品牌标识
 * - 新建对话按钮
 * - 历史对话列表（active 高亮 + 左侧金条 + hover 删除）
 * - 底部用户信息 + 设置入口
 */
import { MessageSquare, Pencil, Plus, Settings, Sparkles, Trash2 } from 'lucide-vue-next'
import { ref } from 'vue'

const props = defineProps<{
  conversations: Conversation[]
  currentId: number | null
  userName: string
  userAvatar?: string
  userRole?: string
}>()

const emit = defineEmits<{
  newchat: []
  switch: [id: number]
  delete: [id: number]
  rename: [id: number, title: string]
  opensettings: []
}>()

/** 正在编辑的对话 id，null 表示无编辑 */
const editingId = ref<number | null>(null)
/** 编辑中的标题 */
const editTitle = ref('')

function handleDelete(e: MouseEvent, id: number) {
  e.stopPropagation()
  emit('delete', id)
}

/** 进入编辑模式 */
function handleRenameStart(e: MouseEvent, conv: Conversation) {
  e.stopPropagation()
  editingId.value = conv.id
  editTitle.value = conv.title
}

/** 提交重命名（回车或失焦） */
function handleRenameConfirm(id: number) {
  const title = editTitle.value.trim()
  if (title && title !== props.conversations.find((c) => c.id === id)?.title) {
    emit('rename', id, title)
  }
  editingId.value = null
}

/** 取消编辑（Esc） */
function handleRenameCancel() {
  editingId.value = null
}

/** 会话标题兜底：后端可能返回空标题，避免列表出现空白行 */
function displayTitle(conv: Conversation): string {
  return conv.title?.trim() || '未命名对话'
}

/** 会话时间展示：优先最近消息时间，回退创建时间 */
function formatConvTime(conv: Conversation): string {
  const raw = conv.lastMessageTime || conv.createdAt
  if (!raw) return ''
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return ''
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${d.getMonth() + 1}/${d.getDate()} ${hh}:${mm}`
}
</script>

<template>
  <aside class="cs">
    <!-- 品牌标识 -->
    <div class="cs__brand">
      <div class="cs__brand-icon">
        <Sparkles :size="20" />
      </div>
      <div class="cs__brand-text">
        <div class="cs__brand-title">档案智能助手</div>
      </div>
    </div>

    <!-- 新建对话 -->
    <button class="cs__new" @click="emit('newchat')">
      <Plus :size="16" />
      <span>新建对话</span>
    </button>

    <!-- 历史列表 -->
    <div class="cs__history">
      <div class="cs__history-label">
        <MessageSquare :size="16" />
        历史对话
      </div>

      <div v-if="props.conversations.length === 0" class="cs__empty">暂无历史对话</div>

      <ul v-else class="cs__list" role="listbox" aria-label="历史对话">
        <li
          v-for="conv in props.conversations"
          :key="conv.id"
          class="cs__item"
          :class="{ 'is-active': conv.id === props.currentId }"
          role="option"
          tabindex="0"
          :aria-selected="conv.id === props.currentId"
          :title="displayTitle(conv)"
          @click="emit('switch', conv.id)"
          @keydown.enter.self="emit('switch', conv.id)"
          @keydown.space.prevent.self="emit('switch', conv.id)"
        >
          <!-- 编辑模式：输入框 -->
          <input
            v-if="editingId === conv.id"
            v-model="editTitle"
            class="cs__item-input"
            autocomplete="off"
            :placeholder="displayTitle(conv)"
            @click.stop
            @keydown.enter="handleRenameConfirm(conv.id)"
            @keydown.esc="handleRenameCancel"
            @blur="handleRenameConfirm(conv.id)"
          />
          <!-- 非编辑模式：标题 + 时间 -->
          <template v-else>
            <span class="cs__item-title">{{ displayTitle(conv) }}</span>
            <span class="cs__item-time">{{ formatConvTime(conv) }}</span>
          </template>
          <!-- 操作按钮组 -->
          <div class="cs__item-actions">
            <button
              class="cs__item-btn"
              title="重命名"
              aria-label="重命名对话"
              @click="handleRenameStart($event, conv)"
            >
              <Pencil :size="16" />
            </button>
            <button
              class="cs__item-btn cs__item-btn--del"
              title="删除"
              aria-label="删除对话"
              @click="handleDelete($event, conv.id)"
            >
              <Trash2 :size="16" />
            </button>
          </div>
        </li>
      </ul>
    </div>

    <!-- 底部用户信息 + 设置 -->
    <div class="cs__footer">
      <div class="cs__user">
        <div class="cs__user-avatar">
          <img v-if="props.userAvatar" :src="props.userAvatar" alt="头像" />
          <span v-else>{{ (props.userName || '我').charAt(0) }}</span>
        </div>
        <div class="cs__user-info">
          <div class="cs__user-name">
            {{ props.userName || '同学' }}
          </div>
          <div class="cs__user-role">
            {{ props.userRole || '学生' }}
          </div>
        </div>
        <button class="cs__settings" title="设置" aria-label="设置" @click="emit('opensettings')">
          <Settings :size="16" />
        </button>
      </div>
    </div>
  </aside>
</template>

<style scoped lang="scss">
.cs {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--el-bg-color);
  border-right: 1px solid var(--el-border-color-lighter);
  overflow: hidden;

  &__brand {
    display: flex;
    align-items: center;
    gap: $spacing-sm;
    padding: $spacing-lg $spacing-md;
    flex-shrink: 0;
  }

  &__brand-icon {
    width: 36px;
    height: 36px;
    border-radius: $radius-lg;
    background: linear-gradient(135deg, var(--mc-primary), var(--mc-primary-light));
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  &__brand-title {
    font-size: $font-size-sm;
    font-weight: 600;
    color: var(--el-text-color-primary);
  }

  &__new {
    display: flex;
    align-items: center;
    gap: $spacing-xs;
    margin: 0 $spacing-md $spacing-sm;
    padding: $spacing-sm $spacing-md;
    border: 1px dashed var(--el-border-color);
    background: var(--el-bg-color);
    border-radius: $radius-base;
    font-size: $font-size-sm;
    color: var(--el-text-color-regular);
    cursor: pointer;
    @include transition-ui;
    flex-shrink: 0;

    &:hover {
      border-color: var(--mc-accent);
      color: var(--mc-primary);
      background: color-mix(in srgb, var(--mc-accent) 6%, transparent);
    }
  }

  &__history {
    flex: 1;
    overflow-y: auto;
    padding: 0 $spacing-sm;
    min-height: 0;
  }

  &__history-label {
    display: flex;
    align-items: center;
    gap: $spacing-xs;
    padding: $spacing-sm $spacing-sm $spacing-xs;
    font-size: $font-size-xs;
    color: var(--el-text-color-secondary);
    font-weight: 500;
  }

  &__empty {
    padding: $spacing-xl $spacing-md;
    text-align: center;
    font-size: $font-size-xs;
    color: var(--el-text-color-placeholder);
  }

  &__list {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  &__item {
    position: relative;
    padding: $spacing-sm $spacing-md;
    padding-right: 66px;
    border-radius: $radius-base;
    cursor: pointer;
    transition: background $duration-fast $ease-standard;
    display: flex;
    flex-direction: column;
    gap: 4px;

    &:hover {
      background: var(--el-fill-color-light);
    }

    &.is-active {
      background: var(--el-fill-color);

      &::before {
        content: '';
        position: absolute;
        left: 0;
        top: 50%;
        transform: translateY(-50%);
        width: 3px;
        height: 60%;
        background: var(--mc-accent);
        border-radius: 6px;
      }
    }
  }

  &__item-input {
    width: 100%;
    border: 1px solid var(--mc-accent);
    border-radius: $radius-sm;
    padding: 4px 8px;
    font-size: $font-size-sm;
    background: var(--el-bg-color);
    outline: none;
    color: var(--el-text-color-primary);
  }

  &__item-title {
    font-size: $font-size-sm;
    color: var(--el-text-color-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__item-time {
    font-size: $font-size-xs;
    color: var(--el-text-color-secondary);
  }

  &__item-actions {
    position: absolute;
    right: 4px;
    top: 50%;
    transform: translateY(-50%);
    display: flex;
    gap: 1px;
    opacity: 0;
    transition: opacity $duration-fast $ease-standard;
  }

  // 键盘聚焦到操作按钮时同样可见；触屏无 hover 时常驻
  &__item:hover &__item-actions,
  &__item:focus-within &__item-actions {
    opacity: 1;
  }

  @media (hover: none) {
    &__item-actions {
      opacity: 1;
    }
  }

  &__item-btn {
    width: 28px;
    height: 28px;
    border: none;
    background: transparent;
    border-radius: $radius-sm;
    color: var(--el-text-color-secondary);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    @include transition-ui;

    &:hover {
      background: var(--el-fill-color);
      color: var(--mc-primary);
    }

    &--del:hover {
      background: rgba($color-danger, 0.1);
      color: $color-danger-text;
    }
  }

  &__footer {
    flex-shrink: 0;
    padding: $spacing-sm;
    border-top: 1px solid var(--el-border-color-lighter);
  }

  &__user {
    display: flex;
    align-items: center;
    gap: $spacing-sm;
    padding: $spacing-xs $spacing-sm;
    border-radius: $radius-base;
  }

  &__user-avatar {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: linear-gradient(135deg, var(--mc-accent), var(--mc-accent-light));
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: $font-size-sm;
    font-weight: 600;
    overflow: hidden;
    flex-shrink: 0;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__user-info {
    flex: 1;
    min-width: 0;
  }

  &__user-name {
    font-size: $font-size-sm;
    color: var(--el-text-color-primary);
    font-weight: 500;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__user-role {
    font-size: $font-size-xs;
    color: var(--el-text-color-secondary);
  }

  &__settings {
    width: 30px;
    height: 30px;
    border: none;
    background: transparent;
    border-radius: $radius-base;
    color: var(--el-text-color-secondary);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    @include transition-ui;

    &:hover {
      background: var(--el-fill-color-light);
      color: var(--mc-primary);
    }
  }
}
</style>
