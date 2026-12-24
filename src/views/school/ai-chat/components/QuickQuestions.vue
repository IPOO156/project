<script setup lang="ts">
import type { Component } from 'vue'
import type { QuickQuestion } from '../ai-chat.types'
/**
 * QuickQuestions - 快捷问题胶囊区
 *
 * icon 标识映射到 lucide 图标（数据层保持纯净不引组件）
 * visible 由父组件控制（设置开关 + 首次提问后隐藏）
 */
import { Award, CheckCircle2, Clock, Download, FileText, Shield, Sparkles } from 'lucide-vue-next'

const props = defineProps<{
  questions: QuickQuestion[]
  visible: boolean
  /** 历史详情加载中禁用提问，与输入框共用同一把发送锁 */
  historyLoading?: boolean
}>()

const emit = defineEmits<{
  ask: [question: string]
}>()

const iconMap: Record<string, Component> = {
  file: FileText,
  award: Award,
  timeline: Clock,
  check: CheckCircle2,
  lock: Shield,
  download: Download,
  // 后端 FAQ 无图标字段，统一使用 Sparkles
  sparkles: Sparkles,
}

function getIcon(icon: string): Component {
  return iconMap[icon] || FileText
}
</script>

<template>
  <Transition name="qq">
    <div v-if="props.visible && props.questions.length" class="qq">
      <div class="qq__inner">
        <div class="qq__label">
          <span class="qq__dot" />
          常见问题
        </div>
        <div class="qq__list">
          <button
            v-for="(q, i) in props.questions"
            :key="q.id ?? i"
            class="qq__chip"
            :title="q.question"
            :disabled="historyLoading"
            @click="emit('ask', q.question)"
          >
            <component :is="getIcon(q.icon)" :size="16" />
            <span>{{ q.label }}</span>
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped lang="scss">
.qq {
  flex-shrink: 0;
  padding: $spacing-sm $spacing-xl;
  border-top: 1px solid var(--el-border-color-lighter);
  background: var(--el-bg-color-page);

  // 与消息列共用同一左边界
  &__inner {
    width: 100%;
  }

  &__label {
    display: flex;
    align-items: center;
    gap: $spacing-xs;
    font-size: $font-size-xs;
    color: var(--el-text-color-secondary);
    margin-bottom: $spacing-sm;
    font-weight: 500;
  }

  &__dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--mc-accent);
  }

  &__list {
    display: flex;
    flex-wrap: wrap;
    gap: $spacing-sm;
  }

  &__chip {
    display: inline-flex;
    align-items: center;
    gap: $spacing-xs;
    max-width: 100%;
    min-width: 0;
    padding: $spacing-xs $spacing-md;
    border: 1px solid var(--el-border-color);
    background: var(--el-bg-color);
    border-radius: $radius-2xl;
    font-size: $font-size-sm;
    color: var(--el-text-color-regular);
    cursor: pointer;
    @include transition-ui;

    &:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    &:hover:not(:disabled) {
      border-color: var(--mc-accent);
      color: var(--mc-primary);
      background: color-mix(in srgb, var(--mc-accent) 8%, transparent);
      transform: translateY(-1px);
    }

    // 管理员可配置 200 字问题，单行省略避免撑破胶囊
    span {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
}

/* 入场/退场 */
.qq-enter-active,
.qq-leave-active {
  @include transition-ui($duration-base);
}

.qq-enter-from,
.qq-leave-to {
  opacity: 0;
  transform: translateY(8px);
}
</style>
