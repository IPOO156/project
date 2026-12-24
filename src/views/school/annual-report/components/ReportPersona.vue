<script setup lang="ts">
import { computed, ref } from 'vue'
import { useReveal } from '../composables/useReveal'

const props = withDefaults(
  defineProps<{
    persona: string
    description: string
    tags?: string[]
    year: number
    loading?: boolean
    isAi?: boolean
  }>(),
  { tags: () => [], loading: false, isAi: false },
)

const root = ref<HTMLElement | null>(null)
const { isVisible } = useReveal(root)

const sourceLabel = computed(() => {
  if (props.loading) return 'AI 正在根据你的年度数据生成专属画像…'
  if (props.isAi) return '由 AI 根据你的真实数据生成'
  return '根据你的真实数据生成'
})
</script>

<template>
  <section
    v-if="persona"
    ref="root"
    class="persona"
    :class="{ 'is-visible': isVisible }"
    aria-label="AI 年度画像"
  >
    <div class="persona__main">
      <span class="persona__eyebrow">AI ANNUAL PORTRAIT</span>
      <div class="persona__head">
        <h2 class="persona__title">AI 年度画像</h2>
        <span class="persona__source">
          <i v-if="loading" class="persona__spinner" aria-hidden="true" />
          {{ sourceLabel }}
        </span>
      </div>

      <p class="persona__name">{{ persona }}</p>
      <p class="persona__desc">{{ description }}</p>

      <ul v-if="tags.length" class="persona__tags" aria-label="年度标签">
        <li v-for="tag in tags" :key="tag"># {{ tag }}</li>
      </ul>
    </div>

    <div class="persona__seal" aria-hidden="true">
      <span class="persona__seal-year">{{ year }}</span>
      <span class="persona__seal-label">年度画像</span>
    </div>
  </section>
</template>

<style scoped lang="scss">
.persona {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 24px;
  padding: 26px 30px 26px;
  overflow: hidden;
  border: 1px solid rgba(232, 203, 166, 0.22);
  border-radius: $radius-2xl;
  background: linear-gradient(135deg, #162f4d 0%, #1e3a5f 58%, #24476f 100%);
  color: #f8fafc;
  opacity: 0;
  transform: translateY(14px);
  transition:
    opacity 0.55s ease,
    transform 0.55s cubic-bezier(0.22, 0.61, 0.36, 1);

  &.is-visible {
    opacity: 1;
    transform: none;
  }
}

.persona__eyebrow {
  color: rgba(232, 203, 166, 0.85);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.22em;
}

.persona__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px 16px;
  flex-wrap: wrap;
  margin-top: 4px;
}

.persona__title {
  margin: 0;
  color: rgba(248, 250, 252, 0.72);
  font-size: 13px;
  font-weight: 500;
  letter-spacing: 0.06em;
}

.persona__source {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: rgba(248, 250, 252, 0.52);
  font-size: 11px;
}

.persona__spinner {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #e8cba6;
  animation: persona-pulse 1s ease-in-out infinite;
}

.persona__name {
  margin: 12px 0 0;
  color: #e8cba6;
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: clamp(28px, 3.2vw, 40px);
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: 0.02em;
}

.persona__desc {
  max-width: 660px;
  margin: 10px 0 0;
  color: rgba(248, 250, 252, 0.82);
  font-size: 14px;
  line-height: 1.9;
}

.persona__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 16px 0 0;
  padding: 0;
  list-style: none;

  li {
    padding: 4px 10px;
    border: 1px solid rgba(232, 203, 166, 0.32);
    border-radius: 999px;
    color: rgba(232, 203, 166, 0.92);
    font-size: 11px;
    letter-spacing: 0.02em;
  }
}

.persona__seal {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  width: 104px;
  height: 104px;
  border: 1px solid rgba(232, 203, 166, 0.45);
  border-radius: 50%;
  color: #e8cba6;
}

.persona__seal-year {
  font-family: 'Bahnschrift', 'DIN Condensed', 'Arial Narrow', sans-serif;
  font-size: 26px;
  font-weight: 600;
  line-height: 1;
  letter-spacing: 0.04em;
}

.persona__seal-label {
  font-size: 10px;
  letter-spacing: 0.16em;
  opacity: 0.85;
}

@keyframes persona-pulse {
  0%,
  100% {
    opacity: 0.35;
  }

  50% {
    opacity: 1;
  }
}

@media (max-width: 640px) {
  .persona {
    grid-template-columns: 1fr;
    padding: 20px 18px;
    border-radius: $radius-xl;
  }

  .persona__seal {
    display: none;
  }
}
</style>
