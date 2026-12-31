import { defineStore } from 'pinia'
import { ref, shallowRef, computed } from 'vue'
import apis from '@/api/apis'
import type { ICollectsItem } from '@/api/tyeps/request_response/userCollectsListRes'
import type { IAwemeInfo } from '@/api/tyeps/common/aweme'
import type { IMixDetailInfo } from '@/api/tyeps/request_response/mixDetailRes'
import type { IMixInfo } from '@/api/tyeps/common/mix'

// 侧边栏 tab 类型
export type SidebarTabType =
  | 'folder'
  | 'works'
  | 'comment'
  | 'collection'
  | 'related'
  | 'drama'
  | 'ai'

/**
 * 侧边栏状态管理
 * 用于管理 video-sidebar 的额外状态，如收藏夹播放列表
 */
export const useSidebarStore = defineStore('sidebar', () => {
  // 当前播放的收藏夹信息（用于显示收藏夹 tab）
  const currentFolder = ref<ICollectsItem | null>(null)

  // 当前播放的合集信息（用于显示合集 tab）
  const currentMix = ref<IMixDetailInfo | null>(null)

  // 当前打开的短剧信息（用于侧栏短剧/ AI tab）
  const currentSeries = ref<Record<string, any> | null>(null)
  const dramaVideoList = shallowRef<IAwemeInfo[]>([])
  const dramaCursor = ref(0)
  const dramaHasMore = ref(false)
  const isLoadingMoreDrama = ref(false)

  // 作者合集列表（按 sec_uid 隔离，避免多个 SwiperPlayer 侧栏并发请求互相覆盖）
  const userMixMap = ref<Record<string, IMixInfo[]>>({})

  // 是否正在加载合集详情
  const isLoadingMix = ref(false)
  // 正在加载的合集 id，用于防止重复点击
  const loadingMixId = ref<string | null>(null)

  // 当前活动的 tab
  const activeTab = ref<SidebarTabType>('comment')

  // 各 tab 的视频列表
  const folderVideoList = shallowRef<IAwemeInfo[]>([])
  const worksVideoList = shallowRef<IAwemeInfo[]>([])
  const relatedVideoList = shallowRef<IAwemeInfo[]>([])
  const collectionVideoList = shallowRef<IAwemeInfo[]>([])

  // 视频切换历史记录栈（用于向上切换返回）
  const videoHistoryStack = shallowRef<IAwemeInfo[]>([])

  // 未看视频 id 列表（用于显示未看角标）
  const notSeenItemIds = ref<Set<string>>(new Set())

  // 当前用户的认证类型（用于显示认证徽章）
  const currentUserVerificationType = ref<number | undefined>(undefined)
  // 当前用户的 sec_uid（用于判断是否是同一个用户）
  const currentUserSecUid = ref<string | undefined>(undefined)

  // 全屏列表弹框（ModalPlayer）是否正在显示：用于侧栏列表项点击时判断是否叠加侧栏弹框
  const isModalPlayerOpen = ref(false)

  // 叠加层（sidebar-modal-player）播放的作品 id 与其来源列表
  const overlayAwemeId = ref<string | null>(null)
  const overlayVideoList = shallowRef<IAwemeInfo[]>([])

  // 在全屏列表弹框之上叠加打开侧栏弹框
  const openOverlay = (awemeId: string, list: IAwemeInfo[]) => {
    overlayVideoList.value = Array.isArray(list) ? [...list] : []
    overlayAwemeId.value = awemeId
  }

  // 关闭叠加层（底层弹框保持原视频与索引）
  const closeOverlay = () => {
    overlayAwemeId.value = null
    overlayVideoList.value = []
  }

  // 当前活动 tab 的视频列表
  const currentVideoList = computed(() => {
    switch (activeTab.value) {
      case 'folder':
        return folderVideoList.value
      case 'works':
        return worksVideoList.value
      case 'related':
        return relatedVideoList.value
      case 'collection':
        return collectionVideoList.value
      case 'drama':
        return dramaVideoList.value
      default:
        return []
    }
  })

  // 设置当前收藏夹（同时切换到 folder tab）
  const setFolder = (folder: ICollectsItem | null) => {
    currentFolder.value = folder
    if (folder) {
      activeTab.value = 'folder'
    }
  }

  // 清除收藏夹信息
  const clearFolder = () => {
    currentFolder.value = null
  }

  // 设置当前合集（同时切换到 collection tab）
  const setMix = (mix: IMixDetailInfo | null) => {
    currentMix.value = mix
    if (mix) {
      activeTab.value = 'collection'
    }
  }

  // 清除合集信息
  const clearMix = () => {
    currentMix.value = null
    collectionVideoList.value = []
  }

  // 设置短剧侧栏数据（短剧信息与剧集列表）
  const setSeriesSidebar = (payload: {
    seriesInfo: Record<string, any> | null
    videos: IAwemeInfo[]
    cursor: number
    hasMore: boolean
  }) => {
    currentSeries.value = payload.seriesInfo
    dramaVideoList.value = Array.isArray(payload.videos)
      ? [...payload.videos]
      : []
    dramaCursor.value = Number(payload.cursor || 0)
    dramaHasMore.value = !!payload.hasMore
  }

  // 清除短剧侧栏数据
  const clearSeriesSidebar = () => {
    currentSeries.value = null
    dramaVideoList.value = []
    dramaCursor.value = 0
    dramaHasMore.value = false
    isLoadingMoreDrama.value = false
    if (activeTab.value === 'drama' || activeTab.value === 'ai') {
      activeTab.value = 'comment'
    }
  }

  // 短剧侧栏滚动加载更多剧集
  const loadMoreSeriesVideos = async (): Promise<boolean> => {
    if (!dramaHasMore.value || isLoadingMoreDrama.value) return false
    const seriesId = String(currentSeries.value?.series_id || '')
    if (!seriesId) return false
    isLoadingMoreDrama.value = true
    try {
      const res: any = await apis.getSeriesAweme(seriesId, dramaCursor.value, 20, {
        pull_type: 2,
        source: 'playlet_homepage_hot'
      })
      const data =
        res?.data && typeof res.data === 'object' && !res?.aweme_list
          ? res.data
          : res || {}
      const list: IAwemeInfo[] = Array.isArray(data?.aweme_list)
        ? data.aweme_list
        : []
      if (list.length === 0) {
        dramaHasMore.value = false
        return false
      }
      const existing = new Set(dramaVideoList.value.map((item) => item.aweme_id))
      const add = list.filter((item) => item?.aweme_id && !existing.has(item.aweme_id))
      dramaVideoList.value = [...dramaVideoList.value, ...add]
      dramaCursor.value = Number(data?.max_cursor ?? dramaCursor.value + list.length)
      dramaHasMore.value = !!data?.has_more
      return add.length > 0
    } catch (error) {
      console.warn('加载更多短剧剧集失败:', error)
      return false
    } finally {
      isLoadingMoreDrama.value = false
    }
  }

  /**
   * 加载指定合集详情与作品列表，并切换到合集 tab。
   * 作者头部合集卡片、侧栏合集 tab、视频左下角合集标签共用。
   * @param locateEpisode 当前播放视频在该合集内的集数（1 开始），传入后会加载当前集所在分页
   */
  const openMixById = async (
    mixId: string,
    force = false,
    locateEpisode?: number
  ): Promise<boolean> => {
    if (!mixId) return false
    if (isLoadingMix.value && loadingMixId.value === mixId) return false
    const locate = locateEpisode && locateEpisode > 0 ? locateEpisode : 0
    // 已经是同一个合集且列表已就绪（且包含当前集）时只切换 tab，不重复请求
    if (
      !force &&
      currentMix.value?.mix_id === mixId &&
      collectionVideoList.value.length > 0
    ) {
      const hasLocate =
        !locate ||
        collectionVideoList.value.some(
          (item) =>
            item.mix_info?.statis?.current_episode === locate
        )
      if (hasLocate) {
        activeTab.value = 'collection'
        return true
      }
    }
    isLoadingMix.value = true
    loadingMixId.value = mixId
    try {
      const count = 20
      // cursor 是集数偏移量；按 20 集一页对齐到当前集所在分页
      const cursor = locate > count ? Math.floor((locate - 1) / count) * count : 0
      const [detailRes, videosRes] = await Promise.all([
        apis.getMixDetail(mixId),
        apis.getUserMixDetail({ mix_id: mixId, cursor, count })
      ])
      const mixInfo = detailRes?.mix_info
      const awemeList = videosRes?.aweme_list || []
      if (!mixInfo || awemeList.length === 0) return false
      currentMix.value = mixInfo
      collectionVideoList.value = awemeList
      activeTab.value = 'collection'
      return true
    } catch (error) {
      console.warn('openMixById error:', error)
      return false
    } finally {
      isLoadingMix.value = false
      loadingMixId.value = null
    }
  }

  // 设置某个作者的合集列表
  const setUserMixList = (secUid: string, list: IMixInfo[]) => {
    if (!secUid) return
    userMixMap.value = {
      ...userMixMap.value,
      [secUid]: list
    }
  }

  // 清除某个作者（不传则全部）的合集列表
  const clearUserMixList = (secUid?: string) => {
    if (!secUid) {
      userMixMap.value = {}
      return
    }
    const next = { ...userMixMap.value }
    delete next[secUid]
    userMixMap.value = next
  }

  // 获取某个作者的合集列表
  const getUserMixList = (secUid?: string) => {
    if (!secUid) return []
    return userMixMap.value[secUid] || []
  }

  // 设置活动 tab
  const setActiveTab = (tab: SidebarTabType) => {
    activeTab.value = tab
  }

  // 设置各 tab 的视频列表
  const setFolderVideoList = (list: IAwemeInfo[]) => {
    folderVideoList.value = list
  }

  const setWorksVideoList = (list: IAwemeInfo[]) => {
    worksVideoList.value = list
  }

  const setRelatedVideoList = (list: IAwemeInfo[]) => {
    relatedVideoList.value = list
  }

  const setCollectionVideoList = (list: IAwemeInfo[]) => {
    collectionVideoList.value = list
  }

  // 清除所有视频列表
  const clearVideoLists = () => {
    folderVideoList.value = []
    worksVideoList.value = []
    relatedVideoList.value = []
    collectionVideoList.value = []
  }

  // 视频历史记录操作
  const pushVideoHistory = (video: IAwemeInfo) => {
    videoHistoryStack.value = [...videoHistoryStack.value, video]
  }

  const popVideoHistory = (): IAwemeInfo | undefined => {
    const newStack = [...videoHistoryStack.value]
    const video = newStack.pop()
    videoHistoryStack.value = newStack
    return video
  }

  const clearVideoHistory = () => {
    videoHistoryStack.value = []
  }

  const canGoPrevVideo = computed(() => videoHistoryStack.value.length > 0)

  // 设置未看视频 id 列表
  const setNotSeenItemIds = (ids: string[]) => {
    notSeenItemIds.value = new Set(ids)
  }

  // 清除未看视频 id 列表
  const clearNotSeenItemIds = () => {
    notSeenItemIds.value = new Set()
  }

  // 检查视频是否未看
  const isNotSeen = (awemeId: string) => {
    return notSeenItemIds.value.has(awemeId)
  }

  // 设置当前用户的认证类型
  const setCurrentUserVerificationType = (
    type: number | undefined,
    secUid?: string
  ) => {
    currentUserVerificationType.value = type
    currentUserSecUid.value = secUid
  }

  // 清除当前用户的认证类型
  const clearCurrentUserVerificationType = () => {
    currentUserVerificationType.value = undefined
    currentUserSecUid.value = undefined
  }

  return {
    currentFolder,
    currentMix,
    currentSeries,
    dramaVideoList,
    dramaCursor,
    dramaHasMore,
    isLoadingMoreDrama,
    setSeriesSidebar,
    clearSeriesSidebar,
    loadMoreSeriesVideos,
    userMixMap,
    getUserMixList,
    isLoadingMix,
    loadingMixId,
    openMixById,
    activeTab,
    folderVideoList,
    worksVideoList,
    relatedVideoList,
    collectionVideoList,
    currentVideoList,
    notSeenItemIds,
    videoHistoryStack,
    canGoPrevVideo,
    setFolder,
    clearFolder,
    setMix,
    clearMix,
    setUserMixList,
    clearUserMixList,
    setActiveTab,
    setFolderVideoList,
    setWorksVideoList,
    setRelatedVideoList,
    setCollectionVideoList,
    clearVideoLists,
    pushVideoHistory,
    popVideoHistory,
    clearVideoHistory,
    setNotSeenItemIds,
    clearNotSeenItemIds,
    isNotSeen,
    currentUserVerificationType,
    currentUserSecUid,
    setCurrentUserVerificationType,
    clearCurrentUserVerificationType,
    isModalPlayerOpen,
    overlayAwemeId,
    overlayVideoList,
    openOverlay,
    closeOverlay
  }
})
