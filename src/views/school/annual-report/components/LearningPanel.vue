<script setup lang="ts">
import type { AnnualReportLearning } from '@/shared/api/annual-report'
import { ChevronDown, ChevronUp } from 'lucide-vue-next'
import { computed, ref } from 'vue'

const props = withDefaults(
  defineProps<{
    learning: AnnualReportLearning
    title?: string
    eyebrow?: string
  }>(),
  { title: '学习数据', eyebrow: '' },
)

const COURSE_PREVIEW = 6
const showAllCourses = ref(false)

const summaryItems = computed(() => {
  const l = props.learning
  return [
    { label: '修读课程', value: `${l.totalCourses ?? 0} 门` },
    { label: '获得学分', value: String(l.totalCredits ?? 0) },
    { label: '平均分', value: formatScore(l.averageScore, 1) },
    { label: '加权绩点', value: formatScore(l.weightedGpa, 2) },
    { label: '班级排名', value: l.rankInClass > 0 ? `第 ${l.rankInClass} 名` : '--' },
    { label: '专业排名', value: l.rankInMajor > 0 ? `第 ${l.rankInMajor} 名` : '--' },
  ]
})

function formatScore(value: number | null | undefined, digits: number): string {
  if (typeof value !== 'number' || Number.isNaN(value)) return '--'
  return value.toFixed(digits)
}

const visibleCourses = computed(() => {
  const courses = props.learning.courses ?? []
  return showAllCourses.value ? courses : courses.slice(0, COURSE_PREVIEW)
})

const hasContent = computed(() => {
  const l = props.learning
  return Boolean(
    (l.courses?.length ?? 0) > 0 ||
    (l.semesters?.length ?? 0) > 0 ||
    l.totalCourses > 0 ||
    l.latestSemester,
  )
})
</script>

<template>
  <section v-if="hasContent" class="learning" aria-label="学习数据">
    <div class="learning__head">
      <div>
        <span v-if="eyebrow" class="learning__eyebrow">{{ eyebrow }}</span>
        <h2 class="learning__title">{{ title }}</h2>
      </div>
      <span v-if="learning.latestSemester" class="learning__sub">
        最近学期：{{ learning.latestSemester }}
      </span>
    </div>

    <dl class="learning__summary">
      <div v-for="item in summaryItems" :key="item.label" class="learning__summary-item">
        <dt>{{ item.label }}</dt>
        <dd>{{ item.value }}</dd>
      </div>
    </dl>

    <div v-if="learning.semesters?.length" class="semester-list">
      <div
        v-for="semester in learning.semesters"
        :key="semester.semesterName"
        class="semester-card"
      >
        <div class="semester-card__head">
          <strong class="semester-card__name">{{ semester.semesterName }}</strong>
          <span class="semester-card__range">
            {{ semester.startDate || '--' }} ~ {{ semester.endDate || '--' }}
          </span>
        </div>
        <div class="semester-card__metrics">
          <span>课程 {{ semester.courseCount }} 门</span>
          <span>学分 {{ semester.totalCredit }}</span>
          <span>均分 {{ formatScore(semester.averageScore, 1) }}</span>
          <span>绩点 {{ formatScore(semester.weightedGpa, 2) }}</span>
          <span v-if="semester.rankInClass > 0">班级第 {{ semester.rankInClass }} 名</span>
        </div>
      </div>
    </div>

    <div v-if="learning.courses?.length" class="course-block">
      <div class="course-block__head">
        <h3 class="course-block__title">课程明细</h3>
        <span class="course-block__count">共 {{ learning.courses.length }} 门</span>
      </div>
      <div class="course-table-wrap">
        <table class="course-table">
          <thead>
            <tr>
              <th>课程</th>
              <th>类型</th>
              <th class="is-num">学分</th>
              <th class="is-num">成绩</th>
              <th class="is-num">绩点</th>
              <th>学期</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="course in visibleCourses"
              :key="`${course.semesterName}-${course.courseCode}`"
            >
              <td>
                <span class="course-table__name">{{ course.courseName }}</span>
                <span v-if="course.courseCode" class="course-table__code">
                  {{ course.courseCode }}
                </span>
              </td>
              <td>{{ course.courseType || '--' }}</td>
              <td class="is-num">{{ course.credit }}</td>
              <td class="is-num">{{ formatScore(course.score, 0) }}</td>
              <td class="is-num">{{ formatScore(course.gpa, 2) }}</td>
              <td>{{ course.semesterName }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <button
        v-if="learning.courses.length > COURSE_PREVIEW"
        type="button"
        class="learning__toggle"
        :aria-expanded="showAllCourses"
        @click="showAllCourses = !showAllCourses"
      >
        <template v-if="showAllCourses">
          收起课程
          <ChevronUp :size="14" aria-hidden="true" />
        </template>
        <template v-else>
          展开全部 {{ learning.courses.length }} 门课程
          <ChevronDown :size="14" aria-hidden="true" />
        </template>
      </button>
    </div>
  </section>
</template>

<style scoped lang="scss">
.learning {
  padding: 22px 24px;
  border: 1px solid var(--mc-border);
  border-radius: $radius-xl;
  background: var(--mc-bg-card);
}

.learning__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.learning__eyebrow {
  display: block;
  margin-bottom: 3px;
  color: var(--mc-accent, #c9975b);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.2em;
}

.learning__title {
  margin: 0;
  color: var(--mc-text-primary);
  font-size: 17px;
  font-weight: 700;
}

.learning__sub {
  color: var(--mc-text-secondary);
  font-size: 12px;
}

.learning__summary {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 1px;
  margin: 0;
  overflow: hidden;
  border: 1px solid var(--mc-border);
  border-radius: $radius-lg;
  background: var(--mc-border);
}

.learning__summary-item {
  padding: 11px 14px;
  background: var(--mc-bg-card);

  dt {
    margin: 0;
    color: var(--mc-text-secondary);
    font-size: 11px;
  }

  dd {
    margin: 3px 0 0;
    color: var(--mc-text-primary);
    font-size: 15px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
}

.semester-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 10px;
  margin-top: 14px;
}

.semester-card {
  padding: 12px 14px;
  border: 1px solid var(--mc-border);
  border-radius: $radius-lg;
  background: var(--el-fill-color-light);
}

.semester-card__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.semester-card__name {
  color: var(--mc-text-primary);
  font-size: 13px;
  font-weight: 600;
}

.semester-card__range {
  color: var(--mc-text-secondary);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.semester-card__metrics {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  margin-top: 8px;
  color: var(--mc-text-secondary);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.course-block {
  margin-top: 18px;
}

.course-block__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}

.course-block__title {
  margin: 0;
  color: var(--mc-text-primary);
  font-size: 14px;
  font-weight: 600;
}

.course-block__count {
  color: var(--mc-text-secondary);
  font-size: 12px;
}

.course-table-wrap {
  overflow-x: auto;
  border: 1px solid var(--mc-border);
  border-radius: $radius-lg;
}

.course-table {
  width: 100%;
  min-width: 560px;
  border-collapse: collapse;
  font-size: 13px;

  th,
  td {
    padding: 9px 12px;
    border-bottom: 1px solid var(--mc-border);
    text-align: left;
    vertical-align: middle;
    color: var(--mc-text-primary);
  }

  th {
    background: var(--el-fill-color-light);
    color: var(--mc-text-secondary);
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
  }

  tbody tr:last-child td {
    border-bottom: 0;
  }

  .is-num {
    text-align: right;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
}

.course-table__name {
  display: block;
  font-weight: 500;
}

.course-table__code {
  display: block;
  margin-top: 2px;
  color: var(--mc-text-secondary);
  font-size: 11px;
  font-family: 'JetBrains Mono', 'SFMono-Regular', Consolas, monospace;
}

.learning__toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 12px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--mc-primary);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;

  &:hover {
    text-decoration: underline;
    text-underline-offset: 2px;
  }
}

@media (max-width: 900px) {
  .learning__summary {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .learning {
    padding: 18px 16px;
  }

  .learning__summary {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
