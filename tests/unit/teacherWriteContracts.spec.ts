import { beforeEach, describe, expect, it, vi } from 'vitest'

import { archiveExportScopeError, submitArchiveExport } from '@/shared/api/teacher-archive'
import { revokeAuditTask, validateRevokeReason } from '@/shared/api/teacher-audit-task'

const mocks = vi.hoisted(() => ({ post: vi.fn() }))
vi.mock('@/shared/api/request', () => ({ default: { post: mocks.post } }))

describe('撤销原因校验', () => {
  it('空白原因不通过，超过 200 字不通过', () => {
    expect(validateRevokeReason('   ')).toBe('请填写撤销原因')
    expect(validateRevokeReason('a'.repeat(201))).toBe('撤销原因不能超过 200 字')
    expect(validateRevokeReason('审核有误')).toBe(true)
  })

  it('空原因不发送撤销请求', async () => {
    await expect(revokeAuditTask(180, { revokeReason: '  ' })).rejects.toThrow('请填写撤销原因')
    expect(mocks.post).not.toHaveBeenCalled()
  })
})

describe('档案导出范围校验', () => {
  it('学院/专业/班级必须有 scopeId，全校不要求', () => {
    expect(archiveExportScopeError(2, undefined)).toBe('请选择学院')
    expect(archiveExportScopeError(3, undefined)).toBe('请选择专业')
    expect(archiveExportScopeError(4, undefined)).toBe('请选择班级')
    expect(archiveExportScopeError(2, 0)).toBe('请选择学院')
    expect(archiveExportScopeError(1, undefined)).toBeNull()
    expect(archiveExportScopeError(2, 12)).toBeNull()
  })

  it('缺少范围 ID 时不创建导出任务', async () => {
    await expect(submitArchiveExport({ scopeType: 3, fileType: 'xlsx' })).rejects.toThrow(
      '请选择专业',
    )
    expect(mocks.post).not.toHaveBeenCalled()
  })
})

beforeEach(() => {
  mocks.post.mockReset()
  mocks.post.mockResolvedValue({ jobId: 1 })
})
