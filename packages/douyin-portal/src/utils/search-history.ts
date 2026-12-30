import AES from 'crypto-js/aes'
import Utf8 from 'crypto-js/enc-utf8'

/**
 * 抖音网页端搜索历史本地存储。
 *
 * 网页端搜索历史并不请求服务端接口，而是使用 AES（crypto-js 默认口令加密模式）
 * 加密后写入 localStorage：
 * - 旧版本：SEARCH_HISTORY_${uid || 'guest'} 存字符串数组
 * - 当前版本：SEARCH_AI_HISTORY_${uid || 'guest'} 存 { text, uri, forceUseAi } 数组
 */
export interface SearchHistoryItem {
  text: string
  uri: string
  forceUseAi: number
}

export const SEARCH_HISTORY_PREFIX = 'SEARCH_HISTORY_'
export const SEARCH_AI_HISTORY_PREFIX = 'SEARCH_AI_HISTORY_'
export const SEARCH_HISTORY_GUEST = 'guest'
export const SEARCH_HISTORY_MAX = 40
export const SEARCH_HISTORY_UPDATED_EVENT = 'douyin:search-history-updated'

// 与抖音网页端一致的加密口令（用于兼容读取/写入相同 localStorage 数据）
const HISTORY_SECRET =
  ')a%06.4Sq~Xv]tDo8yFW-_gmbyaT.F,!KQhdKK}7:eW_cZk#;6lM[Q&BJ?%OVs$'

const encrypt = (value: unknown): string =>
  AES.encrypt(JSON.stringify(value), HISTORY_SECRET).toString()

const safeDecrypt = (cipher: string): unknown => {
  if (!cipher) return null
  try {
    const text = AES.decrypt(cipher, HISTORY_SECRET).toString(Utf8)
    return text ? JSON.parse(text) : null
  } catch {
    return null
  }
}

const normalizeItem = (item: unknown): SearchHistoryItem | null => {
  if (typeof item === 'string') {
    const text = item.trim()
    return text ? { text, uri: '', forceUseAi: 0 } : null
  }
  if (item && typeof item === 'object') {
    const raw = item as Partial<SearchHistoryItem>
    const text = typeof raw.text === 'string' ? raw.text.trim() : ''
    if (!text) return null
    return {
      text,
      uri: typeof raw.uri === 'string' ? raw.uri : '',
      forceUseAi: Number(raw.forceUseAi) || 0
    }
  }
  return null
}

export const getSearchHistoryScope = (uid?: string | number): string => {
  const value = uid === undefined || uid === null ? '' : String(uid)
  return value || SEARCH_HISTORY_GUEST
}

export const getSearchHistory = (scope = SEARCH_HISTORY_GUEST): SearchHistoryItem[] => {
  try {
    const aiKey = `${SEARCH_AI_HISTORY_PREFIX}${scope}`
    const legacyKey = `${SEARCH_HISTORY_PREFIX}${scope}`
    const aiRaw = safeDecrypt(localStorage.getItem(aiKey) || '')
    if (Array.isArray(aiRaw) && aiRaw.length > 0) {
      return aiRaw
        .map(normalizeItem)
        .filter((item): item is SearchHistoryItem => !!item)
    }

    // 兼容迁移旧版字符串数组格式
    const legacyRaw = safeDecrypt(localStorage.getItem(legacyKey) || '')
    if (Array.isArray(legacyRaw) && legacyRaw.length > 0) {
      const migrated = legacyRaw
        .map(normalizeItem)
        .filter((item): item is SearchHistoryItem => !!item)
      if (migrated.length > 0) {
        localStorage.setItem(aiKey, encrypt(migrated.slice(0, SEARCH_HISTORY_MAX)))
        localStorage.setItem(legacyKey, encrypt([]))
        return migrated
      }
    }
  } catch {
    // localStorage 不可用或数据损坏时按无历史记录处理
  }
  return []
}

const saveSearchHistory = (
  scope: string,
  items: SearchHistoryItem[]
): SearchHistoryItem[] => {
  const next = items.slice(0, SEARCH_HISTORY_MAX)
  try {
    localStorage.setItem(
      `${SEARCH_AI_HISTORY_PREFIX}${scope}`,
      encrypt(next)
    )
    // 标记更新，供其他同源页面同步
    localStorage.setItem(`${SEARCH_HISTORY_PREFIX}${scope}_updateTime`, `${Date.now()}`)
  } catch {
    // 忽略本地存储不可用或超限
  }
  return next
}

const notifyUpdated = (scope: string) => {
  window.dispatchEvent(
    new CustomEvent(SEARCH_HISTORY_UPDATED_EVENT, { detail: { scope } })
  )
}

export const addSearchHistory = (
  scope: string,
  keyword: string
): SearchHistoryItem[] => {
  const text = keyword.trim()
  if (!text) return getSearchHistory(scope)
  const current = getSearchHistory(scope)
  const next = [
    { text, uri: '', forceUseAi: 0 },
    ...current.filter((item) => item.text !== text)
  ]
  const saved = saveSearchHistory(scope, next)
  notifyUpdated(scope)
  return saved
}

export const removeSearchHistory = (
  scope: string,
  keyword: string
): SearchHistoryItem[] => {
  const text = keyword.trim()
  const current = getSearchHistory(scope)
  const saved = saveSearchHistory(
    scope,
    current.filter((item) => item.text !== text)
  )
  notifyUpdated(scope)
  return saved
}

export const clearSearchHistory = (scope: string): void => {
  saveSearchHistory(scope, [])
  notifyUpdated(scope)
}
