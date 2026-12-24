<script setup lang="ts">
import type { ApplicationTypeCandidate } from '@/shared/api/applications'
import { ArrowRight, Sparkles } from 'lucide-vue-next'
import { onBeforeUnmount, ref } from 'vue'
import { recommendApplicationTypes } from '@/shared/api/applications'
import { APPLICATION_KEY_BY_ARCHIVE_TYPE } from '@/shared/api/submission/archive-type'

const emit = defineEmits<{
  (e: 'select', moduleKey: string): void
}>()

const description = ref('')
const loading = ref(false)
const error = ref('')
const tip = ref('')
const fallback = ref(false)
const candidates = ref<ApplicationTypeCandidate[]>([])
let controller: AbortController | null = null
let requestSeq = 0

function isCanceled(reason: unknown): boolean {
  return (
    typeof reason === 'object' &&
    reason !== null &&
    (reason as { code?: string }).code === 'ERR_CANCELED'
  )
}

async function recommend() {
  if (loading.value) return
  const text = description.value.trim()
  if (text.length < 4 || text.length > 500) {
    error.value = '请用 4～500 字描述你的经历，例如：参加数学建模竞赛并获得省级二等奖。'
    candidates.value = []
    return
  }

  controller?.abort()
  controller = new AbortController()
  const seq = ++requestSeq
  loading.value = true
  error.value = ''
  try {
    const data = await recommendApplicationTypes(text, controller.signal)
    if (seq !== requestSeq) return
    candidates.value = Array.isArray(data.candidates) ? data.candidates : []
    tip.value = data.tip || '根据你的描述，推荐以下申报类型'
    fallback.value = Boolean(data.fallback)
  } catch (reason) {
    if (seq !== requestSeq || isCanceled(reason)) return
    candidates.value = []
    error.value = '暂时无法生成推荐，请直接在下方选择申报分类，或稍后重试。'
  } finally {
    if (seq === requestSeq) loading.value = false
  }
}

function choose(candidate: ApplicationTypeCandidate) {
  const moduleKey = APPLICATION_KEY_BY_ARCHIVE_TYPE[candidate.type]
  if (moduleKey) emit('select', moduleKey)
}

onBeforeUnmount(() => {
  requestSeq += 1
  controller?.abort()
})
</script>

<template>
  <section class="ai-recommend" aria-labelledby="ai-recommend-title">
    <div class="ai-recommend__head">
      <span class="ai-recommend__icon" aria-hidden="true">
        <Sparkles :size="17" :stroke-width="1.8" />
      </span>
      <div class="ai-recommend__heading">
        <h2 id="ai-recommend-title" class="ai-recommend__title">不知道选哪类？说说你的经历</h2>
        <p class="ai-recommend__desc">
          用一句话描述成果或活动，AI 帮你匹配申报分类；不会自动提交材料。
        </p>
      </div>
    </div>

    <div class="ai-recommend__composer">
      <textarea
        v-model="description"
        class="ai-recommend__input"
        rows="2"
        maxlength="500"
        placeholder="例：参加全国大学生数学建模竞赛，获得省级二等奖"
        :disabled="loading"
        @keydown.ctrl.enter="recommend"
      />
      <div class="ai-recommend__actions">
        <span class="ai-recommend__count">{{ description.trim().length }}/500</span>
        <button
          type="button"
          class="ai-recommend__submit"
          :disabled="loading || description.trim().length < 4"
          @click="recommend"
        >
          {{ loading ? '正在匹配…' : '智能选类' }}
        </button>
      </div>
    </div>

    <p v-if="error" class="ai-recommend__error" role="alert">{{ error }}</p>

    <div v-if="candidates.length" class="ai-recommend__results" aria-live="polite">
      <p class="ai-recommend__tip">
        {{ tip }}
        <span v-if="fallback" class="ai-recommend__fallback">关键词匹配</span>
      </p>
      <div class="ai-recommend__grid">
        <button
          v-for="candidate in candidates"
          :key="candidate.type"
          type="button"
          class="ai-candidate"
          :disabled="!APPLICATION_KEY_BY_ARCHIVE_TYPE[candidate.type]"
          @click="choose(candidate)"
        >
          <span class="ai-candidate__top">
            <strong class="ai-candidate__type">{{ candidate.typeLabel }}</strong>
            <span v-if="candidate.confidence" class="ai-candidate__score">
              匹配度 {{ candidate.confidence }}%
            </span>
            <ArrowRight :size="15" class="ai-candidate__arrow" aria-hidden="true" />
          </span>
          <span class="ai-candidate__reason">{{ candidate.reason }}</span>
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped lang="scss">
.ai-recommend {
  padding: 16px 18px;
  border: 1px solid var(--mc-border);
  border-radius: $radius-base;
  background: var(--mc-card);
  color: var(--mc-text-primary);
}

.ai-recommend__head {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.ai-recommend__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  flex: 0 0 30px;
  border: 1px solid var(--mc-border);
  border-radius: $radius-sm;
  color: var(--mc-primary);
  background: var(--mc-primary-faint, transparent);
}

.ai-recommend__title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.4;
}

.ai-recommend__desc {
  margin: 3px 0 0;
  color: var(--mc-text-secondary);
  font-size: 12px;
  line-height: 1.6;
}

.ai-recommend__composer {
  margin-top: 12px;
  border: 1px solid var(--mc-border);
  border-radius: $radius-sm;
  background: var(--mc-bg-page);
  transition: border-color 120ms ease;

  &:focus-within {
    border-color: var(--mc-primary-light);
  }
}

.ai-recommend__input {
  display: block;
  width: 100%;
  min-height: 58px;
  padding: 10px 12px 4px;
  resize: vertical;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--mc-text-primary);
  font: inherit;
  font-size: 13px;
  line-height: 1.6;

  &::placeholder {
    color: var(--mc-text-secondary);
  }
}

.ai-recommend__actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding: 4px 10px 10px;
}

.ai-recommend__count {
  color: var(--mc-text-secondary);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.ai-recommend__submit {
  height: 30px;
  padding: 0 14px;
  border: 1px solid var(--mc-primary);
  border-radius: $radius-sm;
  background: var(--mc-primary);
  color: var(--mc-bg-card);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;

  &:disabled {
    cursor: not-allowed;
    opacity: 0.55;
  }
}

.ai-recommend__error {
  margin: 10px 0 0;
  color: var(--el-color-danger);
  font-size: 12px;
  line-height: 1.6;
}

.ai-recommend__results {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--mc-border);
}

.ai-recommend__tip {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 8px;
  color: var(--mc-text-secondary);
  font-size: 12px;
}

.ai-recommend__fallback {
  padding: 1px 6px;
  border: 1px solid var(--mc-border);
  border-radius: 4px;
  font-size: 11px;
}

.ai-recommend__grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.ai-candidate {
  min-width: 0;
  padding: 11px 12px;
  border: 1px solid var(--mc-border);
  border-radius: $radius-sm;
  background: var(--mc-card);
  color: inherit;
  text-align: left;
  font: inherit;
  cursor: pointer;
  transition: border-color 120ms ease;

  &:hover:not(:disabled),
  &:focus-visible {
    border-color: var(--mc-primary-light);
    outline: none;
  }

  &:disabled {
    cursor: default;
  }
}

.ai-candidate__top {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ai-candidate__type {
  color: var(--mc-text-primary);
  font-size: 13px;
  font-weight: 600;
}

.ai-candidate__score {
  margin-left: auto;
  color: var(--mc-text-secondary);
  font-size: 11px;
  white-space: nowrap;
}

.ai-candidate__arrow {
  color: var(--mc-text-secondary);
}

.ai-candidate__reason {
  display: block;
  margin-top: 6px;
  color: var(--mc-text-secondary);
  font-size: 12px;
  line-height: 1.6;
}

@media (max-width: 900px) {
  .ai-recommend__grid {
    grid-template-columns: 1fr;
  }
}
</style>
