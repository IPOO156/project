<script setup lang="ts">
import type { GrowthExperience } from '../timelineConstants'
import { ElMessageBox } from 'element-plus'
import { Trash2, X } from 'lucide-vue-next'
import { computed, nextTick, ref, watch } from 'vue'
import { useSemesterRings } from '../composables/useSemesterRings'

interface Props {
  experience: GrowthExperience | null
  expandOrigin?: { x: number; y: number } | null
  visible: boolean
}

const props = withDefaults(defineProps<Props>(), {
  expandOrigin: null,
})

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'closed'): void
  (e: 'delete', id: string): void
}>()

const isOpen = ref(false)
const isAnimating = ref(false)
const originX = ref('50%')
const originY = ref('50%')
const origin = computed(() => `${originX.value} ${originY.value}`)

const { semesterLabel: formatSemester } = useSemesterRings()

const semesterLabel = computed(() => {
  if (!props.experience) return ''
  return formatSemester(props.experience.semester)
})

watch(
  [() => props.experience, () => props.visible, () => props.expandOrigin],
  async ([exp, visible, origin]) => {
    if (exp && visible && origin) {
      await openWithAnimation()
    } else if (!visible && isOpen.value) {
      closeWithAnimation()
    }
  },
  { immediate: true },
)

function setOrigin() {
  const origin = props.expandOrigin ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 }
  originX.value = `${origin.x}px`
  originY.value = `${origin.y}px`
}

async function openWithAnimation() {
  if (isOpen.value) return
  isAnimating.value = true
  setOrigin()
  await nextTick()
  // 双 rAF 确保浏览器先应用 transform-origin，再进入过渡状态
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      isOpen.value = true
    })
  })
}

function closeWithAnimation() {
  if (!isOpen.value) {
    isAnimating.value = false
    emit('closed')
    return
  }
  isOpen.value = false
  setTimeout(() => {
    isAnimating.value = false
    emit('closed')
  }, 550)
}

function handleClose() {
  emit('close')
}

async function handleDelete() {
  if (!props.experience) return
  try {
    await ElMessageBox.confirm('确定删除这条成长经历吗？删除后无法恢复。', '删除确认', {
      confirmButtonText: '确定删除',
      cancelButtonText: '取消',
      type: 'warning',
    })
    emit('delete', props.experience.id)
  } catch {
    // 用户取消，无需处理
  }
}

function handleBackdropClick(event: MouseEvent) {
  if (event.target === event.currentTarget) handleClose()
}
</script>

<template>
  <div
    v-show="isAnimating || isOpen"
    class="experience-detail-shell"
    :class="{ 'is-open': isOpen }"
  >
    <div class="experience-detail" :class="{ 'is-open': isOpen }" @click="handleBackdropClick">
      <div v-if="experience" class="detail-content">
        <div class="detail-header">
          <!-- 事件类型是后端只读字段，独立展示，不混入用户标签 -->
          <span v-if="experience.eventTypeLabel" class="detail-type"
            >类型 · {{ experience.eventTypeLabel }}</span
          >
          <span v-if="semesterLabel" class="detail-semester">{{ semesterLabel }}</span>
          <span v-if="experience.statusLabel" class="detail-status">{{
            experience.statusLabel
          }}</span>
          <span v-if="experience.sourceInvalid" class="detail-source-invalid">
            来源已失效{{ experience.sourceStatusLabel ? ` · ${experience.sourceStatusLabel}` : '' }}
          </span>
          <span class="detail-date">{{ experience.date }}</span>
        </div>

        <h2 class="detail-title">{{ experience.title }}</h2>
        <p class="detail-desc">{{ experience.description }}</p>

        <div class="detail-tags">
          <span v-for="tag in experience.tags" :key="tag" class="detail-tag">{{ tag }}</span>
        </div>

        <div class="detail-skills">
          <h3 class="detail-subtitle">能力成长</h3>
          <div v-for="skill in experience.skills" :key="skill.name" class="detail-skill">
            <div class="skill-row">
              <span class="skill-name">{{ skill.name }}</span>
              <span class="skill-value">{{ skill.growth }}%</span>
            </div>
            <div class="skill-track">
              <div class="skill-fill" :style="{ '--skill-growth': `${skill.growth}%` }" />
            </div>
          </div>
        </div>

        <div class="detail-actions">
          <button class="detail-delete" aria-label="删除" title="删除" @click="handleDelete">
            <Trash2 :size="20" />
          </button>
        </div>
      </div>
    </div>

    <!-- 关闭按钮放在滚动容器之外：.experience-detail 带 transform，
         fixed 子元素会退化为相对它定位并随内容滚出视口 -->
    <button class="detail-close" aria-label="关闭" title="关闭" @click="handleClose">
      <X :size="24" />
    </button>
  </div>
</template>

<style scoped lang="scss">
.experience-detail-shell {
  position: fixed;
  inset: 0;
  z-index: $z-overlay;
  // 外壳不参与命中，避免面板缩放到 0 时整屏拦截页面点击
  pointer-events: none;
}

.experience-detail {
  position: absolute;
  inset: 0;
  z-index: 0;
  background: var(--gt-bg-page, #f4efe6);
  overflow-y: auto;
  transform: scale(0);
  opacity: 0;
  border-radius: 50%;
  transform-origin: v-bind(origin);
  transition:
    transform 0.6s $ease-emphasized,
    opacity 0.45s ease,
    border-radius 0.55s ease;
  will-change: transform, opacity;
  pointer-events: auto;
}

.experience-detail.is-open {
  transform: scale(1);
  opacity: 1;
  border-radius: 0;
}

.detail-close {
  position: absolute;
  top: 5rem;
  right: 2rem;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 1px solid rgba(var(--gt-bark-rgb, 61 43 31), 0.12);
  background: rgba(var(--gt-card-rgb, 255 252 247), 0.9);
  color: var(--gt-accent-mid, #5c3d28);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: $z-overlay;
  pointer-events: auto;
  @include transition-ui($duration-slow);
}

// 跟随面板一起淡入淡出（按钮已移出面板的 opacity 过渡范围）
.experience-detail-shell:not(.is-open) .detail-close {
  opacity: 0;
  pointer-events: none;
}

.detail-close:hover {
  background: var(--gt-accent-mid, #5c3d28);
  color: var(--gt-bg-page, #f4efe6);
  transform: rotate(90deg);
}

.detail-content {
  max-width: 720px;
  margin: 0 auto;
  padding: 12vh 2rem 6rem;
  opacity: 0;
  transform: translateY(30px);
  transition:
    opacity 0.4s $ease-emphasized,
    transform 0.4s $ease-emphasized;
  will-change: opacity, transform;
}

.experience-detail.is-open .detail-content {
  opacity: 1;
  transform: translateY(0);
  transition-delay: 0.2s;
}

.detail-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem 1rem;
  margin-bottom: 1.5rem;
}

.detail-type {
  font-family: var(--gt-font-ui);
  font-size: 0.75rem;
  letter-spacing: 0.5px;
  color: var(--gt-accent, #8b6340);
  border: 1px solid color-mix(in srgb, var(--gt-accent, #8b6340) 35%, transparent);
  padding: 6px 14px;
  border-radius: 100px;
  background: color-mix(in srgb, var(--gt-accent, #8b6340) 8%, transparent);
}

.detail-semester {
  font-family: var(--gt-font-ui);
  font-size: 0.75rem;
  letter-spacing: 0.5px;
  color: var(--gt-accent-mid, #5c3d28);
  border: 1px solid rgba(var(--gt-bark-rgb, 61 43 31), 0.12);
  padding: 6px 14px;
  border-radius: 100px;
}

.detail-status {
  font-family: var(--gt-font-ui);
  font-size: 0.75rem;
  letter-spacing: 0.5px;
  color: #3a7a4f;
  border: 1px solid rgba(58, 122, 79, 0.35);
  padding: 6px 14px;
  border-radius: 100px;
  background: rgba(58, 122, 79, 0.08);
}

.detail-source-invalid {
  font-size: 0.75rem;
  color: #8a5a2b;
  border: 1px solid rgba(138, 90, 43, 0.3);
  background: rgba(138, 90, 43, 0.08);
  padding: 6px 14px;
  border-radius: 100px;
}

.detail-date {
  font-family: var(--gt-font-mono);
  font-size: 0.75rem;
  color: var(--text-light, #9a8474);
  font-variant-numeric: tabular-nums;
}

.detail-title {
  font-family: var(--gt-font-display);
  font-size: clamp(2.2rem, 5vw, 3.6rem);
  font-weight: 600;
  letter-spacing: 1px;
  color: var(--bark-dark, #2d1e12);
  margin-bottom: 1.5rem;
  line-height: 1.3;
}

.detail-desc {
  font-size: 1.15rem;
  color: var(--text-mid, #6b5443);
  line-height: 2;
  margin-bottom: 2.5rem;
}

.detail-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 3rem;
}

.detail-tag {
  font-family: var(--gt-font-ui);
  font-size: 0.75rem;
  letter-spacing: 0.5px;
  padding: 8px 14px;
  border: 1px solid rgba(var(--gt-bark-rgb, 61 43 31), 0.12);
  border-radius: 100px;
  color: var(--text-mid, #6b5443);
}

.detail-subtitle {
  font-family: var(--gt-font-ui);
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 2px;
  color: var(--gt-accent, #8b6340);
  margin-bottom: 1.5rem;
}

.detail-skills {
  max-width: 560px;
}

.detail-skill {
  margin-bottom: 1.5rem;
}

.skill-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.5rem;
}

.skill-name {
  font-size: 0.9rem;
  color: var(--text-mid, #6b5443);
}

.skill-value {
  font-family: var(--gt-font-mono);
  font-size: 0.75rem;
  color: var(--text-light, #9a8474);
  font-variant-numeric: tabular-nums;
}

.skill-track {
  height: 6px;
  background: rgba(var(--gt-bark-rgb, 61 43 31), 0.08);
  border-radius: 3px;
  overflow: hidden;
}

.skill-fill {
  width: var(--skill-growth, 0%);
  height: 100%;
  background: linear-gradient(to right, var(--gt-accent, #8b6340), var(--gt-gold, #c8943e));
  border-radius: 3px;
  transition: width 1s ease;
}

.detail-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 3rem;
}

.detail-delete {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 1px solid rgba(var(--gt-bark-rgb, 61 43 31), 0.12);
  background: rgba(var(--gt-card-rgb, 255 252 247), 0.8);
  color: var(--gt-accent, #8b6340);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  @include transition-ui($duration-slow);
}

.detail-delete:hover {
  background: #b94e4e;
  border-color: #b94e4e;
  color: #fff;
  transform: rotate(-8deg) scale(1.08);
}

.detail-delete:active {
  transform: scale(0.96);
}

@media (max-width: 768px) {
  // 窄屏：顶部 56px 是站点顶栏（含用户头像），关闭按钮必须落在顶栏下方，
  // 并留出右侧安全区，避免刘海屏/横屏时贴边。
  .detail-close {
    top: calc(#{$header-height} + 12px);
    right: calc(16px + env(safe-area-inset-right, 0px));
  }

  // 顶部预留关闭按钮的高度，避免标题/日期/标签被按钮压住
  .detail-content {
    padding: calc(#{$header-height} + 68px) 1.25rem 4rem;
  }

  .detail-actions {
    margin-top: 2.5rem;
  }

  .detail-delete {
    width: 48px;
    height: 48px;
  }
}
</style>
