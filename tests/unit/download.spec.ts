// @vitest-environment jsdom
import { ElMessage } from 'element-plus'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import request from '@/shared/api/request'
import { downloadBlobFile, downloadFromUrl, resolveFileName } from '@/shared/utils/download'

vi.mock('@/shared/api/request', () => ({
  default: { get: vi.fn() },
}))

vi.mock('element-plus', () => ({
  ElMessage: { error: vi.fn() },
}))

const get = vi.mocked(request.get)
const messageError = vi.mocked(ElMessage.error)

interface Clicked {
  href: string
  download: string
  rel: string
}

let clicked: Clicked[]

beforeEach(() => {
  clicked = []
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    clicked.push({ href: this.href, download: this.download, rel: this.rel })
  })
  Object.assign(URL, {
    createObjectURL: vi.fn(() => 'blob:mock-url'),
    revokeObjectURL: vi.fn(),
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  get.mockReset()
  messageError.mockReset()
  document.body.innerHTML = ''
})

describe('resolveFileName', () => {
  it('响应头缺失或不可用时返回 null', () => {
    expect(resolveFileName(null)).toBeNull()
    expect(resolveFileName('x')).toBeNull()
    expect(resolveFileName({})).toBeNull()
    expect(resolveFileName({ 'content-disposition': 123 })).toBeNull()
  })

  it('优先解析 RFC 5987 的 filename* 并解码', () => {
    const headers = {
      'content-disposition': "attachment; filename*=UTF-8''%E8%AF%81%E4%B9%A6.pdf",
    }
    expect(resolveFileName(headers)).toBe('证书.pdf')
  })

  it('filename* 编码损坏时返回原始值', () => {
    const headers = { 'content-disposition': "attachment; filename*=UTF-8''%ZZ" }
    expect(resolveFileName(headers)).toBe('%ZZ')
  })

  it('退化解析普通 filename，带引号与不带引号都支持', () => {
    expect(resolveFileName({ 'content-disposition': 'attachment; filename="a.pdf"' })).toBe('a.pdf')
    expect(resolveFileName({ 'content-disposition': 'attachment; filename=b.pdf' })).toBe('b.pdf')
    expect(resolveFileName({ 'content-disposition': 'inline' })).toBeNull()
  })

  it('两种形式同时存在时以 filename* 为准', () => {
    const headers = {
      'content-disposition': 'attachment; filename="fallback.pdf"; filename*=UTF-8\'\'real.pdf',
    }
    expect(resolveFileName(headers)).toBe('real.pdf')
  })
})

describe('downloadFromUrl', () => {
  it('创建临时链接并模拟点击，结束后从文档中移除', () => {
    downloadFromUrl('https://cdn.example.com/a.pdf', '证书.pdf')

    expect(clicked).toEqual([
      { href: 'https://cdn.example.com/a.pdf', download: '证书.pdf', rel: 'noopener' },
    ])
    expect(document.body.querySelector('a')).toBeNull()
  })
})

describe('downloadBlobFile', () => {
  it('以 blob 方式请求，优先使用调用方指定文件名', async () => {
    vi.useFakeTimers()
    try {
      get.mockResolvedValue({
        data: new Blob(['x']),
        headers: { 'content-disposition': 'attachment; filename="server.pdf"' },
      })

      await downloadBlobFile('/files/1', 'fallback.pdf', '指定.pdf', { timeout: 5000 })

      expect(get).toHaveBeenCalledWith('/files/1', { timeout: 5000, responseType: 'blob' })
      expect(URL.createObjectURL).toHaveBeenCalledTimes(1)
      expect(clicked[0]).toMatchObject({ href: 'blob:mock-url', download: '指定.pdf' })
      // 延迟回收：click 后立即 revoke 会让 Firefox/Safari 大文件下载失败
      expect(URL.revokeObjectURL).not.toHaveBeenCalled()
      vi.advanceTimersByTime(10_000)
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-url')
      expect(document.body.querySelector('a')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('未指定文件名时取响应头，响应头缺失再回退默认名', async () => {
    get.mockResolvedValueOnce({
      data: new Blob(['x']),
      headers: { 'content-disposition': "attachment; filename*=UTF-8''%E8%AF%81%E4%B9%A6.pdf" },
    })
    await downloadBlobFile('/files/1', 'fallback.pdf')
    expect(clicked[0].download).toBe('证书.pdf')

    get.mockResolvedValueOnce({ data: new Blob(['x']), headers: {} })
    await downloadBlobFile('/files/2', 'fallback.pdf')
    expect(clicked[1].download).toBe('fallback.pdf')
  })

  it('非 Blob 响应会包装成 Blob 再下载', async () => {
    get.mockResolvedValue({ data: 'plain-text', headers: {} })

    await downloadBlobFile('/files/3', 'a.txt')

    const blob = vi.mocked(URL.createObjectURL).mock.calls[0][0]
    expect(blob).toBeInstanceOf(Blob)
    expect(clicked[0].download).toBe('a.txt')
  })

  it('http 200 但业务 code 非 0 的 JSON 错误不保存文件，并提示后端消息', async () => {
    const errorBlob = new Blob([JSON.stringify({ code: 50001, message: '文件不存在' })], {
      type: 'application/json',
    })
    get.mockResolvedValue({ data: errorBlob, headers: {} })

    await expect(downloadBlobFile('/files/missing', 'fallback.pdf')).rejects.toMatchObject({
      message: '文件不存在',
      __handled: true,
    })

    expect(messageError).toHaveBeenCalledWith('文件不存在')
    expect(URL.createObjectURL).not.toHaveBeenCalled()
    expect(clicked).toHaveLength(0)
    expect(URL.revokeObjectURL).not.toHaveBeenCalled()
  })

  it('blob 无 type 时识别响应头中的 Content-Type（含 AxiosHeaders.get）', async () => {
    const errorBlob = new Blob([JSON.stringify({ code: 50002, message: '导出失败' })])
    const headers = {
      get: vi.fn((name: string) =>
        name.toLowerCase() === 'content-type' ? 'application/json' : null,
      ),
    }
    get.mockResolvedValue({ data: errorBlob, headers })

    await expect(downloadBlobFile('/files/header-error', 'x.xlsx')).rejects.toMatchObject({
      message: '导出失败',
      __handled: true,
    })
    expect(headers.get).toHaveBeenCalled()
    expect(URL.createObjectURL).not.toHaveBeenCalled()
  })

  it('成功业务码或普通 JSON 响应不会被误判为错误', async () => {
    const successBlob = new Blob([JSON.stringify({ code: 0, message: 'ok' })], {
      type: 'application/json',
    })
    get.mockResolvedValueOnce({ data: successBlob, headers: {} })

    await downloadBlobFile('/files/json', 'data.json')

    expect(clicked).toHaveLength(1)
    expect(messageError).not.toHaveBeenCalled()
  })

  it('pdf 等二进制 Blob 不读取文本，正常保存并延迟回收 URL', async () => {
    const text = vi.fn()
    const pdfBlob = new Blob(['%PDF-1.7'], { type: 'application/pdf' })
    Object.defineProperty(pdfBlob, 'text', { value: text })
    get.mockResolvedValue({ data: pdfBlob, headers: {} })

    await downloadBlobFile('/files/real.pdf', 'fallback.pdf')

    expect(text).not.toHaveBeenCalled()
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1)
    expect(clicked[0].download).toBe('fallback.pdf')
  })

  it('xlsx 的 octet-stream 类型也不读取内容', async () => {
    const text = vi.fn()
    const xlsxBlob = new Blob(['PK'], { type: 'application/octet-stream' })
    Object.defineProperty(xlsxBlob, 'text', { value: text })
    get.mockResolvedValue({ data: xlsxBlob, headers: {} })

    await downloadBlobFile('/files/real.xlsx', 'fallback.xlsx')

    expect(text).not.toHaveBeenCalled()
    expect(clicked[0].download).toBe('fallback.xlsx')
  })
})
