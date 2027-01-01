import { defineStore } from 'pinia'
import { reactive } from 'vue'

/**
 * 视频互动状态（纯前端本地状态）
 *
 * 目前点赞/收藏/关注的写接口暂未接入，这里只在前端维护每条视频的互动状态和计数，
 * 供视频右侧操作栏点击、快捷键（Z 点赞 / C 收藏 / G 关注）共用。
 * 后续接入接口时，只需把 toggle* 里的本地更新替换为接口返回值。
 */
export const useVideoInteractionStore = defineStore('videoInteraction', () => {
  // aweme_id -> 是否已点赞
  const likedMap = reactive<Record<string, boolean>>({})
  // aweme_id -> 点赞数
  const diggCountMap = reactive<Record<string, number>>({})
  // aweme_id -> 是否已收藏
  const collectMap = reactive<Record<string, boolean>>({})
  // aweme_id -> 收藏数
  const collectCountMap = reactive<Record<string, number>>({})
  // 作者 sec_uid -> 是否已关注
  const followMap = reactive<Record<string, boolean>>({})

  /** 是否已点赞：优先取本地切换后的状态，否则取接口返回的 user_digged */
  const isLiked = (awemeId?: string, userDigged = 0) => {
    if (!awemeId) return Boolean(userDigged)
    return awemeId in likedMap ? likedMap[awemeId] : Boolean(userDigged)
  }

  /** 点赞数：优先取本地切换后的数量，否则取接口返回的 digg_count */
  const getDiggCount = (awemeId?: string, diggCount = 0) => {
    if (!awemeId) return diggCount
    return awemeId in diggCountMap ? diggCountMap[awemeId] : diggCount
  }

  /** 是否已收藏：优先取本地切换后的状态，否则取接口返回的 collect_stat */
  const isCollected = (awemeId?: string, collectStat = 0) => {
    if (!awemeId) return Boolean(collectStat)
    return awemeId in collectMap ? collectMap[awemeId] : Boolean(collectStat)
  }

  /** 收藏数：优先取本地切换后的数量，否则取接口返回的 collect_count */
  const getCollectCount = (awemeId?: string, collectCount = 0) => {
    if (!awemeId) return collectCount
    return awemeId in collectCountMap
      ? collectCountMap[awemeId]
      : collectCount
  }

  /** 是否已关注（follow_status：0 未关注，其余为已关注/互关） */
  const isFollowed = (secUid?: string, followStatus = 0) => {
    if (!secUid) return Boolean(followStatus)
    return secUid in followMap ? followMap[secUid] : Boolean(followStatus)
  }

  /** 切换点赞状态，返回切换后的点赞状态 */
  const toggleLike = (awemeId: string, userDigged = 0, diggCount = 0) => {
    if (!awemeId) return false
    const liked = !isLiked(awemeId, userDigged)
    const count = getDiggCount(awemeId, diggCount)
    likedMap[awemeId] = liked
    diggCountMap[awemeId] = Math.max(0, count + (liked ? 1 : -1))
    return liked
  }

  /** 切换收藏状态，返回切换后的收藏状态 */
  const toggleCollect = (
    awemeId: string,
    collectStat = 0,
    collectCount = 0
  ) => {
    if (!awemeId) return false
    const collected = !isCollected(awemeId, collectStat)
    const count = getCollectCount(awemeId, collectCount)
    collectMap[awemeId] = collected
    collectCountMap[awemeId] = Math.max(0, count + (collected ? 1 : -1))
    return collected
  }

  /** 切换关注状态，返回切换后的关注状态 */
  const toggleFollow = (secUid: string, followStatus = 0) => {
    if (!secUid) return false
    const followed = !isFollowed(secUid, followStatus)
    followMap[secUid] = followed
    return followed
  }

  return {
    likedMap,
    diggCountMap,
    collectMap,
    collectCountMap,
    followMap,
    isLiked,
    getDiggCount,
    isCollected,
    getCollectCount,
    isFollowed,
    toggleLike,
    toggleCollect,
    toggleFollow
  }
})