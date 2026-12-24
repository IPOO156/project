<script setup lang="ts">
/**
 * SeasonSwitcher - 年鉴「四季篇章」季度切换组件
 *
 * 从年度年鉴设计稿中提取：顶部季度标签栏 + 左文案 / 右视觉的双栏版面，
 * 切换时左侧文案纸页翻入（translateX + rotateY）、右侧图像高光扫过（sheen），
 * 背景色与几何图形形态随季度平滑过渡；支持点击、键盘方向键、触摸滑动与鼠标视差。
 */
import type { SeasonMilestone } from './SeasonSwitcher.types'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'

const props = withDefaults(
  defineProps<{
    items: SeasonMilestone[]
    modelValue?: number
    year?: string
    caption?: string
  }>(),
  {
    modelValue: 0,
    year: '2026',
    caption: 'A YEAR OF GROWTH',
  },
)

const emit = defineEmits<{ 'update:modelValue': [index: number] }>()

const spreadRef = ref<HTMLElement | null>(null)
const sceneRef = ref<HTMLElement | null>(null)
const tabRefs = ref<Array<HTMLButtonElement | null>>([])
const activeIndex = ref(0)
const changing = ref(false)

let sceneFrame = 0
let touchStartX = 0
let sceneBound = false

const panelId = `season-panel-${useId()}`
const current = computed(() => props.items[activeIndex.value])
const total = computed(() => props.items.length)
const pageLabel = computed(() => `${pad(activeIndex.value + 1)} / ${pad(total.value)}`)
const chapterLabel = computed(() => pad(activeIndex.value + 1))
const yearTop = computed(() => props.year.slice(0, 2))
const yearBottom = computed(() => props.year.slice(2) || props.year)

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function normalize(index: number): number {
  if (total.value === 0) return 0
  return ((index % total.value) + total.value) % total.value
}

function setTabRef(el: Element | null, index: number) {
  tabRefs.value[index] = el instanceof HTMLButtonElement ? el : null
}

/** 先移除 is-changing 并强制回流，再挂回，保证连续切换时动画可以重播 */
async function replayChange() {
  changing.value = false
  await nextTick()
  if (!spreadRef.value) return
  void spreadRef.value.offsetWidth
  changing.value = true
}

function select(index: number, focusTab = false) {
  const next = normalize(index)
  activeIndex.value = next
  emit('update:modelValue', next)
  void replayChange()
  if (focusTab) {
    void nextTick(() => tabRefs.value[next]?.focus())
  }
}

function onTabKeydown(event: KeyboardEvent, index: number) {
  let nextIndex: number | null = null
  if (event.key === 'ArrowRight') nextIndex = index + 1
  else if (event.key === 'ArrowLeft') nextIndex = index - 1
  else if (event.key === 'Home') nextIndex = 0
  else if (event.key === 'End') nextIndex = total.value - 1
  if (nextIndex === null) return
  event.preventDefault()
  select(nextIndex, true)
}

function onTouchStart(event: TouchEvent) {
  touchStartX = event.changedTouches[0]?.clientX ?? 0
}

function onTouchEnd(event: TouchEvent) {
  const endX = event.changedTouches[0]?.clientX ?? touchStartX
  const delta = endX - touchStartX
  if (Math.abs(delta) > 55) select(activeIndex.value + (delta < 0 ? 1 : -1))
}

function onScenePointerMove(event: PointerEvent) {
  const scene = sceneRef.value
  if (!scene || !sceneBound) return
  if (sceneFrame) cancelAnimationFrame(sceneFrame)
  sceneFrame = requestAnimationFrame(() => {
    const rect = scene.getBoundingClientRect()
    scene.style.setProperty(
      '--scene-x',
      ((event.clientX - rect.left) / rect.width - 0.5).toFixed(3),
    )
    scene.style.setProperty(
      '--scene-y',
      ((event.clientY - rect.top) / rect.height - 0.5).toFixed(3),
    )
    sceneFrame = 0
  })
}

function resetScene() {
  const scene = sceneRef.value
  if (!scene) return
  scene.style.setProperty('--scene-x', '0')
  scene.style.setProperty('--scene-y', '0')
}

function bindSceneParallax() {
  const scene = sceneRef.value
  if (!scene || typeof window.matchMedia !== 'function') return
  const finePointer = window.matchMedia('(pointer: fine)')
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  if (!finePointer.matches || reduceMotion.matches) return
  scene.addEventListener('pointermove', onScenePointerMove, { passive: true })
  scene.addEventListener('pointerleave', resetScene)
  sceneBound = true
}

function unbindSceneParallax() {
  const scene = sceneRef.value
  if (!scene) return
  scene.removeEventListener('pointermove', onScenePointerMove)
  scene.removeEventListener('pointerleave', resetScene)
  sceneBound = false
  cancelAnimationFrame(sceneFrame)
}

watch(
  () => props.modelValue,
  (value) => {
    const next = normalize(value)
    if (next === activeIndex.value) return
    activeIndex.value = next
    void replayChange()
  },
)

watch(
  () => props.items.length,
  () => {
    activeIndex.value = normalize(activeIndex.value)
  },
)

watch(activeIndex, () => {
  void nextTick(resetScene)
})

onMounted(() => {
  activeIndex.value = normalize(props.modelValue)
  void nextTick(() => {
    bindSceneParallax()
    void replayChange()
  })
})

onBeforeUnmount(unbindSceneParallax)
</script>

<template>
  <div class="season-switcher">
    <div class="season-tabs" role="tablist" aria-label="季度切换">
      <button
        v-for="(item, index) in items"
        :id="`${panelId}-tab-${index}`"
        :key="item.quarter"
        :ref="(el) => setTabRef(el as Element | null, index)"
        type="button"
        role="tab"
        class="season-tab"
        :class="{ 'is-active': index === activeIndex }"
        :aria-selected="index === activeIndex"
        :aria-controls="panelId"
        :tabindex="index === activeIndex ? 0 : -1"
        @click="select(index)"
        @keydown="onTabKeydown($event, index)"
      >
        <strong>{{ item.quarter }}</strong>
        <span>{{ item.tag }}</span>
        <small>{{ pad(index + 1) }}</small>
      </button>
    </div>

    <div
      v-if="current"
      :id="panelId"
      ref="spreadRef"
      class="season-spread"
      :class="{ 'is-changing': changing }"
      role="tabpanel"
      :aria-labelledby="`${panelId}-tab-${activeIndex}`"
      aria-live="polite"
      @touchstart.passive="onTouchStart"
      @touchend.passive="onTouchEnd"
    >
      <div class="season-spread__copy">
        <div class="season-meta">
          <span>{{ current.date }}</span>
          <span>{{ current.tag }}</span>
        </div>
        <h3>{{ current.title }}</h3>
        <p>{{ current.description }}</p>
        <div class="season-stat">
          <strong>{{ current.stat }}</strong>
          <span>{{ current.statLabel }}</span>
        </div>
        <div class="season-arrows">
          <button type="button" aria-label="上一季度" @click="select(activeIndex - 1)">
            ← 上一章
          </button>
          <span>{{ pageLabel }}</span>
          <button type="button" aria-label="下一季度" @click="select(activeIndex + 1)">
            下一章 →
          </button>
        </div>
      </div>

      <div
        ref="sceneRef"
        class="season-spread__art"
        :data-quarter="current.quarter"
        aria-hidden="true"
      >
        <span class="season-big-quarter">{{ current.quarter }}</span>
        <div class="season-shape season-shape--one" />
        <div class="season-shape season-shape--two" />
        <div class="season-shape season-shape--three" />
        <span class="season-art-caption">
          {{ caption }}<br />
          CHAPTER <b>{{ chapterLabel }}</b>
        </span>
        <span class="season-art-year">{{ yearTop }}<br />{{ yearBottom }}</span>
      </div>
    </div>

    <div v-else class="season-empty" role="status">暂无可展示的季度篇章</div>
  </div>
</template>

<style scoped lang="scss">
.season-switcher {
  --ss-paper: #f7f3eb;
  --ss-ink: #20251f;
  --ss-muted: #73766c;
  --ss-line: rgba(32, 37, 31, 0.17);
  --ss-accent: #b44330;
  --ss-green: #344c3e;
  --ss-ease: cubic-bezier(0.22, 1, 0.36, 1);
  --ss-display:
    'Bahnschrift', 'DIN Condensed', 'Arial Narrow', 'PingFang SC', 'Microsoft YaHei', sans-serif;
  --ss-serif: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  --ss-sans: 'PingFang SC', 'Microsoft YaHei UI', 'Microsoft YaHei', 'Noto Sans CJK SC', sans-serif;
  color: var(--ss-ink);
  font-family: var(--ss-serif);
}

.season-tabs {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  border-bottom: 1px solid var(--ss-line);
}

.season-tab {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 15px;
  padding: 20px 24px;
  border: 0;
  border-right: 1px solid var(--ss-line);
  background: transparent;
  text-align: left;
  color: var(--ss-muted);
  cursor: pointer;
  transition:
    color 0.3s,
    background 0.3s;

  &:first-child {
    border-left: 1px solid var(--ss-line);
  }

  &::after {
    content: '';
    position: absolute;
    left: 0;
    right: 100%;
    bottom: -1px;
    height: 3px;
    background: var(--ss-accent);
    transition: right 0.5s var(--ss-ease);
  }

  &.is-active {
    color: var(--ss-ink);
    background: var(--ss-paper);

    &::after {
      right: 0;
    }
  }

  &:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: -2px;
  }

  strong {
    font-family: var(--ss-display);
    font-size: 29px;
    font-weight: 500;
  }

  span {
    font-size: 12px;
    letter-spacing: 0.1em;
  }

  small {
    font-family: var(--ss-sans);
    font-size: 8px;
    color: var(--ss-muted);
  }
}

.season-spread {
  display: grid;
  grid-template-columns: 1fr 1.08fr;
  min-height: 570px;
  background: var(--ss-paper);
  perspective: 1400px;

  &.is-changing .season-spread__copy {
    animation: season-paper-turn-in 0.65s var(--ss-ease) both;
  }

  &.is-changing .season-spread__art::after {
    animation: season-page-sheen 0.85s var(--ss-ease) both;
  }
}

@keyframes season-paper-turn-in {
  from {
    opacity: 0;
    transform: translateX(30px) rotateY(3deg);
    transform-origin: left;
  }

  to {
    opacity: 1;
    transform: translateX(0) rotateY(0);
  }
}

@keyframes season-page-sheen {
  to {
    transform: translateX(110%);
  }
}

.season-spread__copy {
  display: flex;
  flex-direction: column;
  padding: clamp(40px, 5vw, 75px);

  > p {
    max-width: 470px;
    margin: 0;
    color: var(--ss-muted);
    font-size: 14px;
    line-height: 2.1;
  }

  h3 {
    max-width: 460px;
    margin: 38px 0 24px;
    font-size: clamp(30px, 3vw, 44px);
    font-weight: 500;
    line-height: 1.5;
    letter-spacing: -0.04em;
  }
}

.season-meta {
  display: flex;
  align-items: center;
  gap: 20px;
  color: var(--ss-muted);
  font-family: var(--ss-sans);
  font-size: 10px;
  letter-spacing: 0.12em;

  span:last-child {
    padding: 5px 9px;
    border: 1px solid rgba(180, 67, 48, 0.3);
    color: var(--ss-accent);
  }
}

.season-stat {
  display: flex;
  align-items: baseline;
  gap: 18px;
  margin-top: auto;
  padding-top: 40px;

  strong {
    color: var(--ss-accent);
    font-family: var(--ss-display);
    font-size: 63px;
    font-weight: 500;
    line-height: 1;
    letter-spacing: -0.04em;
  }

  span {
    color: var(--ss-muted);
    font-size: 12px;
  }
}

.season-arrows {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 38px;
  padding-top: 22px;
  border-top: 1px solid var(--ss-line);

  button {
    padding: 8px 0;
    border: 0;
    background: none;
    color: var(--ss-muted);
    font: inherit;
    font-size: 11px;
    cursor: pointer;
    transition: color 0.25s;

    &:hover {
      color: var(--ss-accent);
    }

    &:focus-visible {
      outline: 2px solid var(--ss-accent);
      outline-offset: 2px;
    }
  }

  > span {
    font-family: var(--ss-display);
    font-size: 10px;
    letter-spacing: 0.15em;
  }
}

.season-spread__art {
  --scene-x: 0;
  --scene-y: 0;
  position: relative;
  min-height: 500px;
  overflow: hidden;
  background: #d9d5c7;
  transition: background 0.7s ease;

  &::after {
    content: '';
    position: absolute;
    z-index: 4;
    inset: 0;
    pointer-events: none;
    background: linear-gradient(100deg, transparent 35%, rgba(255, 255, 255, 0.3), transparent 65%);
    transform: translateX(-110%);
  }

  &[data-quarter='Q2'] {
    background: #cbd4c3;
  }

  &[data-quarter='Q3'] {
    background: #d6c6ae;
  }

  &[data-quarter='Q4'] {
    background: #c6d0cf;
  }
}

.season-big-quarter {
  position: absolute;
  z-index: 3;
  left: 50%;
  top: 47%;
  color: var(--ss-paper);
  font-family: var(--ss-display);
  font-size: clamp(150px, 17vw, 250px);
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.09em;
  opacity: 0.87;
  mix-blend-mode: difference;
  transform: translate(-50%, -50%);
}

.season-shape {
  position: absolute;
  transition:
    transform 1.1s var(--ss-ease),
    border-radius 1.1s var(--ss-ease),
    background 0.7s;
}

.season-shape--one {
  width: 65%;
  aspect-ratio: 1;
  border-radius: 50%;
  background: var(--ss-accent);
  left: -15%;
  top: -18%;
  translate: calc(var(--scene-x) * 12px) calc(var(--scene-y) * 10px);
}

.season-shape--two {
  width: 80%;
  height: 48%;
  background: var(--ss-green);
  left: 18%;
  bottom: -12%;
  clip-path: polygon(0 60%, 18% 25%, 35% 52%, 58% 8%, 77% 47%, 100% 21%, 100% 100%, 0 100%);
  translate: calc(var(--scene-x) * -17px) calc(var(--scene-y) * -8px);
}

.season-shape--three {
  width: 44%;
  height: 65%;
  border: 1px solid rgba(32, 37, 31, 0.35);
  border-radius: 50%;
  right: -10%;
  top: 18%;
  transform: rotate(32deg);
  translate: calc(var(--scene-x) * 22px) calc(var(--scene-y) * 14px);
}

.season-spread__art[data-quarter='Q2'] {
  .season-shape--one {
    width: 55%;
    border-radius: 0;
    left: 20%;
    top: -25%;
    transform: rotate(24deg);
  }

  .season-shape--two {
    background: #667b55;
    clip-path: polygon(0 75%, 20% 35%, 42% 68%, 64% 20%, 83% 56%, 100% 36%, 100% 100%, 0 100%);
  }
}

.season-spread__art[data-quarter='Q3'] {
  .season-shape--one {
    width: 52%;
    border-radius: 50% 50% 0 0;
    left: 26%;
    top: 4%;
  }

  .season-shape--two {
    background: #9a673a;
  }
}

.season-spread__art[data-quarter='Q4'] {
  .season-shape--one {
    width: 75%;
    left: 36%;
    top: 30%;
    background: #496573;
  }

  .season-shape--two {
    background: #33463f;
    clip-path: polygon(0 45%, 20% 63%, 40% 32%, 62% 60%, 82% 28%, 100% 52%, 100% 100%, 0 100%);
  }
}

.season-art-caption {
  position: absolute;
  z-index: 4;
  left: 30px;
  bottom: 28px;
  color: rgba(247, 243, 235, 0.85);
  font-family: var(--ss-sans);
  font-size: 8px;
  line-height: 1.8;
  letter-spacing: 0.16em;

  b {
    font-weight: 400;
  }
}

.season-art-year {
  position: absolute;
  z-index: 4;
  right: 28px;
  top: 25px;
  color: rgba(32, 37, 31, 0.65);
  font-family: var(--ss-display);
  font-size: 17px;
  line-height: 0.9;
  text-align: right;
}

.season-empty {
  display: grid;
  place-items: center;
  min-height: 320px;
  border: 1px dashed var(--ss-line);
  color: var(--ss-muted);
  font-size: 13px;
}

@media (max-width: 760px) {
  .season-tab {
    justify-content: center;
    padding: 14px 5px;

    span,
    small {
      display: none;
    }

    strong {
      font-size: 24px;
    }
  }

  .season-spread {
    grid-template-columns: 1fr;
  }

  .season-spread__copy {
    padding: 34px 25px;
    order: 2;

    h3 {
      margin-top: 28px;
      font-size: 28px;
    }

    > p {
      font-size: 13px;
    }
  }

  .season-stat {
    padding-top: 32px;

    strong {
      font-size: 54px;
    }
  }

  .season-spread__art {
    min-height: 340px;
    order: 1;
  }

  .season-big-quarter {
    font-size: 160px;
  }

  .season-art-caption {
    left: 22px;
    bottom: 20px;
    font-size: 7px;
  }

  .season-art-year {
    right: 22px;
    top: 20px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .season-spread.is-changing .season-spread__copy,
  .season-spread.is-changing .season-spread__art::after {
    animation: none;
  }

  .season-shape,
  .season-spread__art {
    transition: none;
  }
}
</style>
