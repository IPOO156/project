<script setup lang="ts">
import type { AnnualReportDetail, AnnualReportItem } from '@/shared/api/annual-report'
import { Award, Sparkles } from 'lucide-vue-next'
import { computed, ref } from 'vue'
import { useReveal } from '../composables/useReveal'

const props = defineProps<{ report: AnnualReportDetail }>()

const root = ref<HTMLElement | null>(null)
const { isVisible } = useReveal(root)

const items = computed<AnnualReportItem[]>(() => {
  const honor =
    props.report.sections.find((section) => section.code === 'honor') ??
    props.report.sections.find((section) => section.name.includes('荣誉'))
  if (!honor) return []
  return [...honor.items].sort(
    (a, b) => Number(Boolean(b.highlight)) - Number(Boolean(a.highlight)),
  )
})

const total = computed(() => items.value.length)
</script>

<template>
  <section
    v-if="total > 0"
    ref="root"
    class="certs"
    :class="{ 'is-visible': isVisible }"
    aria-label="证书与荣誉"
  >
    <header class="certs__head">
      <div>
        <span class="certs__eyebrow">CERTIFICATES &amp; HONORS</span>
        <div class="certs__head-row">
          <h2 class="certs__title">证书与荣誉</h2>
          <span class="certs__sub">这一年，你收获了 {{ total }} 项荣誉与证书</span>
        </div>
      </div>
      <span class="certs__note">都是你今年真实拿到手的</span>
    </header>

    <ul class="certs__grid">
      <li
        v-for="(item, index) in items"
        :key="item.id"
        class="cert"
        :class="{ 'is-highlight': item.highlight }"
        :style="{ '--i': index }"
      >
        <span class="cert__corner cert__corner--tl" aria-hidden="true" />
        <span class="cert__corner cert__corner--br" aria-hidden="true" />

        <div class="cert__top">
          <span class="cert__type">
            <Award :size="12" aria-hidden="true" />
            {{ item.typeLabel || '荣誉证书' }}
          </span>
          <span class="cert__date">{{ item.dateLabel || item.date || '—' }}</span>
        </div>

        <div class="cert__body">
          <span class="cert__seal" aria-hidden="true">
            <Award :size="20" />
            <small>证</small>
          </span>
          <div class="cert__main">
            <h3 class="cert__title">{{ item.title }}</h3>
            <p v-if="item.subtitle" class="cert__issuer">{{ item.subtitle }}</p>
            <div class="cert__meta">
              <span v-if="item.metric" class="cert__level">{{ item.metric }}</span>
              <span v-if="item.highlight" class="cert__star">
                <Sparkles :size="11" aria-hidden="true" />
                年度高光
              </span>
            </div>
            <p v-if="item.description" class="cert__desc">{{ item.description }}</p>
          </div>
        </div>

        <div v-if="item.tags?.length" class="cert__tags">
          <span v-for="tag in item.tags" :key="tag">{{ tag }}</span>
        </div>
      </li>
    </ul>
  </section>
</template>

<style scoped lang="scss">
.certs {
  padding: 24px 26px 22px;
  border: 1px solid var(--mc-border, #e3e8ef);
  border-radius: $radius-xl;
  background: var(--mc-bg-card, #fff);
}

.certs__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.certs__eyebrow {
  display: block;
  color: var(--mc-accent, #c9975b);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.2em;
}

.certs__head-row {
  display: flex;
  align-items: baseline;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 4px;
}

.certs__title {
  margin: 0;
  color: var(--mc-text-primary, #1b2a3d);
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: 22px;
  font-weight: 700;
}

.certs__sub {
  color: var(--mc-text-secondary, #6b7a8c);
  font-size: 12px;
}

.certs__note {
  color: var(--mc-text-secondary, #6b7a8c);
  font-size: 11px;
  opacity: 0.8;
}

.certs__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.cert {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 18px 20px 16px;
  overflow: hidden;
  border: 1px solid rgba(30, 58, 95, 0.18);
  border-radius: $radius-lg;
  background:
    radial-gradient(80% 100% at 100% 0%, rgba(201, 151, 91, 0.12), transparent 58%),
    linear-gradient(160deg, #fffdf9 0%, #f8f6f0 100%);
  box-shadow: inset 0 0 0 4px rgba(255, 255, 255, 0.72);
  opacity: 0;
  transform: translateY(14px);
  transition:
    opacity 0.5s ease,
    transform 0.5s cubic-bezier(0.22, 0.61, 0.36, 1),
    border-color 0.25s ease;
  transition-delay: calc(var(--i, 0) * 70ms + 100ms);

  &.is-highlight {
    border-color: rgba(201, 151, 91, 0.6);
  }
}

.certs.is-visible .cert {
  opacity: 1;
  transform: none;
}

.cert__corner {
  position: absolute;
  width: 18px;
  height: 18px;
  border-color: rgba(30, 58, 95, 0.32);
  border-style: solid;

  &--tl {
    top: 8px;
    left: 8px;
    border-width: 1px 0 0 1px;
  }

  &--br {
    right: 8px;
    bottom: 8px;
    border-width: 0 1px 1px 0;
  }
}

.cert__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.cert__type {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: #8a6a3f;
  font-size: 10px;
  letter-spacing: 0.06em;
}

.cert__date {
  color: #7b8492;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.cert__body {
  display: flex;
  align-items: flex-start;
  gap: 14px;
}

.cert__seal {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 54px;
  height: 54px;
  border: 1.5px solid rgba(201, 151, 91, 0.72);
  border-radius: 50%;
  color: #b17f43;
  box-shadow: inset 0 0 0 3px rgba(201, 151, 91, 0.12);

  small {
    margin-top: 1px;
    font-family: 'Noto Serif SC', 'Songti SC', serif;
    font-size: 10px;
    line-height: 1;
  }
}

.cert__main {
  min-width: 0;
}

.cert__title {
  margin: 0;
  color: #1b2a3d;
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: 16px;
  font-weight: 700;
  line-height: 1.5;
}

.cert__issuer {
  margin: 4px 0 0;
  color: #5f6c7c;
  font-size: 12px;
  line-height: 1.5;
}

.cert__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.cert__level {
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(30, 58, 95, 0.08);
  color: #24476f;
  font-size: 11px;
  line-height: 1.6;
}

.cert__star {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(201, 151, 91, 0.14);
  color: #a5723a;
  font-size: 11px;
  line-height: 1.6;
}

.cert__desc {
  margin: 8px 0 0;
  color: #6b7a8c;
  font-size: 12px;
  line-height: 1.7;
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.cert__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: auto;
  padding-top: 2px;

  span {
    padding: 1px 7px;
    border: 1px solid rgba(30, 58, 95, 0.12);
    border-radius: 4px;
    color: #7b8492;
    font-size: 10px;
    line-height: 1.7;
  }
}

@media (max-width: 760px) {
  .certs {
    padding: 18px 14px 16px;
  }

  .certs__grid {
    grid-template-columns: 1fr;
    gap: 10px;
  }

  .cert {
    padding: 14px 14px 12px;
  }

  .cert__seal {
    width: 44px;
    height: 44px;
  }

  .cert__title {
    font-size: 15px;
  }
}
</style>
