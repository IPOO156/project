<script setup lang="ts">
import type { NotificationCategory, NotificationStatus } from '@/shared/types/types'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  Archive,
  ArrowRight,
  Bell,
  CheckCheck,
  Filter,
  Mail,
  Search,
  Settings,
  Sparkles,
  X,
} from 'lucide-vue-next'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageContainer from '@/components/ui/PageContainer.vue'
import StudyTipInline from '@/components/ui/StudyTipInline.vue'
import { NOTIFICATION_CATEGORY } from '@/shared/constants/dict'
import { useNotificationStore } from '@/stores/stores'
import AnnualReportDialog from '@/views/school/annual-report/AnnualReportDialog.vue'
import MessageCard from './components/MessageCard.vue'
import MessageSettings from './components/MessageSettings.vue'

/**
 * 消息中心通知页面
 * 采用蓝白配色的自定义卡片风格，与系统页面布局一致。
 * 支持归档筛选、批量归档、批量已读；删除已改为归档，重要消息归档前二次确认。
 */

const router = useRouter()
const route = useRoute()
const notificationStore = useNotificationStore()

const annualYear = new Date().getFullYear()
const annualReportOpen = ref(false)
const annualStartWithFilm = ref(false)

function openAnnualEntry() {
  annualStartWithFilm.value = false
  annualReportOpen.value = true
}

const keyword = ref('')
const categoryFilter = ref<NotificationCategory | ''>('')
const statusFilter = ref<NotificationStatus | ''>('')
const archiveFilter = ref<'all' | 'active' | 'archived'>('active')

const pageNum = ref(1)
const pageSize = ref(10)

// ─── 批量操作 ───
const batchMode = ref(false)
const selectedIds = ref<string[]>([])

// ─── 批量操作按钮 Loading（各动作各一个，避免互相转圈） ───
const batchReading = ref(false)
const batchArchiving = ref(false)

function toggleSelect(id: string) {
  const idx = selectedIds.value.indexOf(id)
  if (idx > -1) {
    selectedIds.value.splice(idx, 1)
  } else {
    selectedIds.value.push(id)
  }
}

async function handleBatchRead() {
  batchReading.value = true
  try {
    await notificationStore.markMultipleAsRead(selectedIds.value)
    selectedIds.value = []
    batchMode.value = false
  } catch {
    // 错误提示由 request.ts 的响应拦截器统一给出，这里只需不让异常逃逸
  } finally {
    batchReading.value = false
  }
}

async function handleBatchArchive() {
  batchArchiving.value = true
  try {
    await notificationStore.archiveNotifications(selectedIds.value)
    selectedIds.value = []
    batchMode.value = false
  } catch {
    // 错误提示由 request.ts 的响应拦截器统一给出，这里只需不让异常逃逸
  } finally {
    batchArchiving.value = false
  }
}

function handleCancelBatchMode() {
  batchMode.value = false
  selectedIds.value = []
}

// ─── 卡片逐行刷入动画触发 ───
// 判定依据：firstLoad 标记（listStaggerArmed）。只在首次拿到一份新数据集时消费一次；
// 翻页、筛选、排序、同数据集重渲染只调用 stopListStagger（清理类名），不会重新武装。
const listKey = ref(0)
const listStaggerActive = ref(false)
const listStaggerArmed = ref(true)
// 仅用于回收动画类，不参与触发判定
let listStaggerTimer: number | null = null
const LIST_STAGGER_CLEANUP_MS = 2200

function triggerListStagger() {
  if (!listStaggerArmed.value) return
  listStaggerArmed.value = false
  listKey.value++
  listStaggerActive.value = true
  if (listStaggerTimer !== null) window.clearTimeout(listStaggerTimer)
  listStaggerTimer = window.setTimeout(() => {
    listStaggerActive.value = false
    listStaggerTimer = null
  }, LIST_STAGGER_CLEANUP_MS)
}

function stopListStagger() {
  listStaggerActive.value = false
  if (listStaggerTimer !== null) {
    window.clearTimeout(listStaggerTimer)
    listStaggerTimer = null
  }
}

watch(
  () => notificationStore.loading,
  (loading) => {
    if (!loading) triggerListStagger()
  },
)

watch([pageNum, pageSize], () => stopListStagger(), { flush: 'post' })

onBeforeUnmount(stopListStagger)

const categoryOptions = computed(() => [
  { value: '' as const, label: '全部分类' },
  ...Object.entries(NOTIFICATION_CATEGORY).map(([value, config]) => ({
    value,
    label: config.label,
  })),
])

const statusOptions = [
  { value: '' as const, label: '全部状态' },
  { value: 'unread' as const, label: '未读' },
  { value: 'read' as const, label: '已读' },
]

const archiveOptions = [
  { value: 'active' as const, label: '未归档' },
  { value: 'archived' as const, label: '已归档' },
  { value: 'all' as const, label: '全部' },
]

const stats = computed(() => [
  {
    label: '未读消息',
    value: notificationStore.unreadCount,
    icon: Mail,
  },
  {
    label: '消息总数',
    value: notificationStore.notifications.length,
    icon: Bell,
  },
  {
    label: '已归档',
    value: notificationStore.archivedCount,
    icon: Archive,
  },
])

const filteredByArchive = computed(() => {
  const all = notificationStore.filteredNotifications
  if (archiveFilter.value === 'active') return all.filter((n) => n.isArchived !== 1)
  if (archiveFilter.value === 'archived') return all.filter((n) => n.isArchived === 1)
  return all
})

const filteredUnreadCount = computed(
  () => filteredByArchive.value.filter((n) => n.isRead !== 1).length,
)

const paginatedList = computed(() => {
  const start = (pageNum.value - 1) * pageSize.value
  return filteredByArchive.value.slice(start, start + pageSize.value)
})

const total = computed(() => filteredByArchive.value.length)

function handleSearch() {
  pageNum.value = 1
  notificationStore.fetchNotifications({
    keyword: keyword.value || undefined,
    category: categoryFilter.value || undefined,
    status: statusFilter.value || undefined,
  })
}

function handleReset() {
  keyword.value = ''
  categoryFilter.value = ''
  statusFilter.value = ''
  archiveFilter.value = 'active'
  pageNum.value = 1
  notificationStore.fetchNotifications()
}

function handlePageChange(page: number) {
  pageNum.value = page
}

function handleSizeChange(size: number) {
  pageSize.value = size
  pageNum.value = 1
}

function markAsRead(id: string) {
  notificationStore.markAsRead(id)
}

function archiveItem(id: string) {
  notificationStore.archiveNotification(id)
}

function markAllAsRead() {
  // 一键已读只处理当前筛选结果中的未读消息，并二次确认
  const unreadIds = filteredByArchive.value.filter((n) => n.isRead !== 1).map((n) => n.id)
  if (unreadIds.length === 0) {
    ElMessage.info('当前筛选结果中暂无未读消息')
    return
  }
  ElMessageBox.confirm(
    `将把当前筛选结果中的 ${unreadIds.length} 条未读消息全部标为已读，是否继续？`,
    '一键已读确认',
    { confirmButtonText: '全部已读', cancelButtonText: '取消', type: 'warning' },
  )
    .then(() => notificationStore.markMultipleAsRead(unreadIds))
    .catch(() => {})
}

function navigateToActivities() {
  router.push('/messages/activities')
}

const settingsVisible = ref(false)

function openSettings() {
  settingsVisible.value = true
}

onMounted(() => {
  notificationStore.fetchNotifications()
  if (route.query.annual === '1') {
    annualStartWithFilm.value = route.query.film === '1'
    annualReportOpen.value = true
    void router.replace({ path: '/messages' })
  }
})
</script>

<template>
  <PageContainer class="message-center">
    <!-- 页面标题区 -->
    <header class="message-header">
      <div class="message-header__main">
        <div class="message-header__icon">
          <Bell :size="32" />
        </div>
        <div>
          <h1 class="message-header__title">消息中心</h1>
          <p class="message-header__subtitle">
            系统通知、审批结果和动态提醒都在这里；打开详情后会标记为已读。
          </p>
        </div>
      </div>

      <div class="message-header__stats">
        <div v-for="stat in stats" :key="stat.label" class="message-header__stat">
          <div class="message-header__stat-main">
            <component :is="stat.icon" :size="20" />
            <span class="message-header__stat-value">{{ stat.value }}</span>
          </div>
          <span class="message-header__stat-label">{{ stat.label }}</span>
        </div>
        <el-button type="primary" :disabled="filteredUnreadCount === 0" @click="markAllAsRead">
          <CheckCheck class="u-mr-4" :size="16" />一键已读
        </el-button>
        <el-button class="message-header__settings-btn" @click="openSettings">
          <Settings :size="16" />消息设置
        </el-button>
      </div>
    </header>

    <!-- 年度成长总结入口（弹窗呈现，不占侧边栏） -->
    <section class="annual-entry" aria-label="年度成长总结">
      <span class="annual-entry__grid" aria-hidden="true" />
      <span class="annual-entry__year" aria-hidden="true">{{ annualYear }}</span>
      <div class="annual-entry__main">
        <span class="annual-entry__eyebrow">
          <Sparkles :size="12" aria-hidden="true" />
          ANNUAL GROWTH REPORT · {{ annualYear }} 年度特刊
        </span>
        <h2 class="annual-entry__title">你的 {{ annualYear }} 年度成长总结已就绪</h2>
        <p class="annual-entry__desc">
          把这一年的荣誉、足迹与成长装订成册，回看那些认真走过的瞬间。
        </p>
        <div class="annual-entry__actions">
          <button type="button" class="annual-entry__cta" @click="openAnnualEntry">
            开启年度回顾
            <ArrowRight :size="15" aria-hidden="true" />
          </button>
          <span class="annual-entry__hint">弹窗沉浸式浏览 · 支持年度影片与海报</span>
        </div>
      </div>
      <div class="annual-entry__badge" aria-hidden="true">
        <span>VOL.{{ annualYear }}</span>
        <small>YEAR IN REVIEW</small>
      </div>
    </section>

    <AnnualReportDialog v-model="annualReportOpen" :start-with-film="annualStartWithFilm" />

    <!-- 工具栏 -->
    <div class="panel-toolbar">
      <div class="panel-toolbar__filters">
        <div class="mc-input-wrap">
          <Search :size="16" class="mc-input-wrap__icon" />
          <el-input
            v-model="keyword"
            placeholder="搜索通知标题或内容"
            clearable
            @keyup.enter="handleSearch"
            @clear="handleSearch"
          />
        </div>
        <el-select
          v-model="categoryFilter"
          placeholder="全部分类"
          clearable
          class="mc-select"
          @change="handleSearch"
        >
          <el-option
            v-for="opt in categoryOptions"
            :key="opt.value"
            :label="opt.label"
            :value="opt.value"
          />
        </el-select>
        <el-select
          v-model="statusFilter"
          placeholder="全部状态"
          clearable
          class="mc-select"
          @change="handleSearch"
        >
          <el-option
            v-for="opt in statusOptions"
            :key="opt.value"
            :label="opt.label"
            :value="opt.value"
          />
        </el-select>
        <el-select
          v-model="archiveFilter"
          placeholder="归档筛选"
          class="mc-select"
          @change="handleSearch"
        >
          <el-option
            v-for="opt in archiveOptions"
            :key="opt.value"
            :label="opt.label"
            :value="opt.value"
          />
        </el-select>
        <el-button type="primary" size="default" @click="handleSearch">
          <Filter class="u-mr-4" :size="16" />筛选
        </el-button>
        <el-button @click="handleReset"> <X class="u-mr-4" :size="16" />重置 </el-button>
      </div>

      <div class="panel-toolbar__actions">
        <div class="panel-toolbar__batch">
          <el-button v-if="!batchMode" size="small" @click="batchMode = true"> 批量操作 </el-button>
          <template v-else>
            <span class="panel-toolbar__batch-count">已选 {{ selectedIds.length }} 条</span>
            <el-button size="small" @click="handleCancelBatchMode">取消</el-button>
            <el-button
              size="small"
              type="primary"
              :loading="batchReading"
              :disabled="selectedIds.length === 0 || batchReading"
              @click="handleBatchRead"
            >
              批量已读
            </el-button>
            <el-button
              size="small"
              :loading="batchArchiving"
              :disabled="selectedIds.length === 0 || batchArchiving"
              @click="handleBatchArchive"
            >
              <Archive class="u-mr-4" :size="16" />批量归档
            </el-button>
          </template>
        </div>

        <el-button @click="navigateToActivities">
          <Mail class="u-mr-4" :size="16" />查看动态记录
        </el-button>
      </div>
    </div>

    <!-- 通知列表 -->
    <div
      :key="listKey"
      v-loading="notificationStore.loading"
      class="mc-card message-list"
      :class="{ 'message-list--staggered': listStaggerActive }"
    >
      <MessageCard
        v-for="item in paginatedList"
        :key="item.id"
        :item="item"
        :batch-mode="batchMode"
        :checked="selectedIds.includes(item.id)"
        @read="markAsRead"
        @archive="archiveItem"
        @toggle-select="toggleSelect"
      />

      <div v-if="paginatedList.length > 0" class="mc-pagination">
        <el-pagination
          v-model:current-page="pageNum"
          v-model:page-size="pageSize"
          :total="total"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next, jumper"
          background
          @current-change="handlePageChange"
          @size-change="handleSizeChange"
        />
      </div>

      <el-empty
        v-else-if="!notificationStore.loading"
        :description="
          notificationStore.loadError ? '消息加载失败，请检查网络后重试' : '暂无通知消息'
        "
        class="mc-empty"
      >
        <StudyTipInline compact />
      </el-empty>
    </div>

    <MessageSettings v-model:visible="settingsVisible" />
  </PageContainer>
</template>

<style scoped lang="scss">
@use 'messages-theme' as *;

.message-center {
  @include message-theme-vars;

  font-family: $mc-font-body;
  color: var(--mc-text);
  user-select: none;
}

.message-header {
  @include mc-fade-in;

  background: var(--mc-card);
  border: 1px solid var(--mc-border);
  border-radius: var(--mc-radius);
  padding: 24px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  flex-wrap: wrap;
  margin-bottom: 16px;

  &__main {
    display: flex;
    align-items: center;
    gap: 16px;
  }

  &__icon {
    width: 48px;
    height: 48px;
    border-radius: 6px;
    background: var(--el-color-primary);
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;

    // 深色下 --el-color-primary 取 #409eff，白图标仅 2.78:1；
    // 同色相压深到蓝-700，白图标约 6.7:1
    html.dark &,
    [data-theme='dark'] & {
      background: #1d4ed8;
    }
  }

  &__title {
    margin: 0;
    font-size: 20px;
    font-weight: 600;
    color: var(--el-text-color-primary);
  }

  &__subtitle {
    margin: 4px 0 0;
    font-size: 14px;
    color: var(--mc-text-secondary);
  }

  &__stats {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  &__stat {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    min-width: 80px;
    padding: 8px 16px;
    background: var(--mc-bg);
    border: 1px solid var(--mc-border);
    border-radius: 6px;
  }

  &__stat-main {
    display: flex;
    align-items: center;
    gap: 8px;
    color: #1e3a5f;

    // 深色下 #1e3a5f 落在 #0b1120 上仅 1.64:1；换到项目夜间主色的浅一档
    html.dark &,
    [data-theme='dark'] & {
      color: #93c5fd;
    }
  }

  &__stat-value {
    font-size: 20px;
    font-weight: 600;
    color: var(--el-text-color-primary);
  }

  &__stat-label {
    font-size: 12px;
    color: var(--mc-text-secondary);
  }

  &__read-all {
    align-self: stretch;
  }

  &__settings-btn {
    :deep(svg) {
      margin-right: 4px;
    }
  }
}

.panel-toolbar {
  @include mc-fade-in(0.1s);

  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 24px;

  &__filters {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }

  // 批量操作与「查看动态记录」同属页面动作，放在同一组内换行，
  // 避免在 1366/1440 宽度下变成右侧孤零零一个按钮。
  &__actions {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
    margin-left: auto;
  }

  &__batch {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  &__batch-count {
    font-size: 13px;
    color: var(--mc-text-secondary);
  }
}

.mc-input-wrap {
  @include mc-input-wrap(240px);
}

.mc-select {
  @include mc-select(150px);
}

.mc-card {
  @include mc-card;
}

.mc-pagination {
  @include mc-pagination;
}

.mc-empty {
  @include mc-empty;
}

.message-list {
  @include mc-fade-in(0.15s);

  display: flex;
  flex-direction: column;
  gap: 12px;

  &--staggered {
    // 与活动表同口径但略短：0.30s / 40ms，20 项总时长 = 19 × 40ms + 0.30s = 1.06s
    // 缓动 easeOutCubic（无回弹）
    --mc-row-duration: 0.3s;
    --mc-row-delay: 0.04s;
    --mc-row-easing: #{$ease-out-cubic};
    --mc-row-offset: 40px;

    // 首屏最多前 20 项参与逐行延迟，其余一次性出现
    @include list-item-staggered(20);
  }
}

@media (max-width: 768px) {
  .message-header {
    padding: 24px;

    &__title {
      font-size: 20px;
    }

    &__stats {
      width: 100%;
    }

    &__read-all {
      flex: 1;
      justify-content: center;
    }
  }

  .panel-toolbar {
    flex-direction: column;
    align-items: stretch;

    &__filters {
      width: 100%;
    }
  }

  .mc-input-wrap,
  .mc-select {
    width: 100%;
  }
}
.annual-entry {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 16px;
  padding: 24px 28px;
  overflow: hidden;
  border: 1px solid rgba(232, 203, 166, 0.24);
  border-radius: var(--mc-radius);
  background:
    radial-gradient(80% 120% at 92% 0%, rgba(212, 165, 116, 0.24), transparent 58%),
    linear-gradient(140deg, #122840 0%, #1b3757 58%, #24476f 100%);
  color: #f8fafc;
  animation: mc-fade-in 0.5s ease both;
}

.annual-entry__grid {
  position: absolute;
  inset: 0;
  background-image: repeating-linear-gradient(
    90deg,
    rgba(248, 250, 252, 0.045) 0 1px,
    transparent 1px 92px
  );
  mask-image: linear-gradient(180deg, rgba(0, 0, 0, 0.7), transparent 92%);
  pointer-events: none;
}

.annual-entry__year {
  position: absolute;
  top: -22px;
  right: 150px;
  color: rgba(212, 165, 116, 0.13);
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: 150px;
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.02em;
  pointer-events: none;
  user-select: none;
}

.annual-entry__main {
  position: relative;
  min-width: 0;
}

.annual-entry__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #e8cba6;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.18em;
}

.annual-entry__title {
  margin: 8px 0 0;
  color: #f8fafc;
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif;
  font-size: clamp(20px, 2.4vw, 28px);
  font-weight: 700;
  line-height: 1.35;
}

.annual-entry__desc {
  margin: 8px 0 0;
  color: rgba(248, 250, 252, 0.68);
  font-size: 13px;
  line-height: 1.7;
}

.annual-entry__actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 16px;
}

.annual-entry__cta {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 36px;
  padding: 0 18px;
  border: 1px solid #e8cba6;
  border-radius: 8px;
  background: #e8cba6;
  color: #162f4d;
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition:
    background-color 0.2s ease,
    transform 0.2s ease;

  &:hover {
    background: #f2ddc2;
  }

  &:active {
    transform: translateY(1px);
  }

  &:focus-visible {
    outline: 2px solid #e8cba6;
    outline-offset: 2px;
  }
}

.annual-entry__hint {
  color: rgba(248, 250, 252, 0.46);
  font-size: 11px;
}

.annual-entry__badge {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  flex: none;
  padding-left: 20px;
  border-left: 1px solid rgba(248, 250, 252, 0.16);
  color: rgba(248, 250, 252, 0.72);
  font-size: 11px;
  letter-spacing: 0.12em;

  small {
    color: rgba(232, 203, 166, 0.72);
    font-size: 9px;
    letter-spacing: 0.16em;
  }
}

@media (max-width: 760px) {
  .annual-entry {
    padding: 18px 16px;
  }

  .annual-entry__badge {
    display: none;
  }

  .annual-entry__year {
    right: -10px;
    font-size: 110px;
  }

  .annual-entry__desc {
    font-size: 12px;
  }
}
</style>
