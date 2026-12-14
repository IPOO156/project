import type { AxiosRequestConfig } from 'axios'
import axios from 'axios'
import { ElMessage } from 'element-plus'
import { USER_AVATAR_LOCAL_CACHE_KEY, USER_SCOPED_PREFIXES } from '@/shared/constants/storageKeys'
import bookCursor from '@/shared/utils/bookCursor'
import { markMustChangePassword } from '@/shared/utils/forcePasswordChange'
import { clearCurrentUserScopedStorage } from '@/shared/utils/storageScope'
import {
  clearAuth,
  getAuthEpoch,
  getRefreshToken,
  getToken,
  writeTokenPreservingSource,
} from '@/shared/utils/token'

/**
 * 请求级静默开关：失败时不在拦截器弹全局错误提示，由调用方自行降级。
 * 仅抑制提示，不改变 401 刷新/登出、403 强制改密跳转等鉴权副作用。
 */
export interface RequestConfig extends AxiosRequestConfig {
  silent?: boolean
}

/** 是否为静默请求（只影响全局错误提示，不影响鉴权处理） */
function isSilentRequest(config?: RequestConfig): boolean {
  return Boolean(config?.silent)
}

/**
 * 接口基础路径。SSE 流式请求走原生 fetch（axios 不支持逐段读取），
 * 复用该常量保证与 axios 实例的 baseURL 一致。
 */
export const API_BASE_URL = '/api/v1'

const request = axios.create({
  // 后端全局 context-path 为 /api/v1（见后端 application.yml），接口文档基础 URL 亦为 /api/v1。
  // 此前为 /api 与后端前缀不一致，联调时全部 404；现统一对齐后端契约。
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// 免验证码测试账号名单。
//
// 原先此处硬编码了一份测试账号清单（学生/教师/管理员各若干），与 Login.vue 的
// SKIP_ACCOUNTS、后端 application-dev.yml 的 auth.captcha.skip-users 三处各自维护、
// 极易发散（曾出现后端已加账号、前端两处名单未加，导致点击登录无任何请求发出）。
// 现按要求移除：前端不再内置任何测试账号，开发时一律走图形验证码登录。
//
// 若日后确需免验证码调试，优先从 .env.development 注入（如 VITE_CAPTCHA_SKIP_ACCOUNTS），
// 而不是在源码里硬编码 —— 硬编码的账号标识会随开发构建产物分发。
const CAPTCHA_SKIP_ACCOUNTS = import.meta.env.DEV
  ? (import.meta.env.VITE_CAPTCHA_SKIP_ACCOUNTS || '')
      .split(',')
      .map((s: string) => s.trim())
      .filter(Boolean)
  : []

// 密钥：与后端 auth.captcha.skip-secret 保持一致，仅开发/联调环境读取。
// .env.production 不设置 VITE_CAPTCHA_SKIP_SECRET，且此处再用 DEV 门控，
// 防止误配环境变量把跳过能力带进生产构建。
const CAPTCHA_SKIP_SECRET = import.meta.env.DEV
  ? import.meta.env.VITE_CAPTCHA_SKIP_SECRET || ''
  : ''

// ── 书册指针「加载中」态：全局请求计数 + 延迟触发 ──
// 延迟 180ms 再切换光标，避免短请求（验证码、下拉选项等）造成光标闪烁；
// 并发请求用计数归零才恢复，防止先完成的请求提前撤销加载态。
let pendingRequestCount = 0
let waitCursorTimer: number | null = null
const WAIT_CURSOR_DELAY_MS = 180

function beginRequestLoading(): void {
  pendingRequestCount += 1
  if (pendingRequestCount > 1 || waitCursorTimer !== null) return
  waitCursorTimer = window.setTimeout(() => {
    waitCursorTimer = null
    if (pendingRequestCount > 0) bookCursor.startWait()
  }, WAIT_CURSOR_DELAY_MS)
}

function endRequestLoading(): void {
  pendingRequestCount = Math.max(0, pendingRequestCount - 1)
  if (pendingRequestCount > 0) return
  if (waitCursorTimer !== null) {
    window.clearTimeout(waitCursorTimer)
    waitCursorTimer = null
  }
  bookCursor.stopWait()
}

// 请求拦截器
request.interceptors.request.use(
  (config) => {
    const token = getToken()
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }

    // 测试环境：对指定账号添加跳过验证码请求头（生产构建 CAPTCHA_SKIP_SECRET 为空，自动跳过）
    const userNo = config.data?.userNo || config.params?.userNo
    if (userNo && CAPTCHA_SKIP_SECRET && CAPTCHA_SKIP_ACCOUNTS.includes(String(userNo))) {
      config.headers['X-Captcha-Skip-Token'] = CAPTCHA_SKIP_SECRET
    }

    beginRequestLoading()
    return config
  },
  (error) => Promise.reject(error),
)

// ── 强制改密跳转去重 ──
// 一个页面常并发多个请求，强制改密期间会同时收到多个 403；同一批（1 秒内）只提示/跳转一次，
// 避免连弹多条相同提示、重复 assign。用时间窗而不是一次性布尔量，防止同一 SPA 会话内
// 换账号再次触发时失效。
let lastForcePasswordChangeAt = 0
const FORCE_PASSWORD_CHANGE_NOTIFY_WINDOW_MS = 1000

// ── 401 令牌刷新：并发去重，单飞（singleton）──
/**
 * 刷新期间会话已变化（用户登出或换了账号）的哨兵值。
 * 与 null（刷新失败，需要强制登出）区分：此时旧响应直接丢弃，
 * 既不能回写 token，也不能 clearAuth/forceLogout，否则会把新会话踢掉。
 */
export const STALE_REFRESH = Symbol('__auth_session_changed__')
type RefreshResult = string | null | typeof STALE_REFRESH

let refreshPromise: Promise<RefreshResult> | null = null

/**
 * 用 refreshToken 换新访问令牌（并发去重）。
 * 导出供 SSE 流式请求复用：fetch 不经过 axios 拦截器，401 时需自行刷新后重试。
 */
export function tryRefreshToken(): Promise<RefreshResult> {
  const refreshToken = getRefreshToken()
  if (!refreshToken) return Promise.resolve(null)
  if (!refreshPromise) {
    const epoch = getAuthEpoch()
    refreshPromise = request
      .post('/auth/refresh', { refreshToken })
      .then((data) => {
        // 响应到达前已登出/换账号：丢弃本次刷新结果
        if (epoch !== getAuthEpoch()) return STALE_REFRESH
        // 响应拦截器已解包 res.data，静态类型仍为 AxiosResponse，按真实形状取值
        const tokenResult = data as unknown as {
          accessToken?: string
          refreshToken?: string | null
        }
        const accessToken = tokenResult.accessToken
        if (accessToken) {
          // 回写新令牌时沿用旧 token 所在存储，避免把「记住我」降级为会话级
          writeTokenPreservingSource(accessToken, tokenResult.refreshToken)
          return accessToken
        }
        return null
      })
      .catch(() => {
        // 失败也不能误清新会话：仅当代次未变（仍是发起刷新时的会话）才清本地令牌
        if (epoch !== getAuthEpoch()) return STALE_REFRESH
        clearAuth()
        return null
      })
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

/**
 * 强制登出时的本地清理。
 * user store 的主动登出会清理这些缓存；但令牌过期/刷新失败走这里时此前只清了 token，
 * 残留的 user_info_cache / teacher_me 会让下一个登录账号读到上一个账号的 loginType
 * 与权限码（路由守卫据此分流），必须一并清除。
 */
function clearAuthCaches() {
  try {
    // 会话失效（刷新失败）时同样清理当前用户的草稿/撤回标记，
    // 避免令牌已失效但 PII 仍留在 localStorage。必须在删除身份缓存前执行。
    clearCurrentUserScopedStorage(USER_SCOPED_PREFIXES)
    localStorage.removeItem('user_info_cache')
    localStorage.removeItem('teacher_me')
    localStorage.removeItem('user_avatar_cache')
    localStorage.removeItem(USER_AVATAR_LOCAL_CACHE_KEY)
    sessionStorage.removeItem('app:visited-tabs')
  } catch {
    /* 隐私模式下存储不可用时忽略 */
  }
}

/**
 * 会话失效：清空令牌与用户级缓存并回登录页。
 * 导出供 SSE 流式请求复用（fetch 不经过 axios 拦截器）。
 */
export function forceLogout() {
  clearAuth()
  clearAuthCaches()
  // 已在登录页/根路径时禁止整页跳转：对相同 URL 赋值 location 会触发 reload。
  // 若 401 源是"匿名访问被安全链拒绝"而非"会话过期"，跳转会形成 ~150ms 一次的无休止
  // reload 循环（登录页 /public/statistics 401 曾触发此死循环），故仅非登录页才回跳。
  const pathname = window.location.pathname
  if (pathname !== '/' && !pathname.startsWith('/login')) {
    window.location.href = '/login'
  }
}

// 业务 401：登录/修改密码等接口返回 401 表示"凭据有误"而非"令牌过期"，
// 此时只提示错误信息，禁止触发令牌刷新与强制登出（否则原密码错误会误登出用户）。
function isBusiness401(url = '') {
  return (
    url.includes('/auth/login') || url.includes('/auth/password') || url.includes('/auth/logout')
  )
}

// 响应拦截器
request.interceptors.response.use(
  (response) => {
    endRequestLoading()
    // 文件下载（responseType=blob）没有业务信封：直接返回完整响应，
    // 由调用方读取 blob 与 Content-Disposition；错误响应仍走下方 error 分支。
    if (response.config.responseType === 'blob') {
      return response
    }
    const res = response.data
    if (res.code !== 0 && res.code !== 200) {
      if (!isSilentRequest(response.config as RequestConfig)) {
        ElMessage.error(res.message || '请求失败')
      }
      // 标记「拦截器已提示」：调用方 catch 到业务错误时不再二次弹窗
      // （HTTP 错误走下方 error 分支，axios 错误自带 isAxiosError，无需该标记）
      return Promise.reject(
        Object.assign(new Error(res.message || '请求失败'), { __handled: true }),
      )
    }
    return res.data
  },
  (error) => {
    // 先于任何分支结束加载态：401 刷新/重试、业务 401 下抛等提前 return 的场景也要归零
    endRequestLoading()
    // silent 只跳过提示；401 刷新/登出、403 强制改密跳转等副作用照常执行
    const silent = isSilentRequest(error.config as RequestConfig)
    if (error.response) {
      const status = error.response.status
      const url: string | undefined = error.config?.url
      // 401：优先用 refreshToken 换新令牌并原样重试一次；刷新失败才回登录页。
      // 业务 401（登录/修改密码等凭据有误）不在此列，见 isBusiness401。
      // 匿名请求（未携带 Authorization）的 401 表示该接口本身不可匿名访问（如设计为公开、
      // 但后端白名单尚未放行的 /public/**），并非"令牌过期"：一律下抛交由调用方 catch
      // 静默处理，禁止走刷新/登出——否则登录页对这类 401 的 forceLogout 会整页 reload，
      // 形成无休止刷新死循环。
      //
      // /auth/refresh 自身返回 401 说明 refreshToken 已失效，不能再走刷新流程：
      // 否则内部的 tryRefreshToken() 会返回仍在等待本请求的 refreshPromise，
      // 形成 Promise 循环依赖，请求永不结算、页面 Loading 卡死且不会登出。
      if (status === 401 && !isBusiness401(url) && !url?.includes('/auth/refresh')) {
        const hadToken = Boolean(error.config?.headers?.Authorization)
        if (!hadToken) {
          return Promise.reject(error)
        }
        // axios 拦截器 error 为 any 形态；config 上挂载自定义 refreshCount 记录重试次数
        const retryConfig = error.config as { refreshCount?: number }
        if ((retryConfig.refreshCount || 0) < 3) {
          return tryRefreshToken().then((token) => {
            // 刷新期间已登出/换账号：旧会话的刷新结果无效，原请求直接失败，
            // 不强制登出（否则会清掉新登录的会话）
            if (token === STALE_REFRESH) {
              return Promise.reject(error)
            }
            if (!token) {
              forceLogout()
              return Promise.reject(error)
            }
            retryConfig.refreshCount = (retryConfig.refreshCount || 0) + 1
            error.config.headers = {
              ...error.config.headers,
              Authorization: `Bearer ${token}`,
            }
            return request(error.config)
          })
        }
      }
      switch (status) {
        case 401:
          // 登录请求（/auth/login）返回 401 表示账号/密码/验证码有误：
          // 只提示错误并交由登录页刷新验证码，禁止强制登出跳转导致整页刷新
          if (url?.includes('/auth/login')) {
            if (!silent) {
              ElMessage.error(error.response.data?.message || '用户名、密码或验证码错误')
            }
          } else if (url?.includes('/auth/password')) {
            // 修改密码返回 401 表示原密码有误：仅提示，不登出
            if (!silent) {
              ElMessage.error(error.response.data?.message || '原密码错误或修改失败')
            }
          } else if (url?.includes('/auth/logout')) {
            forceLogout()
          } else {
            forceLogout()
          }
          break
        case 403: {
          // 403 有两种业务含义，不能一律提示「没有权限执行此操作」：
          //   1. 真的无权访问该功能；
          //   2. 首次登录强制改密（后端口径：must_change_password=1 时仅放行
          //      /auth/password、/auth/me、/auth/logout，其余接口统一 403）。
          // 第 2 种要如实提示并立即跳到改密页，否则用户会以为账号权限有问题。
          const deniedMessage: string = error.response.data?.message ?? ''
          if (deniedMessage.includes('首次登录请先修改初始密码')) {
            markMustChangePassword()
            if (Date.now() - lastForcePasswordChangeAt > FORCE_PASSWORD_CHANGE_NOTIFY_WINDOW_MS) {
              lastForcePasswordChangeAt = Date.now()
              if (!silent) {
                ElMessage.warning(deniedMessage)
              }
              // 全量刷新回到登录页：登录页检测到强制改密标记后会直接显示改密表单，
              // 视觉与原登录卡片一致。当前页可能已并发发出多个 403 请求，整页跳转
              // 可一并终止它们；已在登录页时不再跳转，避免循环刷新。
              if (window.location.pathname !== '/login') {
                window.location.assign('/login')
              }
            }
          } else if (!silent) {
            ElMessage.error('没有权限执行此操作')
          }
          break
        }
        case 429:
          if (!silent) {
            ElMessage.error('请求过于频繁，请稍后重试')
          }
          break
        case 500:
          if (!silent) {
            ElMessage.error('服务器异常，请稍后重试')
          }
          break
        case 404: {
          // GET 多为可选数据接口，缺失时由调用方降级为空态，保持静默；
          // 写操作是用户主动提交，静默会让用户以为「点确定没反应」，必须给出反馈
          const method = String(error.config?.method ?? 'get').toLowerCase()
          if (method !== 'get' && !silent) {
            ElMessage.error('操作未生效，请稍后重试；如持续失败请联系管理员')
          }
          break
        }
        default:
          if (!silent) {
            ElMessage.error(error.response.data?.message || '网络错误')
          }
      }
    } else if (error.code === 'ECONNABORTED') {
      if (!silent) {
        ElMessage.error('请求超时，请检查网络')
      }
    } else if (!silent) {
      ElMessage.error('网络异常，请检查网络连接')
    }
    return Promise.reject(error)
  },
)

export default request
