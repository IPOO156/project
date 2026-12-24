import { asRecord } from './unknown'

/**
 * 判断请求是否因「接口路径尚未实现」失败。
 * 现网该类响应为 HTTP 404 + 业务码 30001；普通业务资源不存在可能使用其他业务码，
 * 因此必须同时校验 HTTP 状态与业务码，不能把所有 404 都当成功能未开放。
 */
export function isApiEndpointMissing(error: unknown): boolean {
  const candidate = asRecord(error)
  const response = asRecord(candidate.response)
  const data = asRecord(response.data)
  return response.status === 404 && data.code === 30001
}
