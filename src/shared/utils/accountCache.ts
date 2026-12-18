import {
  REMEMBER_ME_KEY,
  TEACHER_ME_KEY,
  USER_AVATAR_CACHE_KEY,
  USER_AVATAR_LOCAL_CACHE_KEY,
  USER_INFO_CACHE_KEY,
} from '@/shared/constants/storageKeys'

/** 账号级固定缓存：换账号、登出或会话失效时必须清理。 */
export const ACCOUNT_CACHE_KEYS = [
  USER_INFO_CACHE_KEY,
  TEACHER_ME_KEY,
  USER_AVATAR_CACHE_KEY,
  USER_AVATAR_LOCAL_CACHE_KEY,
] as const

export function isRememberedSession(): boolean {
  try {
    return localStorage.getItem(REMEMBER_ME_KEY) === '1'
  } catch {
    return false
  }
}

/**
 * 读取账号缓存：当前 session 优先；未记住我时，把历史 localStorage 副本迁移到 session
 * 并删除持久副本。记住我的身份仍可从 localStorage 恢复。
 */
export function readAccountCache(key: string): string | null {
  if (typeof window === 'undefined') return null
  let sessionValue: string | null = null
  try {
    sessionValue = sessionStorage.getItem(key)
  } catch {
    // sessionStorage 不可用时继续尝试旧 localStorage
  }
  if (sessionValue !== null) {
    if (!isRememberedSession()) removeLocalItemQuietly(key)
    return sessionValue
  }

  let localValue: string | null = null
  try {
    localValue = localStorage.getItem(key)
  } catch {
    return null
  }
  if (localValue !== null && !isRememberedSession()) {
    try {
      sessionStorage.setItem(key, localValue)
    } catch {
      // 迁移失败仍返回本次读到的旧值，不能阻断路由/会话恢复
    }
    removeLocalItemQuietly(key)
  }
  return localValue
}

function removeLocalItemQuietly(key: string): void {
  try {
    localStorage.removeItem(key)
  } catch {
    // 旧副本无法删除时不影响当前可用的会话值
  }
}

function removeSessionItemQuietly(key: string): void {
  try {
    sessionStorage.removeItem(key)
  } catch {
    // 存储不可用时静默降级
  }
}

/** 按当前「记住我」标记选择存储，并删除另一处的旧副本，避免换账号后读到双份数据。 */
export function writeAccountCache(
  key: string,
  value: string,
  remember = isRememberedSession(),
): void {
  if (typeof window === 'undefined') return
  if (remember) {
    try {
      localStorage.setItem(key, value)
    } catch {
      // 隐私模式或存储已满时静默失败，但仍清理另一处旧副本
    }
    removeSessionItemQuietly(key)
  } else {
    try {
      sessionStorage.setItem(key, value)
    } catch {
      // 同上：写入失败也不能留下上一账号的持久化身份
    }
    removeLocalItemQuietly(key)
  }
}

export function removeAccountCache(key: string): void {
  if (typeof window === 'undefined') return
  // 两处存储独立容错，避免 localStorage 异常导致 session 中的 PII 残留。
  removeLocalItemQuietly(key)
  removeSessionItemQuietly(key)
}

export function clearIdentityCaches(): void {
  for (const key of ACCOUNT_CACHE_KEYS) removeAccountCache(key)
}
