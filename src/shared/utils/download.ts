import type { AxiosRequestConfig } from 'axios'
import { ElMessage } from 'element-plus'
import request from '@/shared/api/request'

/**
 * 从 Content-Disposition 中解析文件名，优先 RFC 5987 的 filename*=UTF-8'' 形式。
 * 返回 null 表示响应头未提供可用文件名，由调用方回退。
 */
function getResponseHeader(headers: unknown, name: string): string | null {
  if (!headers || typeof headers !== 'object') return null
  const record = headers as Record<string, unknown>
  if (typeof record.get === 'function') {
    try {
      const value = record.get(name)
      if (value != null) return String(value)
    } catch {
      // 继续按普通对象属性读取
    }
  }
  const direct = record[name] ?? record[name.toLowerCase()]
  if (typeof direct === 'string') return direct
  const target = name.toLowerCase()
  for (const [key, value] of Object.entries(record)) {
    if (key.toLowerCase() === target && typeof value === 'string') return value
  }
  return null
}

export function resolveFileName(headers: unknown): string | null {
  const disposition = getResponseHeader(headers, 'content-disposition')
  if (!disposition) return null
  const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i)
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1])
    } catch {
      return utf8Match[1]
    }
  }
  const plainMatch = disposition.match(/filename="?([^";]+)"?/i)
  return plainMatch?.[1] ?? null
}

/**
 * 用已有地址（签名 URL / data URL）触发下载。
 * 后端需在响应头给 Content-Disposition: attachment，否则跨域地址的 download 属性不生效。
 */
export function downloadFromUrl(url: string, fileName: string): void {
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.rel = 'noopener'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

/**
 * 延迟回收 blob URL。
 * `link.click()` 后同一 tick 立即 revoke，Firefox/Safari 在大文件下可能尚未开始读取 blob，
 * 导致下载失败；统一延迟一段时间再回收（页面卸载时浏览器也会自动回收）。
 */
export function revokeObjectUrlAfterDelay(url: string, delayMs = 10_000): void {
  if (typeof window === 'undefined') return
  window.setTimeout(() => URL.revokeObjectURL(url), delayMs)
}

const MAX_ERROR_BODY_BYTES = 64 * 1024

/**
 * 仅检查明确是 JSON / 文本的响应体。正常 PDF、XLSX 常为 application/octet-stream，
 * 不能为了识别错误而把整个文件读入内存；错误体也限制读取前 64KB。
 */
function shouldInspectErrorBody(blob: Blob, headers: unknown): boolean {
  const contentType = String(
    blob.type || getResponseHeader(headers, 'content-type') || '',
  ).toLowerCase()
  return contentType.includes('application/json') || contentType.startsWith('text/')
}

async function readErrorBody(blob: Blob): Promise<unknown> {
  const slice = blob.size > MAX_ERROR_BODY_BYTES ? blob.slice(0, MAX_ERROR_BODY_BYTES) : blob
  const text = await slice.text()
  try {
    return JSON.parse(text) as unknown
  } catch {
    return text
  }
}

function isBusinessError(payload: unknown): payload is { code: unknown; message?: unknown } {
  if (!payload || typeof payload !== 'object') return false
  const code = (payload as Record<string, unknown>).code
  return (
    code !== undefined &&
    code !== null &&
    code !== 0 &&
    code !== 200 &&
    code !== '0' &&
    code !== '200'
  )
}

/**
 * 以 blob 方式请求文件并触发浏览器下载。
 * 接口需要携带 Authorization，因此不能直接用 <a href> 打开后端地址；
 * responseType=blob 时请求拦截器会把完整响应交回这里（见 request.ts）。
 */
export async function downloadBlobFile(
  path: string,
  fallbackFileName: string,
  fileName?: string,
  config?: AxiosRequestConfig,
): Promise<void> {
  const response = (await request.get(path, { ...config, responseType: 'blob' })) as unknown as {
    data: Blob
    headers: unknown
  }
  const blob = response.data instanceof Blob ? response.data : new Blob([response.data])
  const headers = response.headers

  if (shouldInspectErrorBody(blob, headers)) {
    const payload = await readErrorBody(blob)
    if (isBusinessError(payload)) {
      const message =
        typeof payload.message === 'string' && payload.message ? payload.message : '下载失败'
      ElMessage.error(message)
      throw Object.assign(new Error(message), { __handled: true })
    }
  }

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName ?? resolveFileName(response.headers) ?? fallbackFileName
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  revokeObjectUrlAfterDelay(url)
}
