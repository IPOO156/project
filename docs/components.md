# 通用组件清单

> 按《前端开发规范与最佳实践（优化版）》2.4 / claude.md 2.6 要求维护。
> 预计被 ≥2 个页面/模块使用的组件，开发前必须在团队群同步，并登记到本文档。

## 登记格式

| 组件名 | 路径                          | 用途         | Props/Emits/Slots | 使用示例 | 负责人 |
| ------ | ----------------------------- | ------------ | ----------------- | -------- | ------ |
| 示例   | `src/shared/ui/AppButton.vue` | 统一按钮封装 | ...               | ...      | ...    |

## 当前通用组件

| 组件名                | 路径                                          | 用途                                                                                   | Props/Emits/Slots                                                                                                                                                                      | 使用示例                                                                                                                                                   | 负责人   |
| --------------------- | --------------------------------------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| StatusTag             | `src/shared/ui/StatusTag.vue`                 | 统一显示申请状态标签                                                                   | `status: string`, `size?: TagProps['size']`                                                                                                                                            | `<StatusTag :status="row.status" />`                                                                                                                       | 前端团队 |
| ApplicationFormRecord | `src/shared/ui/ApplicationFormRecord.vue`     | 报名表单 + 记录列表模板                                                                | `alertTitle`, `alertDescription`, `isEditing`, `submitting`, `records`, `showAlert?` / `submit`, `cancel`, `view`, `edit`, `remove` / `#form`, `#columns`                              | `<ApplicationFormRecord ...><template #form>...</template>                                                                                                 | 前端团队 |
| RecordActionButtons   | `src/shared/ui/RecordActionButtons.vue`       | 记录操作按钮（查看/编辑/删除）                                                         | `row: T` / `view`, `edit`, `remove`                                                                                                                                                    | `<RecordActionButtons :row="row" @edit="edit" />`                                                                                                          | 前端团队 |
| RecordDetailDialog    | `src/shared/ui/RecordDetailDialog.vue`        | 申报/奖项记录「查看」详情弹窗（仅展示关键字段 + 中文标签）                             | `visible: boolean`, `record?: Record<string, any> \| null` / `update:visible`, `close`                                                                                                 | `<RecordDetailDialog :visible="page.detailVisible" :record="page.detailRecord" @close="page.closeDetail" />`                                               | 前端团队 |
| DictColumn            | `src/shared/ui/DictColumn.vue`                | 表格字典值转标签显示                                                                   | `value: string`, `options: Option[]`                                                                                                                                                   | `<DictColumn :value="row.type" :options="TYPES" />`                                                                                                        | 前端团队 |
| ProofUpload           | `src/shared/ui/ProofUpload.vue`               | 佐证材料上传区域                                                                       | `modelValue?`, `accept?`, `tip?` / `update:modelValue`                                                                                                                                 | `<ProofUpload v-model:file-list="form.files" />`                                                                                                           | 前端团队 |
| PageContainer         | `src/shared/ui/PageContainer.vue`             | 页面级内容容器（loading / empty / error）                                              | `loading?: boolean`, `empty?: boolean`, `error?: boolean`, `emptyText?: string`, `noPadding?: boolean` / `retry`                                                                       | `<PageContainer :loading="loading" :empty="list.length === 0" @retry="fetch">...</PageContainer>`                                                          | 前端团队 |
| PageHeader            | `src/shared/ui/PageHeader.vue`                | 页面级统一标题组件                                                                     | `title: string`, `subtitle?: string`, `size?: 'sm' \| 'md' \| 'lg'` / `#actions`                                                                                                       | `<PageHeader title="奖项总览" subtitle="奖项报名数据的可视化概览" />`                                                                                      | 前端团队 |
| SubmissionProgressBar | `src/components/ui/SubmissionProgressBar.vue` | 申报 / 奖项中心「审核进度」分段条（已通过 / 待审核 / 被退回 / 草稿及其他）             | `total: number`, `pending: number`, `approved: number`, `rejected: number`, `note?: string`                                                                                            | `<SubmissionProgressBar :total="12" :pending="4" :approved="7" :rejected="1" note="本学期新增 5 项" />`                                                    | 前端团队 |
| SubmissionCategoryBar | `src/components/ui/SubmissionCategoryBar.vue` | 申报 / 奖项中心「分类切换条」（图标 + 名称 + 退回/待审/条数/未填报状态；可选分组展示） | `title: string`, `meta?: string`, `items: { key; label; icon; state: { text; tone }; group? }[]`, `activeKey: string`, `columns?: number`, `groups?: { key; label }[]` / `select(key)` | `<SubmissionCategoryBar title="申报分类" meta="1/10 已填报" :items="navItems" :groups="CATEGORY_GROUPS" :active-key="activeKey" @select="switchModule" />` | 前端团队 |

## 业务组件

| 组件名             | 路径                                                           | 用途                                                | Props/Emits/Slots                                                                                            | 使用示例                                                       | 负责人   |
| ------------------ | -------------------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- | -------- |
| QuickEntrySettings | `src/features/dashboard/components/QuickEntrySettings.vue`     | 快捷入口自定义排序与显示隐藏弹窗                    | `visible: boolean` / `update:visible`                                                                        | `<QuickEntrySettings v-model:visible="showSettings" />`        | 前端团队 |
| AvatarUploader     | `src/features/profile/components/AvatarUploader.vue`           | 头像上传、预览与简易裁剪                            | `modelValue?: string`, `size?: number` / `update:modelValue`, `upload`                                       | `<AvatarUploader v-model="avatar" @upload="onUpload" />`       | 前端团队 |
| SeasonSwitcher     | `src/views/school/annual-report/components/SeasonSwitcher.vue` | 年鉴「四季篇章」季度切换（纸页翻入 + 高光扫过过渡） | `items: SeasonMilestone[]`, `modelValue?: number`, `year?: string`, `caption?: string` / `update:modelValue` | `<SeasonSwitcher v-model="activeIndex" :items="milestones" />` | 前端团队 |

## 全局组件说明

本项目使用 `unplugin-vue-components` + `ElementPlusResolver` 自动按需引入 Element Plus 组件，无需在 `main.ts` 中手动注册 Element Plus 组件。
自定义全局组件注册需同时满足：

1. 在 ≥5 个不同页面/模块中使用
2. 与具体业务逻辑解耦
3. 仅通过 Props / Slots 与父组件交互
