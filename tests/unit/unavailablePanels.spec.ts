import ElementPlus from 'element-plus'
// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, nextTick } from 'vue'

import TeacherSuggestionsPanel from '@/views/school/profile/components/TeacherSuggestionsPanel.vue'
import StudentNotificationPanel from '@/views/teacher/org/StudentNotificationPanel.vue'

const mocks = vi.hoisted(() => ({
  getSuggestions: vi.fn(),
  listClasses: vi.fn(),
  listRecords: vi.fn(),
  sendNotification: vi.fn(),
}))

vi.mock('@/shared/api/student', () => ({
  getMyImprovementSuggestions: mocks.getSuggestions,
}))

vi.mock('@/shared/api/teacher-student-profile', () => ({
  listTeacherNotificationClasses: mocks.listClasses,
  listTeacherNotificationRecords: mocks.listRecords,
  sendTeacherBatchNotification: mocks.sendNotification,
}))

const endpointMissing = { response: { status: 404, data: { code: 30001 } } }
let app: ReturnType<typeof createApp> | null = null
let host: HTMLDivElement | null = null

async function mountComponent(component: object) {
  host = document.createElement('div')
  document.body.appendChild(host)
  app = createApp(component)
  app.use(ElementPlus)
  app.mount(host)
  await nextTick()
  await nextTick()
}

beforeEach(() => {
  mocks.getSuggestions.mockReset()
  mocks.listClasses.mockReset()
  mocks.listRecords.mockReset()
  mocks.sendNotification.mockReset()
})

afterEach(() => {
  app?.unmount()
  host?.remove()
  app = null
  host = null
})

describe('未实现接口的面板状态', () => {
  it('教师建议 404 显示功能未开放，而不是暂无建议', async () => {
    mocks.getSuggestions.mockRejectedValue(endpointMissing)
    await mountComponent(TeacherSuggestionsPanel)

    expect(host?.textContent).toContain('教师建议功能暂未开放')
    expect(host?.textContent).not.toContain('暂无教师建议')
  })

  it('班级通知 404 显示功能未开放并禁用发送，而不是暂无班级或记录', async () => {
    mocks.listClasses.mockRejectedValue(endpointMissing)
    mocks.listRecords.mockRejectedValue(endpointMissing)
    await mountComponent(StudentNotificationPanel)

    expect(host?.textContent).toContain('班级通知功能暂未开放')
    expect(host?.textContent).toContain('发送记录功能暂未开放')
    expect(host?.textContent).not.toContain('当前账号没有可发送通知的班级')
    expect(host?.textContent).not.toContain('暂无发送记录')
    const send = Array.from(host?.querySelectorAll('button') ?? []).find((button) =>
      button.textContent?.includes('发送通知'),
    )
    expect(send?.disabled).toBe(true)
    expect(mocks.sendNotification).not.toHaveBeenCalled()
  })
})
