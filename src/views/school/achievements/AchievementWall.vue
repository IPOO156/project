<script setup lang="ts">
import type { AchievementDetail, AchievementListItem } from '@/shared/api/achievements'
import { Plus, Search } from 'lucide-vue-next'
import { onBeforeUnmount, onMounted, ref } from 'vue'
import AchievementLightbox from './components/AchievementLightbox.vue'
import AchievementUploadDialog from './components/AchievementUploadDialog.vue'
import WallFilter from './components/WallFilter.vue'
import WallGrid from './components/WallGrid.vue'
import { useAchievementWall } from './composables/useAchievementWall'

const wall = useAchievementWall()
const uploadVisible = ref(false)
const editing = ref<AchievementDetail | null>(null)
const keywordInput = ref('')
let keywordTimer: ReturnType<typeof setTimeout> | null = null

function openDetail(item: AchievementListItem) {
  wall.openDetail(item.id)
}

function handleCreated() {
  uploadVisible.value = false
  editing.value = null
  wall.refresh()
  wall.setNotice('证书已保存到成果墙')
}

function openEdit() {
  editing.value = wall.detail.value
  uploadVisible.value = true
}

function closeUpload() {
  uploadVisible.value = false
  editing.value = null
}

function search() {
  if (keywordTimer) clearTimeout(keywordTimer)
  keywordTimer = setTimeout(() => wall.setKeyword(keywordInput.value), 300)
}

onMounted(() => wall.refresh())
onBeforeUnmount(() => {
  if (keywordTimer) clearTimeout(keywordTimer)
  wall.dispose()
})
</script>

<template>
  <div class="achievement-wall">
    <header class="wall-head">
      <div>
        <h1 class="wall-head__title">成果墙</h1>
        <p class="wall-head__desc">
          集中归档手动上传的证书；申报时可从成果墙选择附件，证书原件不会被移走。
        </p>
      </div>
      <button type="button" class="wall-upload" @click="uploadVisible = true">
        <Plus :size="15" />
        上传证书
      </button>
    </header>

    <div class="wall-tools">
      <WallFilter v-model="wall.category.value" :counts="wall.counts.value" />
      <label class="wall-search">
        <Search :size="14" aria-hidden="true" />
        <input
          v-model="keywordInput"
          autocomplete="off"
          placeholder="搜索证书名称"
          @input="search"
        />
      </label>
    </div>

    <p v-if="wall.notice.value" class="wall-notice" role="status">{{ wall.notice.value }}</p>

    <WallGrid
      :items="wall.items.value"
      :loading="wall.loading.value"
      :loading-more="wall.loadingMore.value"
      :error="wall.error.value"
      :error-mode="wall.errorMode.value"
      :is-empty="wall.isEmpty.value"
      :has-more="wall.hasMore.value"
      :pagination="wall.pagination.value"
      :per-page="8"
      @open="openDetail"
      @retry="wall.retry"
      @retry-more="wall.loadMore"
      @load-more="wall.loadMore"
    />

    <AchievementLightbox
      :item="wall.items.value.find((entry) => entry.id === wall.detailId.value) ?? null"
      :detail="wall.detail.value"
      :loading="wall.detailLoading.value"
      :error="wall.detailError.value"
      @close="wall.closeDetail"
      @retry="wall.retryDetail"
      @edit="openEdit"
    />

    <AchievementUploadDialog
      v-if="uploadVisible"
      :editing="editing"
      @close="closeUpload"
      @saved="handleCreated"
    />
  </div>
</template>

<style scoped lang="scss">
@use 'messages-theme' as *;

.achievement-wall {
  @include message-theme-vars;
  display: flex;
  flex-direction: column;
  gap: 16px;
  color: var(--mc-text);
}

.wall-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
}

.wall-head__title {
  margin: 0;
  font-size: 26px;
  font-weight: 700;
  line-height: 1.3;
  color: var(--mc-text);
}

.wall-head__desc {
  margin: 5px 0 0;
  color: var(--mc-text-secondary);
  font-size: 12px;
  line-height: 1.6;
}

.wall-upload {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 14px;
  flex-shrink: 0;
  border: 1px solid var(--mc-wood);
  border-radius: $radius-base;
  background: var(--mc-wood);
  color: var(--mc-card);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.wall-tools {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.wall-search {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 220px;
  height: 30px;
  padding: 0 10px;
  border: 1px solid var(--mc-border);
  border-radius: $radius-base;
  background: var(--mc-card);
  color: var(--mc-text-secondary);

  input {
    width: 100%;
    min-width: 0;
    border: 0;
    outline: 0;
    background: transparent;
    color: var(--mc-text);
    font: inherit;
    font-size: 12px;
  }
}

.wall-notice {
  margin: 0;
  padding: 8px 12px;
  border: 1px solid var(--mc-border);
  border-radius: $radius-sm;
  color: var(--mc-text-secondary);
  font-size: 12px;
}

@media (max-width: 640px) {
  .wall-head {
    flex-direction: column;
  }

  .wall-search {
    width: 100%;
  }
}
</style>
