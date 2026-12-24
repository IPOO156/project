<script setup lang="ts">
import { ArrowRight, Sparkles, X } from 'lucide-vue-next'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useUserStore } from '@/stores/useUserStore'

const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  confirm: []
}>()

const userStore = useUserStore()
const year = new Date().getFullYear()
const owner = computed(() => userStore.userName || '同学')
const confirmRef = ref<HTMLButtonElement | null>(null)
let previousOverflow = ''

const features = ['年度数字', 'AI 年度画像', '四季足迹', '证书与荣誉', '专属海报']

function close() {
  emit('update:modelValue', false)
}

function confirm() {
  emit('confirm')
}

function onKeydown(event: KeyboardEvent) {
  if (props.modelValue && event.key === 'Escape') {
    event.preventDefault()
    close()
  }
}

function lockBody(lock: boolean) {
  if (lock) {
    previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
  } else {
    document.body.style.overflow = previousOverflow
  }
}

watch(
  () => props.modelValue,
  (open) => {
    lockBody(open)
    if (open) {
      window.addEventListener('keydown', onKeydown)
      void nextTick(() => confirmRef.value?.focus())
    } else {
      window.removeEventListener('keydown', onKeydown)
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  lockBody(false)
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="invite-fade">
      <div
        v-if="modelValue"
        class="invite-mask"
        role="dialog"
        aria-modal="true"
        aria-label="年度成长总结邀请"
        @click.self="close"
      >
        <div class="invite">
          <button type="button" class="invite__close" aria-label="关闭年度总结邀请" @click="close">
            <X :size="16" aria-hidden="true" />
          </button>

          <div class="invite__hero">
            <span class="invite__eyebrow">ANNUAL GROWTH REPORT · {{ year }}</span>
            <span class="invite__year" aria-hidden="true">{{ year }}</span>
            <div class="invite__seal" aria-hidden="true">
              <span>{{ year }}</span>
              <small>年度特刊</small>
            </div>
            <h2 class="invite__title">你的 {{ year }} 年度总结已生成</h2>
            <p class="invite__desc">
              {{ owner }}，这一年你做过的事，比想象中多得多。数字、高光、四季足迹、证书与收获，还有
              AI 写给你的一句话，都在里面。
            </p>
          </div>

          <div class="invite__body">
            <ul class="invite__features" aria-label="报告内容">
              <li v-for="item in features" :key="item">
                <Sparkles :size="11" aria-hidden="true" />
                {{ item }}
              </li>
            </ul>

            <div class="invite__actions">
              <button ref="confirmRef" type="button" class="invite__cta" @click="confirm">
                拆开我的年度总结
                <ArrowRight :size="15" aria-hidden="true" />
              </button>
              <button type="button" class="invite__later" @click="close">稍后再看</button>
            </div>
            <p class="invite__hint">点击开启后，先看一部只属于你的年度短片</p>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped lang="scss">
.invite-mask {
  position: fixed;
  inset: 0;
  z-index: 2050;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(7, 15, 26, 0.72);
  backdrop-filter: blur(6px);
}

.invite {
  position: relative;
  width: min(560px, 100%);
  max-height: calc(100dvh - 32px);
  overflow: auto;
  border-radius: 24px;
  background: #f8fafc;
  box-shadow: 0 30px 80px -34px rgba(3, 10, 22, 0.7);
  animation: invite-in 0.42s cubic-bezier(0.22, 0.61, 0.36, 1) both;
}

.invite__close {
  position: absolute;
  top: 14px;
  right: 14px;
  z-index: 3;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 1px solid rgba(248, 250, 252, 0.24);
  border-radius: 50%;
  background: rgba(12, 28, 48, 0.32);
  color: rgba(248, 250, 252, 0.86);
  cursor: pointer;
  transition: background-color 0.2s ease;

  &:hover {
    background: rgba(12, 28, 48, 0.55);
  }

  &:focus-visible {
    outline: 2px solid #e8cba6;
    outline-offset: 2px;
  }
}

.invite__hero {
  position: relative;
  padding: 30px 30px 26px;
  overflow: hidden;
  background: linear-gradient(140deg, #162f4d 0%, #1e3a5f 58%, #24476f 100%);
  color: #f8fafc;
}

.invite__eyebrow {
  color: rgba(232, 203, 166, 0.86);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.2em;
}

.invite__year {
  position: absolute;
  top: -16px;
  right: 10px;
  color: rgba(232, 203, 166, 0.12);
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: clamp(120px, 24vw, 190px);
  font-weight: 700;
  line-height: 1;
  pointer-events: none;
  user-select: none;
}

.invite__seal {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  width: 74px;
  height: 74px;
  margin-top: 22px;
  border: 1px solid rgba(232, 203, 166, 0.55);
  border-radius: 50%;
  color: #e8cba6;

  span {
    font-family: 'Bahnschrift', 'DIN Condensed', 'Arial Narrow', sans-serif;
    font-size: 22px;
    font-weight: 600;
    line-height: 1;
    letter-spacing: 0.04em;
  }

  small {
    font-size: 9px;
    letter-spacing: 0.12em;
    opacity: 0.86;
  }
}

.invite__title {
  position: relative;
  margin: 18px 0 0;
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: clamp(24px, 4.6vw, 32px);
  font-weight: 700;
  line-height: 1.35;
}

.invite__desc {
  position: relative;
  margin: 12px 0 0;
  color: rgba(248, 250, 252, 0.76);
  font-size: 13px;
  line-height: 1.9;
}

.invite__body {
  padding: 20px 30px 26px;
}

.invite__features {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 5px 10px;
    border: 1px solid rgba(30, 58, 95, 0.12);
    border-radius: 999px;
    background: #fff;
    color: #45556b;
    font-size: 12px;
  }
}

.invite__actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 20px;
}

.invite__cta {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 12px 22px;
  border: 0;
  border-radius: 12px;
  background: #162f4d;
  color: #f8fafc;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition:
    background-color 0.2s ease,
    transform 0.2s ease;

  &:hover {
    background: #1e3a5f;
    transform: translateY(-1px);
  }

  &:focus-visible {
    outline: 2px solid #c9975b;
    outline-offset: 2px;
  }
}

.invite__later {
  padding: 10px 12px;
  border: 0;
  background: transparent;
  color: #6b7a8c;
  font: inherit;
  font-size: 13px;
  cursor: pointer;

  &:hover {
    color: #1b2a3d;
  }

  &:focus-visible {
    outline: 2px solid #162f4d;
    outline-offset: 2px;
  }
}

.invite__hint {
  margin: 12px 0 0;
  color: #8a97a8;
  font-size: 11px;
}

.invite-fade-enter-active,
.invite-fade-leave-active {
  transition: opacity 0.28s ease;
}

.invite-fade-enter-from,
.invite-fade-leave-to {
  opacity: 0;
}

@keyframes invite-in {
  from {
    opacity: 0;
    filter: blur(8px);
    transform: translateY(14px) scale(0.96);
  }

  to {
    opacity: 1;
    filter: blur(0);
    transform: none;
  }
}

@media (max-width: 640px) {
  .invite-mask {
    padding: 14px;
  }

  .invite {
    border-radius: 20px;
  }

  .invite__hero {
    padding: 24px 20px 22px;
  }

  .invite__body {
    padding: 16px 20px 22px;
  }

  .invite__cta {
    flex: 1 1 100%;
    justify-content: center;
  }
}
</style>
