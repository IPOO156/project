// @vitest-environment jsdom
import type { CurrentUser } from '@/shared/types/teacher'
import ElementPlus from 'element-plus'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, nextTick } from 'vue'

import { useTeacherMe } from '@/shared/composables/useTeacherMe'
import { TEACHER_ME_KEY } from '@/shared/constants/storageKeys'
import { writeAccountCache } from '@/shared/utils/accountCache'
import LogView from '@/views/teacher/ops/LogView.vue'

const mocks = vi.hoisted(() => ({
  getSystemLogs: vi.fn(),
  getLoginLogs: vi.fn(),
  getExportLogs: vi.fn(),
  listTeacherLogs: vi.fn(),
}))

vi.mock('@/shared/api/teacher-api', () => ({
  getSystemLogs: mocks.getSystemLogs,
  getLoginLogs: mocks.getLoginLogs,
  getExportLogs: mocks.getExportLogs,
  listTeacherLogs: mocks.listTeacherLogs,
}))

vi.mock('@/components/ui/EmptyState.vue', async () => {
  const { defineComponent, h } = await import('vue')
  return {
    default: defineComponent({
      props: { text: { type: String, default: '' } },
      setup: (props) => () => h('p', props.text),
    }),
  }
})

let app: ReturnType<typeof createApp> | null = null
let host: HTMLDivElement | null = null

function seedTeacher(permissions: string[]) {
  const user: CurrentUser = {
    userId: 1,
    userNo: 'T0001',
    name: '测试教师',
    email: null,
    phone: null,
    gender: 0,
    genderLabel: '',
    schoolId: 1,
    schoolName: null,
    roles: ['teacher'],
    roleNames: ['教师'],
    permissions,
    scopes: [],
    avatar: null,
  }
  writeAccountCache(TEACHER_ME_KEY, JSON.stringify(user))
  useTeacherMe().me.value = user
}

beforeEach(() => {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  })
  localStorage.clear()
  sessionStorage.clear()
  useTeacherMe().clear()
  mocks.getSystemLogs.mockReset().mockResolvedValue({ list: [], total: 0 })
  mocks.getLoginLogs.mockReset().mockResolvedValue({ list: [], total: 0 })
  mocks.getExportLogs.mockReset().mockResolvedValue({ list: [], total: 0 })
  mocks.listTeacherLogs.mockReset().mockResolvedValue({ list: [], total: 0 })
})

afterEach(() => {
  app?.unmount()
  host?.remove()
  app = null
  host = null
})

describe('logView 无日志权限', () => {
  it('显示明确无权限空态，且不请求管理端或教师端日志', async () => {
    seedTeacher([])
    host = document.createElement('div')
    document.body.appendChild(host)
    app = createApp(LogView, {})
    app.use(ElementPlus)
    app.mount(host)
    await nextTick()
    await nextTick()

    expect(host.textContent).toContain('仅管理员可查看操作日志')
    expect(host.textContent).not.toContain('授权范围内操作记录')
    expect(mocks.getSystemLogs).not.toHaveBeenCalled()
    expect(mocks.getLoginLogs).not.toHaveBeenCalled()
    expect(mocks.getExportLogs).not.toHaveBeenCalled()
    expect(mocks.listTeacherLogs).not.toHaveBeenCalled()
  })

  it('持有 log:view 时正常加载管理端日志，不请求 /teacher/logs', async () => {
    seedTeacher(['log:view'])
    host = document.createElement('div')
    document.body.appendChild(host)
    app = createApp(LogView, {})
    app.use(ElementPlus)
    app.mount(host)
    await nextTick()
    await nextTick()

    expect(host.textContent).toContain('操作记录')
    expect(host.textContent).not.toContain('仅管理员可查看操作日志')
    expect(mocks.getSystemLogs).toHaveBeenCalledTimes(1)
    expect(mocks.listTeacherLogs).not.toHaveBeenCalled()
  })
})
