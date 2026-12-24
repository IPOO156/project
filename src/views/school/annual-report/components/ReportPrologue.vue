<script setup lang="ts">
import type { AnnualReportDetail } from '@/shared/api/annual-report'
import { computed } from 'vue'

const props = defineProps<{ report: AnnualReportDetail }>()

const owner = computed(() => props.report.student.name || '同学')

const lead = '时间从不辜负认真走过的人。这一年你做过的事，正在一件件重新亮起来。'

const openingParagraphs = computed(() => {
  const raw = props.report.narrative?.opening?.trim()
  if (raw) {
    return raw
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean)
  }
  const o = props.report.overview
  return [
    `站在 ${props.report.year} 年的末尾回望，时间不是一串冰冷的日期。它藏在你跑过的每一场活动、改过的每一版材料、拿下的每一份肯定里，也藏在你没有放弃的那些瞬间里。`,
    `这一年，你一共做了 ${o.totalRecords} 件事，足迹遍布 ${o.activeMonths} 个月份${
      o.topCategoryName ? `，在「${o.topCategoryName}」上花的心思最多` : ''
    }。数字只是注脚，真正重要的是你认真对待自己的证据。`,
  ]
})

const issueYear = computed(() => String(props.report.year))
</script>

<template>
  <section class="prologue" aria-label="序章">
    <div class="prologue__meta">
      <span>第 01 期 · 年度特刊</span>
      <span>VOL. {{ issueYear }} / NO. 12</span>
      <span>致每一位认真走过这一年的人</span>
    </div>

    <div class="prologue__grid">
      <aside class="prologue__aside">
        <span class="prologue__number" aria-hidden="true">00</span>
        <span class="prologue__en">PROLOGUE</span>
        <span class="prologue__label">序 · 写在前面</span>
      </aside>

      <div class="prologue__content">
        <p class="prologue__paragraph is-lead">{{ lead }}</p>
        <p v-for="(paragraph, index) in openingParagraphs" :key="index" class="prologue__paragraph">
          {{ paragraph }}
        </p>

        <div class="prologue__sign">
          <span class="prologue__sign-line" aria-hidden="true" />
          <span class="prologue__sign-text"> {{ owner }} · {{ report.year }} 年度成长总结 </span>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped lang="scss">
.prologue {
  --pl-paper: var(--mc-bg-card, #ffffff);
  --pl-ink: #1b2a3d;
  --pl-muted: #6b7a8c;
  --pl-line: rgba(30, 58, 95, 0.12);
  --pl-accent: #b17f43;

  position: relative;
  padding: 28px 40px 34px;
  overflow: hidden;
  border: 1px solid var(--mc-border, #e3e8ef);
  border-radius: $radius-2xl;
  background:
    repeating-linear-gradient(0deg, transparent 0 31px, rgba(30, 58, 95, 0.026) 31px 32px),
    radial-gradient(80% 100% at 100% 0%, rgba(201, 151, 91, 0.1), transparent 55%),
    radial-gradient(60% 80% at 0% 100%, rgba(30, 58, 95, 0.05), transparent 60%), var(--pl-paper);
  color: var(--pl-ink);
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
}

.prologue__meta {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 6px 18px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--pl-line);
  color: var(--pl-muted);
  font-family: 'PingFang SC', 'Microsoft YaHei', sans-serif;
  font-size: 10px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.prologue__grid {
  display: grid;
  grid-template-columns: 150px minmax(0, 1fr);
  gap: 12px 36px;
  padding-top: 26px;
}

.prologue__aside {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-right: 20px;
  border-right: 1px solid var(--pl-line);
}

.prologue__number {
  color: var(--pl-accent);
  opacity: 0.9;
  font-family: 'Bahnschrift', 'DIN Condensed', 'Arial Narrow', sans-serif;
  font-size: 56px;
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.04em;
}

.prologue__en {
  color: var(--pl-muted);
  font-family: 'PingFang SC', 'Microsoft YaHei', sans-serif;
  font-size: 10px;
  letter-spacing: 0.18em;
}

.prologue__label {
  margin-top: 2px;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.04em;
}

.prologue__content {
  min-width: 0;
}

.prologue__paragraph {
  margin: 0 0 14px;
  color: #2c3a4b;
  font-size: 15px;
  line-height: 2.05;
  letter-spacing: 0.01em;
  text-align: justify;

  &.is-lead {
    font-size: 17px;
    line-height: 2.05;

    &::first-letter {
      float: left;
      margin: 6px 10px 0 0;
      color: var(--pl-accent);
      font-size: 62px;
      font-weight: 700;
      line-height: 0.86;
    }
  }
}

.prologue__sign {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 18px;
}

.prologue__sign-line {
  width: 44px;
  height: 1px;
  background: rgba(30, 58, 95, 0.32);
}

.prologue__sign-text {
  color: var(--pl-muted);
  font-size: 12px;
  letter-spacing: 0.06em;
}

@media (max-width: 760px) {
  .prologue {
    padding: 20px 18px 24px;
    border-radius: $radius-xl;
  }

  .prologue__meta {
    font-size: 9px;
    letter-spacing: 0.08em;
  }

  .prologue__grid {
    grid-template-columns: 1fr;
    gap: 14px;
    padding-top: 18px;
  }

  .prologue__aside {
    flex-direction: row;
    align-items: baseline;
    gap: 10px;
    padding: 0 0 12px;
    border-right: 0;
    border-bottom: 1px solid var(--pl-line);
  }

  .prologue__number {
    font-size: 34px;
  }

  .prologue__paragraph {
    font-size: 14px;
    line-height: 1.95;

    &.is-lead {
      font-size: 15px;

      &::first-letter {
        font-size: 48px;
      }
    }
  }
}
</style>
