<script setup lang="ts">
import type { Component } from 'vue'
import type { SubmissionRecord } from '@/shared/types/types'
import {
  Award,
  BarChart3,
  BookOpen,
  Briefcase,
  FlaskConical,
  HeartHandshake,
  Lightbulb,
  Medal,
  Trophy,
  Users,
} from 'lucide-vue-next'
import { computed } from 'vue'
import { ARCHIVE_TYPE_TO_KEY } from '@/shared/api/submission/archive-type'

interface Props {
  /** 全量申报记录（与申报中心同源，状态与条数直接复用） */
  records: SubmissionRecord[]
  loading?: boolean
}

const props = withDefaults(defineProps<Props>(), { loading: false })

const emit = defineEmits<{
  (e: 'select', key: string): void
  (e: 'openHub'): void
}>()

interface MaterialCategory {
  /** 与申报中心 ?tab= 的 key 保持一致 */
  key: string
  label: string
  desc: string
  icon: Component
  /** 申报记录 type（含历史别名归一化前的原始 key） */
  recordType: string
}

const CATEGORIES: MaterialCategory[] = [
  {
    key: 'competition',
    label: '学科竞赛',
    desc: '竞赛获奖与参赛材料',
    icon: Trophy,
    recordType: 'competition',
  },
  {
    key: 'innovation',
    label: '创新创业',
    desc: '双创项目与创业经历',
    icon: Lightbulb,
    recordType: 'innovation',
  },
  {
    key: 'research',
    label: '学术研究',
    desc: '论文、项目与软著成果',
    icon: FlaskConical,
    recordType: 'research',
  },
  {
    key: 'scholarship',
    label: '奖学金',
    desc: '奖助学金申报材料',
    icon: Medal,
    recordType: 'scholarship',
  },
  {
    key: 'certificate',
    label: '荣誉证书',
    desc: '荣誉与职业资格证书',
    icon: Award,
    recordType: 'certificate',
  },
  {
    key: 'internship',
    label: '实习经历',
    desc: '企业实习与岗位实践',
    icon: Briefcase,
    recordType: 'internship',
  },
  {
    key: 'organization',
    label: '组织履历',
    desc: '学生工作与任职经历',
    icon: Users,
    recordType: 'organization',
  },
  {
    key: 'training',
    label: '实训项目',
    desc: '课程实训与项目训练',
    icon: BarChart3,
    recordType: 'training',
  },
  {
    key: 'social-practice',
    label: '社会实践',
    desc: '志愿服务与社会实践',
    icon: HeartHandshake,
    recordType: 'socialPractice',
  },
  {
    key: 'book-report',
    label: '图书心得',
    desc: '阅读记录与读书心得',
    icon: BookOpen,
    recordType: 'bookReport',
  },
]

/** 记录 type → 卡片 key（记录一般已归一化，历史下划线别名在上方统一还原） */
const KEY_OF_TYPE: Record<string, string> = Object.fromEntries(
  CATEGORIES.map((item) => [item.recordType, item.key]),
)

type Tone = 'danger' | 'warning' | 'info' | 'success' | 'count' | 'muted'

interface CategoryState {
  text: string
  tone: Tone
}

/** 历史下划线别名 → 前端 type key */
function normalizeType(type: string): string {
  return ARCHIVE_TYPE_TO_KEY[type] ?? type
}

/** 每个分类的状态计数：只遍历一次全量记录，避免模板里反复 filter */
const stats = computed(() => {
  const map = new Map(
    CATEGORIES.map((item) => [
      item.key,
      { total: 0, pending: 0, approved: 0, rejected: 0, draft: 0 },
    ]),
  )
  for (const record of props.records) {
    const key = KEY_OF_TYPE[normalizeType(record.type)]
    const stat = key ? map.get(key) : undefined
    if (!stat) continue
    stat.total += 1
    if (record.status === 'pending') stat.pending += 1
    else if (record.status === 'approved') stat.approved += 1
    else if (record.status === 'rejected') stat.rejected += 1
    else if (record.status === 'draft') stat.draft += 1
  }
  return map
})

/** 状态优先级：退回 > 待审 > 草稿 > 已通过 > 已有记录 > 未填报 */
const items = computed(() =>
  CATEGORIES.map((item) => {
    const stat = stats.value.get(item.key)!
    let state: CategoryState
    if (stat.rejected > 0) state = { text: `退回 ${stat.rejected}`, tone: 'danger' }
    else if (stat.pending > 0) state = { text: `待审 ${stat.pending}`, tone: 'warning' }
    else if (stat.draft > 0) state = { text: `草稿 ${stat.draft}`, tone: 'info' }
    else if (stat.approved > 0) state = { text: `已通过 ${stat.approved}`, tone: 'success' }
    else if (stat.total > 0) state = { text: `共 ${stat.total} 条`, tone: 'count' }
    else state = { text: '未填报', tone: 'muted' }
    return { ...item, state }
  }),
)

/** 已填报分类数：与申报中心「已填报」口径一致（有任意记录即算） */
const filledCount = computed(() => items.value.filter((item) => item.state.tone !== 'muted').length)
</script>

<template>
  <section class="material-fill" aria-label="材料填报">
    <header class="material-fill__head">
      <div class="material-fill__heading">
        <h2 class="material-fill__title">材料填报</h2>
        <p class="material-fill__desc">选择材料类型，直接填写并查看审核状态</p>
      </div>
      <div class="material-fill__meta">
        <span class="material-fill__count">{{ filledCount }}/{{ CATEGORIES.length }} 已填报</span>
        <button type="button" class="material-fill__link" @click="emit('openHub')">
          进入申报中心
        </button>
      </div>
    </header>

    <div class="material-fill__grid">
      <button
        v-for="item in items"
        :key="item.key"
        type="button"
        class="mf-card"
        :aria-label="`${item.label}，${loading ? '正在读取状态' : item.state.text}，去填报`"
        @click="emit('select', item.key)"
      >
        <span class="mf-card__top">
          <span class="mf-card__icon" aria-hidden="true">
            <component :is="item.icon" :size="20" />
          </span>
          <span class="mf-card__state" :class="`is-${loading ? 'muted' : item.state.tone}`">
            {{ loading ? '读取中' : item.state.text }}
          </span>
        </span>
        <span class="mf-card__label">{{ item.label }}</span>
        <span class="mf-card__desc">{{ item.desc }}</span>
      </button>
    </div>
  </section>
</template>

<style scoped lang="scss">
.material-fill {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: $radius-lg;
  box-shadow: $shadow-sm;
}

.material-fill__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px 16px;
  flex-wrap: wrap;
}

.material-fill__heading {
  min-width: 0;
}

.material-fill__title {
  margin: 0;
  font-size: $font-size-lg;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.material-fill__desc {
  margin: 4px 0 0;
  font-size: $font-size-xs;
  line-height: 1.5;
  color: var(--el-text-color-secondary);
}

.material-fill__meta {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}

.material-fill__count {
  font-size: $font-size-xs;
  color: var(--el-text-color-placeholder);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.material-fill__link {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--el-color-primary);
  font-family: inherit;
  font-size: $font-size-sm;
  cursor: pointer;
  white-space: nowrap;

  &:hover,
  &:focus-visible {
    text-decoration: underline;
  }
}

.material-fill__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: 10px;
}

.mf-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  min-width: 0;
  min-height: 108px;
  padding: 12px 14px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: $radius-lg;
  background: var(--el-bg-color);
  color: inherit;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition:
    transform $duration-base $ease-standard,
    border-color $duration-base $ease-standard,
    box-shadow $duration-base $ease-standard;

  @media (hover: hover) and (pointer: fine) {
    &:hover {
      transform: translateY(-2px);
      border-color: var(--el-color-primary-light-7);
      box-shadow: $shadow-base;

      .mf-card__icon {
        transform: scale(1.06);
      }
    }
  }

  &:focus-visible {
    transform: translateY(-2px);
    border-color: var(--el-color-primary-light-7);
    box-shadow: $shadow-base;
  }

  &:active {
    transform: translateY(0) scale(0.99);
    transition-duration: $duration-instant;
  }

  &__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    width: 100%;
  }

  &__icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 38px;
    height: 38px;
    flex-shrink: 0;
    border-radius: $radius-lg;
    background: var(--el-color-primary-light-9);
    color: var(--el-color-primary);
    transition: transform $duration-base $ease-standard;
  }

  &__state {
    flex-shrink: 0;
    height: 20px;
    padding: 0 8px;
    border-radius: $radius-pill;
    font-size: 11px;
    font-weight: 500;
    line-height: 20px;
    white-space: nowrap;

    &.is-danger {
      background: var(--el-color-danger-light-9);
      color: var(--el-color-danger);
    }

    &.is-warning {
      background: var(--el-color-warning-light-9);
      color: var(--el-color-warning);
    }

    &.is-info {
      background: var(--el-fill-color);
      color: var(--el-text-color-secondary);
    }

    &.is-success {
      background: var(--el-color-success-light-9);
      color: var(--el-color-success);
    }

    &.is-count {
      background: var(--el-color-primary-light-9);
      color: var(--el-color-primary);
    }

    &.is-muted {
      background: var(--el-fill-color-light);
      color: var(--el-text-color-placeholder);
    }
  }

  &__label {
    margin-top: 8px;
    font-size: $font-size-base;
    font-weight: 600;
    color: var(--el-text-color-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 100%;
  }

  &__desc {
    margin-top: 2px;
    font-size: $font-size-xs;
    line-height: 1.5;
    color: var(--el-text-color-secondary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 100%;
  }
}

@media (max-width: 768px) {
  .material-fill {
    padding: 12px;
  }

  .material-fill__grid {
    grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
    gap: 8px;
  }

  .mf-card {
    min-height: 100px;
  }
}

@media (max-width: 480px) {
  .material-fill__grid {
    grid-template-columns: 1fr;
  }
}
</style>
