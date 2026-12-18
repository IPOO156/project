<script setup lang="ts">
import type { GrowthExperience } from '../timelineConstants'
import { ElMessageBox } from 'element-plus'
import {
  Briefcase,
  GraduationCap,
  HeartHandshake,
  Pencil,
  Sparkles,
  Trash2,
  TrendingUp,
  Trophy,
} from 'lucide-vue-next'
import { useSemesterRings } from '../composables/useSemesterRings'
import { TIMELINE_EVENT_TYPE_COLORS } from '../timelineConstants'

interface Props {
  experience: GrowthExperience
  index: number
  isVisible: boolean
  isSelected: boolean
  ringColor: string
}

const props = defineProps<Props>()

const emit = defineEmits<{
  (e: 'click', id: string): void
  (e: 'edit', id: string): void
  (e: 'delete', id: string): void
}>()

const { semesterLabel } = useSemesterRings()

async function handleDelete(event: MouseEvent) {
  event.stopPropagation()
  try {
    await ElMessageBox.confirm('确定删除这条成长经历吗？删除后无法恢复。', '删除确认', {
      confirmButtonText: '确定删除',
      cancelButtonText: '取消',
      type: 'warning',
    })
    emit('delete', props.experience.id)
  } catch {
    // user cancelled
  }
}

function handleEdit(event: MouseEvent) {
  event.stopPropagation()
  emit('edit', props.experience.id)
}

/** 事件类型图标：按后端 eventType（1-6）取，不再根据标签文字猜测 */
function getTypeIcon(type?: number) {
  switch (type) {
    case 1:
      return Trophy
    case 2:
      return GraduationCap
    case 3:
      return HeartHandshake
    case 4:
      return Briefcase
    case 5:
      return TrendingUp
    case 6:
      return Sparkles
    default:
      return Sparkles
  }
}

function getTypeColor(type?: number): string {
  return (type != null ? TIMELINE_EVENT_TYPE_COLORS[type] : undefined) ?? '#8b6340'
}
</script>

<template>
  <div
    class="growth-card"
    :class="{
      visible: isVisible,
      'growth-card--selected': isSelected,
      'growth-card--invalid': experience.sourceInvalid,
    }"
    :style="{ '--card-edge-offset': '1.5rem' }"
    @click="emit('click', experience.id)"
  >
    <div class="card-right-edge">
      <div class="card-actions">
        <button class="edit-btn" aria-label="编辑" title="编辑" @click.stop="handleEdit">
          <Pencil :size="13" />
        </button>
        <button class="delete-btn" aria-label="删除" title="删除" @click.stop="handleDelete">
          <Trash2 :size="14" />
        </button>
      </div>
      <span class="card-index" aria-hidden="true">{{ String(index + 1).padStart(2, '0') }}</span>
    </div>
    <div class="card-top">
      <span
        v-if="experience.eventTypeLabel"
        class="card-type-badge"
        :style="{ '--type-color': getTypeColor(experience.eventType) }"
      >
        <component :is="getTypeIcon(experience.eventType)" :size="12" />
        <span>{{ experience.eventTypeLabel }}</span>
      </span>
      <span v-if="experience.semester" class="card-season-badge">{{
        semesterLabel(experience.semester)
      }}</span>
      <span v-if="experience.statusLabel" class="card-status-label">{{
        experience.statusLabel
      }}</span>
      <span v-if="experience.sourceInvalid" class="card-source-invalid">
        来源已失效{{ experience.sourceStatusLabel ? ` · ${experience.sourceStatusLabel}` : '' }}
      </span>
      <span v-if="experience.date" class="card-year-inline">{{ experience.date }}</span>
    </div>
    <h3 class="card-title">{{ experience.title }}</h3>
    <p class="card-body">{{ experience.description }}</p>

    <div class="card-skills">
      <div v-for="skill in experience.skills" :key="skill.name" class="card-skill">
        <div class="card-skill-header">
          <span class="card-skill-name">{{ skill.name }}</span>
          <span class="card-skill-pct">{{ skill.growth }}%</span>
        </div>
        <div class="card-skill-track">
          <div class="card-skill-fill" :style="{ '--fill-width': `${skill.growth}%` }" />
        </div>
      </div>
    </div>

    <div class="card-tags">
      <span v-for="tag in experience.tags" :key="tag" class="card-tag">{{ tag }}</span>
    </div>
  </div>
</template>

<style scoped lang="scss">
.growth-card--selected {
  border-color: var(--ring-color, var(--bark-light, #8b6340));
  background: rgba(var(--gt-card-rgb, 255 252 247), 0.95);
  box-shadow:
    0 0 0 1.5px var(--ring-color, var(--bark-light, #8b6340)),
    0 18px 50px rgba(var(--gt-shadow-rgb, 26 18 10), 0.1),
    0 4px 12px rgba(var(--gt-shadow-rgb, 26 18 10), 0.05);
  transform: translateY(-3px) scale(1.01);
}

.growth-card {
  padding: 2.25rem 2.5rem 3.25rem;
  border-radius: $radius-2xl;
  background: var(--gt-card);
  /* 在卡片底色上叠一点暖调，保留手账质感而不偏离品牌中性色 */
  background: color-mix(in srgb, var(--gt-card) 97%, var(--gt-accent) 3%);
  border: 1px solid rgba(var(--gt-bark-rgb, 61 43 31), 0.12);
  box-shadow:
    0 2px 8px rgba(var(--gt-shadow-rgb, 26 18 10), 0.05),
    0 10px 30px rgba(var(--gt-shadow-rgb, 26 18 10), 0.06),
    inset 0 1px 0 rgba(255, 255, 255, 0.6);
  position: relative;
  overflow: hidden;
  /* 进入动画由父 TimelineNode 的 :deep(.growth-card) 控制 */
  transition:
    border-color 0.35s ease,
    background 0.35s ease,
    box-shadow 0.35s ease;
}

.growth-card:hover {
  border-color: rgba(var(--gt-bark-rgb, 61 43 31), 0.22);
  background: var(--gt-card-hover);
  box-shadow:
    0 6px 16px rgba(var(--gt-shadow-rgb, 26 18 10), 0.08),
    0 22px 56px rgba(var(--gt-shadow-rgb, 26 18 10), 0.12),
    inset 0 1px 0 rgba(255, 255, 255, 0.8);
  transform: translateY(-6px) scale(1.01);
}

.card-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 0.8rem;
  margin-bottom: 1rem;
  padding-right: 6.25rem;
}

.card-right-edge {
  position: absolute;
  top: 1.25rem;
  bottom: 1.25rem;
  right: var(--card-edge-offset, 1.5rem);
  width: 3.5rem;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: flex-end;
  pointer-events: none;
  z-index: 2;
}

.card-actions {
  position: static;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.5rem;
  pointer-events: auto;
}

.card-index {
  width: 100%;
  font-family: var(--gt-font-mono);
  font-size: 2.75rem;
  font-weight: 500;
  color: var(--ring-color, var(--bark-light, #8b6340));
  opacity: 0.22;
  line-height: 1;
  text-align: right;
  pointer-events: none;
  font-variant-numeric: tabular-nums;
}

.delete-btn,
.edit-btn {
  position: relative;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: var(--ring-color, var(--bark-light, #8b6340));
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  opacity: 0.55;
  transition:
    opacity 0.25s $ease-emphasized,
    background 0.2s ease,
    color 0.2s ease;
  z-index: 5;
}

.growth-card:hover .delete-btn,
.growth-card:hover .edit-btn,
.delete-btn:focus-visible,
.edit-btn:focus-visible {
  opacity: 1;
}

.delete-btn:hover {
  background: #b94e4e;
  color: #fff;
  transform: scale(1.1);
}

.edit-btn:hover {
  background: var(--gt-accent, #8b6340);
  color: var(--gt-on-accent, #fff);
  transform: scale(1.1);
}

.delete-btn:active,
.edit-btn:active {
  transform: scale(0.96);
}

/* 事件类型：后端只读字段，独立于用户标签展示 */
.card-type-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.25rem 0.7rem;
  border-radius: 100px;
  border: 1px solid color-mix(in srgb, var(--type-color, #8b6340) 35%, transparent);
  background: color-mix(in srgb, var(--type-color, #8b6340) 8%, transparent);
  color: var(--type-color, var(--gt-accent, #8b6340));
  font-family: var(--gt-font-ui);
  font-size: 0.72rem;
  letter-spacing: 0.5px;
  flex-shrink: 0;
  white-space: nowrap;
}

.card-season-badge {
  font-family: var(--gt-font-ui);
  font-size: 0.72rem;
  letter-spacing: 0.5px;
  color: var(--ring-color, var(--bark-light, #8b6340));
  border: 1px solid rgba(var(--gt-bark-rgb, 61 43 31), 0.1);
  padding: 0.25rem 0.7rem;
  border-radius: 100px;
  background: rgba(var(--gt-bark-rgb, 61 43 31), 0.02);
  flex-shrink: 0;
  white-space: nowrap;
}

.card-status-label {
  font-family: var(--gt-font-ui);
  font-size: 0.72rem;
  letter-spacing: 0.5px;
  color: #3a7a4f;
  border: 1px solid rgba(58, 122, 79, 0.35);
  padding: 0.25rem 0.7rem;
  border-radius: 100px;
  background: rgba(58, 122, 79, 0.08);
  flex-shrink: 0;
  white-space: nowrap;
}

.card-source-invalid {
  font-size: 0.72rem;
  color: #8a5a2b;
  border: 1px solid rgba(138, 90, 43, 0.3);
  background: rgba(138, 90, 43, 0.08);
  padding: 0.25rem 0.7rem;
  border-radius: 100px;
  white-space: nowrap;
}

.growth-card--invalid .card-title,
.growth-card--invalid .card-body,
.growth-card--invalid .card-skills,
.growth-card--invalid .card-tags {
  opacity: 0.55;
}

.card-year-inline {
  font-family: var(--gt-font-mono);
  font-size: 0.72rem;
  letter-spacing: 0.5px;
  color: var(--text-light, #9a8474);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.card-title {
  font-family: var(--gt-font-display);
  font-size: 1.7rem;
  font-weight: 600;
  color: var(--bark-dark, #2d1e12);
  margin-bottom: 0.7rem;
  line-height: 1.45;
  letter-spacing: 0.5px;
}

.card-body {
  font-size: 0.98rem;
  color: var(--text-mid, #6b5443);
  line-height: 1.9;
  margin-bottom: 1.2rem;
}

.card-skills {
  margin-bottom: 1.2rem;
}

.card-skill {
  margin-bottom: 0.6rem;
}

.card-skill-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.3rem;
}

.card-skill-name {
  font-family: var(--gt-font-ui);
  font-size: 0.8rem;
  letter-spacing: 0.5px;
  color: var(--text-mid, #6b5443);
}

.card-skill-pct {
  font-family: var(--gt-font-mono);
  font-size: 0.75rem;
  color: var(--text-light, #9a8474);
  font-variant-numeric: tabular-nums;
}

.card-skill-track {
  height: 3px;
  background: rgba(var(--gt-bark-rgb, 61 43 31), 0.08);
  border-radius: 2px;
  overflow: hidden;
}

.card-skill-fill {
  height: 100%;
  background: var(--ring-color, var(--bark-light, #8b6340));
  border-radius: 2px;
  width: 0;
  opacity: 0;
  transform: translateX(-8px);
  transition:
    width 1.2s $ease-emphasized,
    opacity 0.6s $ease-emphasized,
    transform 0.6s $ease-emphasized;
}

.growth-card.visible .card-skill-fill {
  width: var(--fill-width, 0%);
  opacity: 1;
  transform: translateX(0);
}

.growth-card.visible .card-skill:nth-child(1) .card-skill-fill {
  transition-delay: 0.12s;
}
.growth-card.visible .card-skill:nth-child(2) .card-skill-fill {
  transition-delay: 0.24s;
}
.growth-card.visible .card-skill:nth-child(3) .card-skill-fill {
  transition-delay: 0.36s;
}
.growth-card.visible .card-skill:nth-child(4) .card-skill-fill {
  transition-delay: 0.48s;
}
.growth-card.visible .card-skill:nth-child(5) .card-skill-fill {
  transition-delay: 0.6s;
}

.card-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-top: 1rem;
}

.card-tag {
  font-family: var(--gt-font-ui);
  font-size: 0.72rem;
  letter-spacing: 0.5px;
  padding: 0.3rem 0.65rem;
  border: 1px solid rgba(var(--gt-bark-rgb, 61 43 31), 0.08);
  border-radius: 100px;
  color: var(--text-light, #9a8474);
  opacity: 0;
  transform: translateY(10px);
  transition:
    border-color 0.3s $ease-standard,
    color 0.3s $ease-standard,
    opacity 0.5s $ease-emphasized,
    transform 0.5s $ease-emphasized;
}

.card-tag:hover {
  border-color: var(--ring-color, var(--bark-light, #8b6340));
  color: var(--ring-color, var(--bark-light, #8b6340));
}

.growth-card.visible .card-tag {
  opacity: 1;
  transform: translateY(0);
}

.growth-card.visible .card-tag:nth-child(1) {
  transition-delay: 0s;
}
.growth-card.visible .card-tag:nth-child(2) {
  transition-delay: 0.04s;
}
.growth-card.visible .card-tag:nth-child(3) {
  transition-delay: 0.08s;
}
.growth-card.visible .card-tag:nth-child(4) {
  transition-delay: 0.12s;
}
.growth-card.visible .card-tag:nth-child(5) {
  transition-delay: 0.16s;
}
.growth-card.visible .card-tag:nth-child(6) {
  transition-delay: 0.2s;
}
.growth-card.visible .card-tag:nth-child(7) {
  transition-delay: 0.24s;
}
.growth-card.visible .card-tag:nth-child(8) {
  transition-delay: 0.28s;
}

@media (hover: none) {
  .delete-btn,
  .edit-btn {
    opacity: 1;
    transform: scale(1);
  }
}

@media (max-width: 768px) {
  .growth-card {
    --card-edge-offset: 1rem;
    padding: 1.5rem;
    padding-top: 3.25rem;
    border-radius: $radius-xl;
  }

  .card-right-edge {
    top: 1rem;
    bottom: 1rem;
    right: var(--card-edge-offset, 1rem);
    width: 3rem;
  }

  .card-index {
    font-size: 2.4rem;
  }
  .card-title {
    font-size: 1.35rem;
  }
  .card-top {
    padding-right: 4.5rem;
  }
  .delete-btn,
  .edit-btn {
    width: 18px;
    height: 18px;
    opacity: 1;
    transform: scale(1);
  }
}

/* 兜底规则已移至 src/assets/styles/motion-override.scss 统一管理
   （项目内"强制启用动画"开关可一键覆盖） */

[data-theme='dark'] .growth-card {
  background: var(--gt-card);
  border-color: rgba(var(--gt-bark-rgb, 200 180 160), 0.28);
  box-shadow:
    0 6px 20px rgba(0, 0, 0, 0.28),
    0 16px 40px rgba(0, 0, 0, 0.2),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);
}

[data-theme='dark'] .growth-card:hover {
  background: var(--gt-card-hover);
  border-color: rgba(var(--gt-bark-rgb, 200 180 160), 0.36);
}

[data-theme='dark'] .card-title {
  color: var(--bark-dark, #f1f5f9);
}
[data-theme='dark'] .card-body {
  color: var(--text-mid, #d4c4b0);
}

[data-theme='dark'] .card-year-inline,
[data-theme='dark'] .card-skill-name,
[data-theme='dark'] .card-skill-pct,
[data-theme='dark'] .card-tag {
  color: var(--text-light, #a89a8a);
}

[data-theme='dark'] .card-tag {
  border-color: rgba(var(--gt-bark-rgb, 200 180 160), 0.14);
}

[data-theme='dark'] .card-tag:hover {
  border-color: var(--ring-color, var(--bark-light, #d4a574));
  color: var(--ring-color, var(--bark-light, #d4a574));
}

[data-theme='dark'] .card-skill-track {
  background: rgba(var(--gt-bark-rgb, 200 180 160), 0.12);
}

[data-theme='dark'] .delete-btn,
[data-theme='dark'] .edit-btn {
  background: rgba(var(--gt-card-rgb, 30 28 26), 0.85);
  color: var(--ring-color, var(--bark-light, #d4a574));
}

[data-theme='dark'] .delete-btn:hover {
  background: #b94e4e;
  color: #fff;
}

[data-theme='dark'] .edit-btn:hover {
  background: var(--gt-accent, #d4a574);
  color: var(--gt-on-accent, #0f172a);
}

[data-theme='dark'] .card-type-badge {
  background: color-mix(in srgb, var(--type-color, #d4a574) 16%, transparent);
  border-color: color-mix(in srgb, var(--type-color, #d4a574) 45%, transparent);
}

[data-theme='dark'] .card-season-badge {
  border-color: rgba(var(--gt-bark-rgb, 200 180 160), 0.16);
  background: rgba(var(--gt-bark-rgb, 200 180 160), 0.06);
}
</style>
