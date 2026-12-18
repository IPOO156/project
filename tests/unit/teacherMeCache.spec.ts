// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TEACHER_ME_KEY } from '@/shared/constants/storageKeys'

const getCurrentUser = vi.fn()

vi.mock('@/shared/api/teacher-api', () => ({
  getCurrentUser,
}))

const { useTeacherMe } = await import('@/shared/composables/useTeacherMe')

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  getCurrentUser.mockReset()
})

describe('teacher_me 账号缓存', () => {
  it('未记住我时只写 session，清理时删除两处旧副本', async () => {
    getCurrentUser.mockResolvedValue({ id: 'teacher-1', roles: [], permissions: [] })
    const teacher = useTeacherMe()

    await teacher.refresh()

    expect(sessionStorage.getItem(TEACHER_ME_KEY)).not.toBeNull()
    expect(localStorage.getItem(TEACHER_ME_KEY)).toBeNull()

    teacher.clear()
    expect(sessionStorage.getItem(TEACHER_ME_KEY)).toBeNull()

    localStorage.setItem(TEACHER_ME_KEY, 'legacy')
    sessionStorage.setItem(TEACHER_ME_KEY, 'current')
    teacher.clear()
    expect(localStorage.getItem(TEACHER_ME_KEY)).toBeNull()
    expect(sessionStorage.getItem(TEACHER_ME_KEY)).toBeNull()
  })

  it('记住我时写 localStorage，并能从旧 localStorage 缓存恢复', async () => {
    localStorage.setItem('remember_me', '1')
    localStorage.setItem(TEACHER_ME_KEY, JSON.stringify({ id: 'teacher-legacy' }))
    vi.resetModules()
    const { useTeacherMe: reloadTeacherMe } = await import('@/shared/composables/useTeacherMe')

    const teacher = reloadTeacherMe()
    expect(teacher.me.value).toEqual({ id: 'teacher-legacy' })

    getCurrentUser.mockResolvedValue({ id: 'teacher-2', roles: [], permissions: [] })
    await teacher.refresh()
    expect(localStorage.getItem(TEACHER_ME_KEY)).toContain('teacher-2')
    expect(sessionStorage.getItem(TEACHER_ME_KEY)).toBeNull()
  })
})
