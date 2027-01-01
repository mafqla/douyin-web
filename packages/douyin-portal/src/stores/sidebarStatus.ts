import { defineStore } from 'pinia'
import apis from '@/api/apis'

/**
 * 侧边栏菜单右侧动态状态
 *
 * 数据来源与抖音网页端保持一致：
 * - 关注：social/count?source=6 的 group 38 表示有正在直播的关注用户，
 *   头像取关注直播列表（webcast/web/feed/follow）首个直播间的房主头像；
 *   group 40/41 表示关注有更新，group 41 的 count 为数量徽标
 * - 朋友：social/count?source=6 的 group 53 count
 * - 我的：收藏合集是否有新更新（mix/listcollection），180 秒内复用本地比较结果，
 *   点击“我的”后把当前已更新集数记为已读
 */
const MY_UPDATE_CACHE_KEY = 'SelfTabRedDotControl'
const MY_UPDATE_THROTTLE_MS = 180000

interface MyUpdateCacheItem {
  id: string
  /** 合集当前已更新到的集数 */
  u: number
  /** 用户上次点击“我的”时看到的集数 */
  c: number
}

let refreshToken = 0
let sessionEpoch = 0
let myUpdateThrottleUntil = 0
let myUpdateRequest: Promise<boolean | null> | null = null

const readMyUpdateCache = (): MyUpdateCacheItem[] => {
  try {
    const raw = localStorage.getItem(MY_UPDATE_CACHE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item) => item && item.id !== undefined)
      .map((item) => ({
        id: String(item.id),
        u: Number(item.u) || 0,
        c: Number(item.c) || 0
      }))
  } catch {
    return []
  }
}

const writeMyUpdateCache = (list: MyUpdateCacheItem[]) => {
  try {
    localStorage.setItem(MY_UPDATE_CACHE_KEY, JSON.stringify(list))
  } catch {
    // 本地存储不可用时不影响侧边栏显示
  }
}

const hasUnreadCollectionUpdate = () =>
  readMyUpdateCache().some((item) => item.u > item.c)

/** 拉取收藏合集并按网页端规则比较是否有更新，返回 null 表示本次请求失败 */
const fetchMyCollectionUpdate = async (): Promise<boolean | null> => {
  const epoch = sessionEpoch
  try {
    const res = await apis.getUserCollectMix(20, '0')
    if (epoch !== sessionEpoch) return null
    if (res?.status_code !== 0) return null

    const infos = Array.isArray(res.mix_infos) ? res.mix_infos : []
    const prevCache = readMyUpdateCache()
    const nextCache = infos
      .filter((item: any) => {
        const status =
          typeof item?.status === 'object' ? item.status?.status : item?.status
        return status !== 4
      })
      .filter((item: any) => Number(item?.statis?.has_updated_episode) > 0)
      .map((item: any) => {
        const id = String(item?.mix_id)
        const u = Number(item?.statis?.updated_to_episode) || 0
        const prev = prevCache.find((cache) => cache.id === id)
        return { id, u, c: prev?.c || 0 }
      })

    writeMyUpdateCache(nextCache)
    myUpdateThrottleUntil = Date.now() + MY_UPDATE_THROTTLE_MS
    return nextCache.some((item) => item.u > item.c)
  } catch (error) {
    console.error('获取收藏合集更新状态失败:', error)
    return null
  }
}

export const sidebarStatusStore = defineStore('sidebar-status', {
  state: () => ({
    /** 正在直播的关注用户头像，空字符串表示不显示 */
    liveAvatarUrl: '',
    /** 关注菜单项是否有更新（group 40/41） */
    hasFollowUpdate: false,
    /** 关注菜单项的更新数量（group 41 count，0 时显示红点） */
    followUpdateCount: 0,
    /** 朋友菜单项的更新数量（group 53 count，0 时不显示） */
    friendUpdateCount: 0,
    /** 我的菜单项的更新通知红点 */
    hasMyUpdate: false,
    loading: false
  }),

  actions: {
    /** 刷新侧边栏三个动态状态（登录后、切换侧边栏路由时调用） */
    async refresh() {
      const token = ++refreshToken
      this.loading = true
      await Promise.allSettled([
        this.refreshSocialStatus(token),
        this.refreshMyUpdate(token)
      ])
      if (token === refreshToken) this.loading = false
    },

    async refreshSocialStatus(token: number) {
      try {
        const res = await apis.getSocialCount({ source: 6 })
        if (token !== refreshToken) return
        if (res?.status_code !== 0) return

        const counts = new Map<number, number>()
        const noticeCount = Array.isArray(res.notice_count)
          ? res.notice_count
          : []
        noticeCount.forEach((item: any) => {
          const group = Number(item?.group)
          if (!Number.isNaN(group)) {
            counts.set(group, Number(item?.count) || 0)
          }
        })

        this.friendUpdateCount = Math.max(0, counts.get(53) || 0)
        this.followUpdateCount = Math.max(0, counts.get(41) || 0)
        this.hasFollowUpdate =
          (counts.get(40) || 0) > 0 || (counts.get(41) || 0) > 0

        const hasLive = (counts.get(38) || 0) > 0
        if (!hasLive) {
          this.liveAvatarUrl = ''
          return
        }

        try {
          const liveRes = await apis.getFollowLiveFeed('aweme_pc_follow_top')
          if (token !== refreshToken) return
          const liveList = Array.isArray(liveRes?.data?.data)
            ? liveRes.data.data
            : []
          const firstLive = liveList.find(
            (item: any) => item?.status !== 4
          )
          this.liveAvatarUrl =
            firstLive?.room?.owner?.avatar_thumb?.url_list?.[0] || ''
        } catch (error) {
          if (token === refreshToken) this.liveAvatarUrl = ''
          console.error('获取关注直播头像失败:', error)
        }
      } catch (error) {
        console.error('获取侧边栏社交状态失败:', error)
      }
    },

    async refreshMyUpdate(token: number) {
      // 180 秒节流内直接按本地缓存比较，不重复请求合集列表
      if (myUpdateThrottleUntil && Date.now() < myUpdateThrottleUntil) {
        if (token === refreshToken) {
          this.hasMyUpdate = hasUnreadCollectionUpdate()
        }
        return
      }

      if (!myUpdateRequest) {
        const request = fetchMyCollectionUpdate().finally(() => {
          if (myUpdateRequest === request) myUpdateRequest = null
        })
        myUpdateRequest = request
      }

      const hasUpdate = await myUpdateRequest
      if (token === refreshToken && hasUpdate !== null) {
        this.hasMyUpdate = hasUpdate
      }
    },

    /** 点击“我的”后把当前已更新集数记为已读，红点立即消失 */
    clearMyUpdate() {
      const cache = readMyUpdateCache()
      if (cache.length > 0) {
        writeMyUpdateCache(cache.map((item) => ({ ...item, c: item.u })))
      }
      this.hasMyUpdate = false
    },

    /** 退出登录时清空侧边栏动态状态 */
    reset() {
      refreshToken++
      sessionEpoch++
      myUpdateThrottleUntil = 0
      myUpdateRequest = null
      this.liveAvatarUrl = ''
      this.hasFollowUpdate = false
      this.followUpdateCount = 0
      this.friendUpdateCount = 0
      this.hasMyUpdate = false
      this.loading = false
      try {
        localStorage.removeItem(MY_UPDATE_CACHE_KEY)
      } catch {
        // ignore
      }
    }
  }
})
