<script setup lang="ts">
import type { AnnualReportDetail } from '@/shared/api/annual-report'
import { Download, Loader2, X } from 'lucide-vue-next'
import { onBeforeUnmount, ref, watch } from 'vue'
import { renderAnnualPoster } from '../utils/annualPoster'

const props = defineProps<{
  modelValue: boolean
  report: AnnualReportDetail
}>()

const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()

const posterUrl = ref('')
const loading = ref(false)
const error = ref('')

function close() {
  emit('update:modelValue', false)
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') close()
}

function generate() {
  loading.value = true
  error.value = ''
  posterUrl.value = ''
  // 先让弹窗与 loading 渲染，再执行 Canvas 绘制，避免打开瞬间卡顿
  window.setTimeout(() => {
    try {
      posterUrl.value = renderAnnualPoster(props.report)
      if (!posterUrl.value) error.value = '当前浏览器不支持生成海报，请更换浏览器后重试。'
    } catch {
      error.value = '海报生成失败，请稍后重试。'
    } finally {
      loading.value = false
    }
  }, 30)
}

function download() {
  if (!posterUrl.value) return
  const link = document.createElement('a')
  link.href = posterUrl.value
  link.download = `${props.report.year}-年度成长海报.png`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

watch(
  () => [props.modelValue, props.report] as const,
  ([open]) => {
    if (open) {
      window.addEventListener('keydown', onKeydown)
      generate()
    } else {
      window.removeEventListener('keydown', onKeydown)
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="poster-fade">
      <div
        v-if="modelValue"
        class="poster-mask"
        role="dialog"
        aria-modal="true"
        aria-label="年度成长海报"
        @click.self="close"
      >
        <div class="poster-dialog">
          <header class="poster-dialog__head">
            <div>
              <span class="poster-dialog__eyebrow">ANNUAL POSTER</span>
              <h2 class="poster-dialog__title">年度成长海报</h2>
            </div>
            <button
              type="button"
              class="poster-dialog__close"
              aria-label="关闭海报预览"
              @click="close"
            >
              <X :size="18" aria-hidden="true" />
            </button>
          </header>

          <div class="poster-dialog__preview">
            <div v-if="loading" class="poster-dialog__state">
              <Loader2 :size="20" class="poster-dialog__spin" aria-hidden="true" />
              正在生成海报…
            </div>
            <p v-else-if="error" class="poster-dialog__state poster-dialog__state--error">
              {{ error }}
            </p>
            <img
              v-else-if="posterUrl"
              :src="posterUrl"
              alt="年度成长海报预览"
              class="poster-dialog__img"
            />
          </div>

          <footer class="poster-dialog__foot">
            <span class="poster-dialog__hint">1080 × 1440 PNG · 可直接保存分享</span>
            <button
              type="button"
              class="poster-dialog__download"
              :disabled="!posterUrl || loading"
              @click="download"
            >
              <Download :size="15" aria-hidden="true" />
              下载海报
            </button>
          </footer>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped lang="scss">
.poster-mask {
  position: fixed;
  inset: 0;
  z-index: 2200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  overflow-y: auto;
  background: rgba(9, 17, 29, 0.66);
  backdrop-filter: blur(5px);
}

.poster-dialog {
  display: flex;
  flex-direction: column;
  gap: 14px;
  width: min(820px, 100%);
  max-height: 94vh;
  padding: 20px 22px 18px;
  border: 1px solid var(--mc-border);
  border-radius: 20px;
  background: var(--mc-bg-card);
  box-shadow: 0 30px 80px -30px rgba(4, 10, 20, 0.7);
}

.poster-dialog__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.poster-dialog__eyebrow {
  display: block;
  color: var(--mc-accent);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.2em;
}

.poster-dialog__title {
  margin: 3px 0 0;
  color: var(--mc-text-primary);
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: 19px;
  font-weight: 700;
}

.poster-dialog__close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border: 1px solid var(--mc-border);
  border-radius: 50%;
  background: transparent;
  color: var(--mc-text-secondary);
  cursor: pointer;
  transition:
    color 0.18s ease,
    border-color 0.18s ease;

  &:hover {
    border-color: var(--mc-primary);
    color: var(--mc-text-primary);
  }

  &:focus-visible {
    outline: 2px solid var(--mc-primary);
    outline-offset: 2px;
  }
}

.poster-dialog__preview {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 1;
  min-height: 240px;
  padding: 16px;
  overflow: auto;
  border-radius: 14px;
  background:
    radial-gradient(80% 100% at 50% 0%, rgba(212, 165, 116, 0.08), transparent 60%), #101d2e;
}

.poster-dialog__state {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: rgba(248, 250, 252, 0.7);
  font-size: 13px;

  &--error {
    color: #f0b8b8;
  }
}

.poster-dialog__spin {
  animation: poster-spin 0.9s linear infinite;
}

.poster-dialog__img {
  display: block;
  width: auto;
  max-width: 100%;
  max-height: 64vh;
  border-radius: 8px;
  box-shadow: 0 18px 40px -18px rgba(0, 0, 0, 0.7);
}

.poster-dialog__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.poster-dialog__hint {
  color: var(--mc-text-secondary);
  font-size: 12px;
}

.poster-dialog__download {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 16px;
  border: 1px solid var(--mc-primary);
  border-radius: $radius-base;
  background: var(--mc-primary);
  color: #fff;
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.18s ease;

  &:hover:not(:disabled) {
    background: var(--mc-primary-light);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.55;
  }
}

.poster-fade-enter-active,
.poster-fade-leave-active {
  transition: opacity 0.24s ease;
}

.poster-fade-enter-active .poster-dialog,
.poster-fade-leave-active .poster-dialog {
  transition: transform 0.28s cubic-bezier(0.22, 0.61, 0.36, 1);
}

.poster-fade-enter-from,
.poster-fade-leave-to {
  opacity: 0;
}

.poster-fade-enter-from .poster-dialog,
.poster-fade-leave-to .poster-dialog {
  transform: scale(0.985);
}

@keyframes poster-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 640px) {
  .poster-mask {
    padding: 12px;
  }

  .poster-dialog {
    padding: 14px 14px 12px;
    border-radius: 16px;
  }

  .poster-dialog__preview {
    padding: 10px;
  }

  .poster-dialog__img {
    max-height: 56vh;
  }
}
</style>
