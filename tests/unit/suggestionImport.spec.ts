import { beforeEach, describe, expect, it, vi } from 'vitest'
import { importSuggestionLibrary } from '@/shared/api/teacher-platform-config'

const post = vi.hoisted(() => vi.fn())
vi.mock('@/shared/api/request', () => ({ default: { post } }))

describe('输入联想词库导入', () => {
  beforeEach(() => post.mockReset())

  it('统一走 /admin/suggestions/import，并携带显式证书类型', async () => {
    post.mockResolvedValue({ type: 'certificate' })
    const file = new File(['name'], 'cert.csv', { type: 'text/csv' })
    await importSuggestionLibrary(file, 'certificate')

    expect(post).toHaveBeenCalledTimes(1)
    const [url, body] = post.mock.calls[0]
    expect(url).toBe('/admin/suggestions/import')
    expect(body).toBeInstanceOf(FormData)
    expect(body.get('file')).toBe(file)
    expect(body.get('type')).toBe('certificate')
  })

  it('自动识别时不发送空 type', async () => {
    post.mockResolvedValue({ type: 'competition' })
    await importSuggestionLibrary(new File(['name'], 'competition.xlsx'))
    const body = post.mock.calls[0][1] as FormData
    expect(body.has('type')).toBe(false)
  })
})
