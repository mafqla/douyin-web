<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import SwiperControl from '@/components/swiper/SwiperControl.vue'
import SwiperVideo from '@/components/swiper/SwiperVideo.vue'
import SidebarModalPlayer from '@/views/player/SidebarModalPlayer.vue'
import { videosCtrolStore } from '@/stores/videosControl'
import { useSidebarStore } from '@/stores/sidebar'
import { userStore } from '@/stores/user'
import apis from '@/api/apis'
import type { IAwemeInfo } from '@/api/types/common/aweme'
import type {
  IFriendFeedItem,
  IFriendFeedRes,
  IFriendFeedLastView
} from '@/api/types/request-params/friendFeedParams'
import type {
  IFriendRecommendUserRaw,
  IFriendRecommendUserView
} from '@/api/types/request-params/friendRecommendParams'

const route = useRoute()
const router = useRouter()
const control = videosCtrolStore()
const sidebarStore = useSidebarStore()
const user = userStore()

const loading = ref(true)
const loadingMore = ref(false)
const refreshing = ref(false)
const list = ref<IAwemeInfo[]>([])
const cursor = ref(0)
const level = ref(1)
const hasMore = ref(true)
const feedStatusCode = ref(0)
const lastView = ref<IFriendFeedLastView | null>(null)
const showLastViewMask = ref(false)
let feedStarted = false
let feedToken = 0
let pendingLoadMore = false

const getUserId = () => String(user.userInfo?.user?.uid || '')

const parseLiveRawdata = (rawdata: unknown) => {
  if (!rawdata) return null
  if (typeof rawdata === 'object') return rawdata as Record<string, any>
  if (typeof rawdata !== 'string') return null
  try {
    return JSON.parse(rawdata)
  } catch {
    return null
  }
}

// 朋友页 feed 数据映射：普通作品取 item.aweme；直播卡片(feed_type=3)挂 cell_room 并标记 aweme_type=101
const mapFriendFeedItem = (item: IFriendFeedItem): IAwemeInfo | null => {
  if (!item || typeof item !== 'object') return null
  const feedType = Number(item.feed_type)
  if (feedType === 3 && item.cell_room) {
    const base = item.aweme
      ? ({ ...item.aweme } as Record<string, any>)
      : ({} as Record<string, any>)
    const raw = parseLiveRawdata(item.cell_room.rawdata)
    if (!base.aweme_id) {
      base.aweme_id =
        item.cell_room.id_str ||
        raw?.room?.id_str ||
        raw?.owner?.room_id_str ||
        `live_${raw?.owner?.id_str || ''}`
    }
    if (!base.author && raw?.owner) {
      base.author = raw.owner
    }
    return {
      ...base,
      cell_room: item.cell_room,
      aweme_type: 101
    } as unknown as IAwemeInfo
  }
  if (!item.aweme || !item.aweme.aweme_id) return null
  return item.aweme as IAwemeInfo
}

const checkLastView = () => {
  if (showModalPlayer.value) return
  const view = lastView.value
  if (
    view &&
    control.activeVideoIndex === view.index &&
    !view.isAlreadyClosed
  ) {
    view.isAlreadyClosed = true
    showLastViewMask.value = true
  }
}

// 侧栏「TA的作品」点击后通过路由 modal_id 打开播放弹框；打开时暂停并保存朋友流进度，关闭后恢复
const showModalPlayer = ref(Boolean(route.query.modal_id))
let savedFriendState: {
  activeVideoIndex: number
  videosNum: number
  stopScroll: boolean
  translateY: number
} | null = null

const captureFriendState = () => ({
  activeVideoIndex: control.activeVideoIndex,
  videosNum: control.videosNum,
  stopScroll: control.stopScroll,
  translateY: control.translateY
})

const restoreFriendState = () => {
  if (!savedFriendState) return
  const state = savedFriendState
  savedFriendState = null
  control.activeVideoIndex = state.activeVideoIndex
  control.videosNum = state.videosNum
  control.stopScroll = state.stopScroll
  control.translateY = state.translateY
}

watch(
  () => route.query.modal_id,
  (newId, oldId) => {
    if (newId && !oldId) {
      if (!showModalPlayer.value) {
        savedFriendState = captureFriendState()
      }
      showLastViewMask.value = false
      showModalPlayer.value = true
    } else if (!newId && oldId) {
      showModalPlayer.value = false
      nextTick(() => restoreFriendState())
    }
  },
  { flush: 'sync' }
)

const handleModalClose = () => {
  // SidebarModalPlayer 关闭时会先移除路由 modal_id，由上面的 watch 统一隐藏并恢复朋友流状态
  if (!route.query.modal_id) {
    showModalPlayer.value = false
    nextTick(() => restoreFriendState())
  }
}

const fetchFriendFeed = async (mode: 'refresh' | 'loadmore') => {
  const isLoadMore = mode === 'loadmore'
  if (isLoadMore) {
    if (loadingMore.value || loading.value || refreshing.value || !hasMore.value)
      return
    loadingMore.value = true
  } else {
    if (refreshing.value) return
    refreshing.value = true
  }

  const token = isLoadMore ? feedToken : ++feedToken
  const baseCount = list.value.length
  const requestCursor = isLoadMore ? cursor.value : 0
  const requestLevel = isLoadMore ? level.value : 1

  try {
    const res: IFriendFeedRes = await apis.getFriendFeed({
      cursor: requestCursor,
      level: requestLevel,
      // 与网页端一致：刷新 pull_type=0，上滑加载更多 pull_type=2
      pull_type: isLoadMore ? 2 : 0,
      aweme_ids: '',
      room_ids: '',
      recent_gids: ''
    })
    if (token !== feedToken) return
    if (!res || typeof res !== 'object') return
    if (typeof res.status_code === 'number') {
      feedStatusCode.value = res.status_code
    }
    if (res.status_code !== 0) {
      if (!isLoadMore) loading.value = false
      return
    }
    if (typeof res.cursor === 'number' && res.cursor > 0) {
      cursor.value = res.cursor
    }
    if (typeof res.level === 'number' && res.level > 0) {
      level.value = res.level
    }
    hasMore.value = Boolean(res.has_more)

    const rawItems = Array.isArray(res.data) ? res.data : []
    const awemeList = rawItems
      .map(mapFriendFeedItem)
      .filter(Boolean) as IAwemeInfo[]
    const existedIds = new Set(list.value.map((item) => item.aweme_id))
    const newList = awemeList.filter(
      (item) => item?.aweme_id && !existedIds.has(item.aweme_id)
    )
    if (newList.length > 0) {
      list.value.push(...newList)
    }
    control.videosNum = list.value.length

    if (
      res.last_view &&
      typeof res.last_view.index === 'number' &&
      res.last_view.index !== -1 &&
      !res.last_view.isAlreadyClosed
    ) {
      const targetIndex = baseCount + res.last_view.index
      if (targetIndex >= 0 && targetIndex < list.value.length) {
        lastView.value = {
          ...res.last_view,
          index: targetIndex,
          isAlreadyClosed: false
        }
        checkLastView()
      }
    }
  } catch (err) {
    console.error('获取朋友视频流失败:', err)
  } finally {
    loading.value = false
    if (isLoadMore) {
      loadingMore.value = false
      if (pendingLoadMore) {
        pendingLoadMore = false
        if (hasMore.value) {
          fetchFriendFeed('loadmore')
        }
      }
    } else {
      refreshing.value = false
    }
  }
}

const refreshData = async () => {
  list.value = []
  lastView.value = null
  showLastViewMask.value = false
  hasMore.value = true
  feedStatusCode.value = 0
  cursor.value = 0
  level.value = 1
  loading.value = true
  pendingLoadMore = false
  control.reset()
  await fetchFriendFeed('refresh')
}

// 监听刷新版本号变化（顶栏刷新）
watch(
  () => control.refreshVersion,
  () => {
    if (feedStarted && user.isLogin) {
      refreshData()
    }
  }
)

// 上滑到末尾前 3 条时 store 会增加 refresh_index，加载下一页朋友作品
watch(
  () => control.refresh_index,
  (newVal) => {
    if (showModalPlayer.value) return
    if (newVal <= 1 || !feedStarted || !user.isLogin) return
    if (!hasMore.value) return
    if (loadingMore.value) {
      pendingLoadMore = true
      return
    }
    fetchFriendFeed('loadmore')
  }
)

watch(
  () => control.activeVideoIndex,
  () => {
    checkLastView()
  }
)

const showEmptyRecommend = computed(
  () =>
    !loading.value &&
    list.value.length === 0 &&
    feedStatusCode.value === 0 &&
    user.isLogin
)

const showFeedError = computed(
  () =>
    !loading.value &&
    list.value.length === 0 &&
    feedStatusCode.value !== 0 &&
    user.isLogin
)

const showBottomDesc = computed(
  () =>
    !showModalPlayer.value &&
    !loading.value &&
    list.value.length > 0 &&
    !hasMore.value &&
    control.activeVideoIndex >= list.value.length - 1
)

// ------------------- 空状态：推荐好友 -------------------
const REC_PAGE_SIZE = 12
const REC_SHOW_COUNT = 6
const recUsers = ref<IFriendRecommendUserView[]>([])
const recDisplay = ref<IFriendRecommendUserView[]>([])
const recOffset = ref(0)
const recCursor = ref(0)
const recHasMore = ref(true)
const recLoading = ref(false)
const recLoaded = ref(false)
const recShowList = ref(true)
const recShowChange = ref(false)

const normalizeRecommendUser = (
  raw: IFriendRecommendUserRaw
): IFriendRecommendUserView => ({
  uid: String(raw.uid || ''),
  secUid: raw.sec_uid || '',
  nickname: raw.nickname || '',
  avatar: raw.avatar_thumb?.url_list?.[0] || '',
  recommendReason: raw.recommend_reason || '',
  followStatus: Number(raw.follow_status || 0),
  followerStatus: Number(raw.follower_status || 0),
  randomId: raw.randomId || raw.random_id || String(raw.uid || '')
})

const updateShowChange = () => {
  recShowChange.value =
    recDisplay.value.length > 0 &&
    ((recHasMore.value && recUsers.value.length >= REC_SHOW_COUNT) ||
      recUsers.value.length > REC_SHOW_COUNT)
}

// 与抖音网页端一致的轮转逻辑：从池中取接下来 6 个，剩余不足时从头补齐
const rotateRecommendBatch = () => {
  const pool = recUsers.value
  const total = pool.length
  const offset = recOffset.value
  const count = Math.min(Math.max(total - offset, 0), REC_SHOW_COUNT)
  const fill = REC_SHOW_COUNT - count
  let next: IFriendRecommendUserView[] = []
  if (fill > 0 && total >= REC_SHOW_COUNT) {
    next = [...pool.slice(offset, offset + count), ...pool.slice(0, fill)]
    recOffset.value = fill
  } else {
    next = pool.slice(offset, offset + count)
    recOffset.value = offset + count
  }
  recDisplay.value = next
  if (!pool.length) {
    recDisplay.value = []
    recShowList.value = false
  }
  updateShowChange()
}

const loadRecommendUsers = async (reset = false) => {
  if (recLoading.value) return
  if (!reset && !recHasMore.value) return
  recLoading.value = true
  try {
    const res = await apis.getFriendRecommendUsers({
      uid: getUserId(),
      cursor: reset ? 0 : recCursor.value,
      count: REC_PAGE_SIZE
    })
    if (!res || typeof res !== 'object') return
    if (res.status_code !== 0) return
    if (reset) {
      recUsers.value = []
      recDisplay.value = []
      recOffset.value = 0
      recCursor.value = 0
      recHasMore.value = true
      recShowList.value = true
    }
    const incoming = (Array.isArray(res.user_list) ? res.user_list : [])
      .map(normalizeRecommendUser)
      .filter((item) => item.uid)
    const existed = new Set(recUsers.value.map((item) => item.uid))
    recUsers.value.push(...incoming.filter((item) => !existed.has(item.uid)))
    if (typeof res.cursor === 'number') {
      recCursor.value = res.cursor
    } else {
      recCursor.value += REC_PAGE_SIZE
    }
    recHasMore.value = Boolean(res.has_more)
    if (reset) {
      rotateRecommendBatch()
      if (!recUsers.value.length) {
        recShowList.value = false
        recShowChange.value = false
      }
    }
  } catch (err) {
    console.error('获取推荐好友失败:', err)
  } finally {
    recLoading.value = false
    if (reset) recLoaded.value = true
  }
}

watch(
  showEmptyRecommend,
  (visible) => {
    if (visible && !recLoaded.value && !recLoading.value) {
      loadRecommendUsers(true)
    }
  },
  { immediate: true }
)

const changeRecommendBatch = async () => {
  if (recLoading.value) return
  if (
    recUsers.value.length - recOffset.value < REC_SHOW_COUNT &&
    recHasMore.value
  ) {
    await loadRecommendUsers(false)
    if (recUsers.value.length <= REC_SHOW_COUNT) {
      recDisplay.value = []
      recShowList.value = false
      recShowChange.value = false
      return
    }
  }
  rotateRecommendBatch()
}

const handleRemoveRecommendUser = async (
  index: number,
  userItem: IFriendRecommendUserView
) => {
  if (recLoading.value) return
  const uid = userItem.uid
  const poolIndex = recUsers.value.findIndex((item) => item.uid === uid)
  if (poolIndex !== -1) {
    recUsers.value.splice(poolIndex, 1)
    if (poolIndex < recOffset.value) {
      recOffset.value = Math.max(0, recOffset.value - 1)
    }
  }
  recDisplay.value.splice(index, 1)

  // 移除后按网页端逻辑从池中补位，不足时再拉一页
  let filled = false
  if (recUsers.value.length > recOffset.value) {
    const next = recUsers.value[recOffset.value]
    recDisplay.value.splice(index, 0, next)
    recOffset.value++
    filled = true
  } else if (recHasMore.value && !recLoading.value) {
    const before = recUsers.value.length
    await loadRecommendUsers(false)
    if (recUsers.value.length > recOffset.value) {
      const next = recUsers.value[recOffset.value]
      recDisplay.value.splice(index, 0, next)
      recOffset.value++
      filled = true
    } else if (recUsers.value.length === before) {
      filled = false
    }
  }
  if (!recDisplay.value.length) {
    recShowList.value = false
    recShowChange.value = false
  } else if (!filled) {
    recShowChange.value = false
  } else {
    updateShowChange()
  }

  // 与网页端一致：本地先移除并异步通知服务端不再推荐该用户
  apis.dislikeFriendRecommendUser(uid).catch((err) => {
    console.error('移除推荐好友失败:', err)
  })
}

const isFollowed = (item: IFriendRecommendUserView) => item.followStatus > 0
const getFollowButtonText = (item: IFriendRecommendUserView) => {
  if (item.followStatus > 0) {
    return item.followerStatus === 1 ? '互相关注' : '已关注'
  }
  return item.followerStatus === 1 ? '回关' : '关注'
}

// 关注/取消关注：沿用项目内互动按钮仅前端本地切换状态的约定，不调用写接口
const handleAttention = (item: IFriendRecommendUserView) => {
  if (isFollowed(item)) {
    item.followStatus = 0
  } else {
    item.followStatus = 1
  }
}

const closeLastViewTip = () => {
  showLastViewMask.value = false
}

const goRecommend = () => {
  showLastViewMask.value = false
  router.push('/')
}

const startForUser = () => {
  if (user.isLoading) return
  if (user.isLogin) {
    if (!feedStarted) {
      feedStarted = true
      refreshData()
    }
  } else {
    loading.value = false
    user.openLoginDialog()
  }
}

watch([() => user.isLoading, () => user.isLogin], startForUser, {
  immediate: true
})

onMounted(() => {
  document.body.style.position = 'fixed'
  startForUser()
})

onBeforeUnmount(() => {
  document.body.style.position = ''
})
</script>

<template>
  <div class="friend">
    <!-- 朋友视频流 / 加载中 -->
    <div v-show="loading || list.length > 0" class="friend-feed">
      <Loading :show="loading" :isShowText="true" :center="true">
        <div v-if="list.length > 0" class="xgplayer-playswitch">
          <swiper-control />
        </div>
        <div class="slide-list" id="slidelist">
          <swiper-video :videoList="list" :paused="showModalPlayer" />
        </div>
      </Loading>
    </div>

    <!-- 侧栏「TA的作品」等列表点击后打开的播放弹框 -->
    <SidebarModalPlayer
      v-if="showModalPlayer"
      :videoList="sidebarStore.currentVideoList"
      @close="handleModalClose"
    />

    <!-- 列表末尾提示（网页端 wrapper-end） -->
    <div
      v-if="showBottomDesc"
      class="friend-bottom-desc"
      aria-live="polite"
    >
      暂时没有更多了
    </div>

    <!-- 朋友内容看完遮罩 -->
    <div
      v-if="showLastViewMask"
      class="last-view-mask"
      @click="closeLastViewTip"
    >
      <div class="last-view-tip-wrapper" @click.stop>
        <span class="last-view-tip">朋友内容都看完了</span>
        <button type="button" class="last-view-btn" @click="goRecommend">
          <svg
            width="18"
            height="12"
            viewBox="0 0 18 12"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M7.158 11.693c-.41.41-1.073.41-1.482 0l-4.81-4.81a1.248 1.248 0 0 1 0-1.765L5.676.307a1.048 1.048 0 1 1 1.482 1.482L3.995 4.953h11.982a1.048 1.048 0 1 1 0 2.095H3.996l3.162 3.163c.41.41.41 1.073 0 1.482z"
              fill="currentColor"
            />
          </svg>
          <span>去推荐页</span>
        </button>
      </div>
    </div>

    <!-- 空状态：暂无朋友视频 + 推荐好友 -->
    <div
      v-if="showEmptyRecommend"
      class="friend-recommend"
      :class="{ 'is-no-data': !recShowList }"
    >
      <div class="friend-empty-title" data-e2e="no-friend-tip">暂无朋友视频</div>
      <div class="friend-empty-desc">快去寻找更多朋友吧</div>

      <template v-if="recLoaded">
        <div v-if="recShowList" class="friend-recommend-container">
          <div class="friend-card-list">
            <div
              v-for="(item, index) in recDisplay"
              :key="item.randomId || item.uid"
              class="friend-user-card"
            >
              <div class="friend-user-main">
                <a
                  :href="`/user/${item.secUid || item.uid}`"
                  target="_blank"
                  class="friend-avatar-link"
                >
                  <img
                    v-if="item.avatar"
                    :src="item.avatar"
                    :alt="item.nickname"
                    class="friend-avatar-img"
                  />
                </a>
                <div class="friend-user-info">
                  <a
                    :href="`/user/${item.secUid || item.uid}`"
                    target="_blank"
                    class="friend-user-name"
                  >
                    {{ item.nickname }}
                  </a>
                  <div class="friend-user-reason">{{ item.recommendReason }}</div>
                </div>
              </div>
              <div class="friend-user-actions">
                <button
                  type="button"
                  class="friend-btn friend-btn--secondary friend-remove-btn"
                  @click="handleRemoveRecommendUser(index, item)"
                >
                  移除
                </button>
                <button
                  type="button"
                  class="friend-btn"
                  :class="
                    isFollowed(item)
                      ? 'friend-btn--secondary'
                      : 'friend-btn--primary'
                  "
                  @click="handleAttention(item)"
                >
                  {{ getFollowButtonText(item) }}
                </button>
              </div>
            </div>

            <button
              v-if="recShowChange"
              type="button"
              class="friend-change-btn"
              :class="{ 'is-disabled': recLoading }"
              :disabled="recLoading"
              @click="changeRecommendBatch"
            >
              <svg
                width="16"
                height="13"
                viewBox="0 0 16 13"
                fill="none"
                aria-hidden="true"
                class="friend-change-icon"
              >
                <path
                  d="M4.106 1.97a6.104 6.104 0 0 1 9.872 4.424l.394-.368a.641.641 0 0 1 .873.936l-1.578 1.471a.638.638 0 0 1-.437.172h-.014a.64.64 0 0 1-.497-.236l-1.45-1.556a.641.641 0 0 1 .936-.873l.496.532a4.823 4.823 0 0 0-7.745-3.543.638.638 0 1 1-.841-.95l-.009-.01zM7.886 11.585c1.175 0 2.251-.42 3.089-1.119l.01.013a.64.64 0 1 1 .676 1.08 6.104 6.104 0 0 1-9.875-4.99l-.364.29a.639.639 0 1 1-.797-1.003l1.63-1.299a.64.64 0 0 1 .957.05l1.346 1.687a.64.64 0 0 1-1.002.799l-.486-.61a4.823 4.823 0 0 0 4.816 5.101z"
                  fill="currentColor"
                />
              </svg>
              <span class="friend-change-text">换一批</span>
            </button>
          </div>
        </div>

        <div v-else class="friend-skip-box">
          <a href="/" class="friend-skip-link" @click.prevent="goRecommend">
            <button
              type="button"
              class="friend-skip-btn"
              data-e2e="go-recommend-btn"
            >
              <svg
                width="18"
                height="12"
                viewBox="0 0 18 12"
                fill="none"
                aria-hidden="true"
                class="friend-skip-icon"
              >
                <path
                  d="M7.158 11.693c-.41.41-1.073.41-1.482 0l-4.81-4.81a1.248 1.248 0 0 1 0-1.765L5.676.307a1.048 1.048 0 1 1 1.482 1.482L3.995 4.953h11.982a1.048 1.048 0 1 1 0 2.095H3.996l3.162 3.163c.41.41.41 1.073 0 1.482z"
                  fill="currentColor"
                />
              </svg>
              <span class="friend-skip-text">去推荐页</span>
            </button>
          </a>
        </div>
      </template>
    </div>

    <!-- 朋友视频流加载失败 -->
    <div v-if="showFeedError" class="friend-error">
      <div class="friend-error-title">服务器出现问题</div>
      <div class="friend-error-desc">请稍后重试</div>
      <button
        type="button"
        class="friend-btn friend-btn--secondary"
        @click="refreshData"
      >
        刷新
      </button>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.friend {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: calc(100vh - var(--header-height));
  min-height: 450px;
  overflow: hidden;
}

.friend-feed {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;

  .xgplayer-playswitch {
    flex-shrink: 0;
  }

  @media only screen and (min-width: 580px) {
    .xgplayer-playswitch {
      position: absolute;
      right: 13px;
      top: calc(50% + 25px);
      transform: translateY(calc(-50% - 30px));
      z-index: 2;
    }
  }

  @media only screen and (max-width: 580px) {
    .xgplayer-playswitch {
      display: none;
    }
  }

  .slide-list {
    position: relative;
    display: flex;
    flex: 1 1;
    flex-direction: column;
    width: 100%;
    height: 100%;
    min-height: 0;
    overflow: hidden;
  }
}

// 来自抖音 friend 路由样式 .JYiIS5WV
.friend-bottom-desc {
  position: absolute;
  right: 0;
  bottom: 18px;
  left: 0;
  z-index: 4;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 22.5%;
  max-height: 36px;
  margin-top: 26px;
  color: var(--color-text-t4);
  font-family: 'PingFang SC', 'DFPKingGothicGB-Regular', sans-serif;
  font-size: 12px;
  font-weight: 400;
  line-height: 20px;
  pointer-events: none;
}

// 朋友内容看完遮罩
.last-view-mask {
  position: absolute;
  inset: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: rgba(0, 0, 0, 0.65);
}

.last-view-tip-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.last-view-tip {
  margin-bottom: 24px;
  color: #fff;
  font-size: 18px;
  line-height: 26px;
}

.last-view-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 40px;
  padding: 0 18px;
  color: #fff;
  font-size: 14px;
  line-height: 20px;
  background-color: var(--color-primary);
  border: none;
  border-radius: 6px;
  cursor: pointer;

  svg {
    margin-right: 6px;
  }

  &:hover {
    background-color: var(--color-primary-hover);
  }
}

// 空状态：暂无朋友视频 + 推荐好友（来自抖音 routes-Friend-route.7a95ea59.css）
.friend-recommend {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  max-width: 1098px;
  height: 100%;
  min-height: 484px;
  margin: 0 auto;

  .friend-empty-title {
    color: var(--color-text-t0);
    font-size: 18px;
    line-height: 26px;
    text-align: center;
  }

  .friend-empty-desc {
    margin-top: 8px;
    color: var(--color-text-t0);
    font-size: 14px;
    line-height: 22px;
    text-align: center;
  }

  .friend-recommend-container {
    position: relative;
    width: 100%;
    min-height: 440px;
    padding: 0 30px 30px;
    box-sizing: border-box;
  }

  .friend-card-list {
    display: flex;
    flex-wrap: wrap;
    align-content: flex-start;
    justify-content: space-between;
    min-height: 514px;
    margin-top: 0;
    padding-top: 40px;
    box-sizing: border-box;
  }

  .friend-user-card {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: space-between;
    min-width: 443px;
    max-width: 503px;
    height: 110px;
    padding: 24px;
    background: var(--color-bg-b2);
    border: 1px solid transparent;
    border-radius: 16px;
    box-sizing: border-box;

    &:nth-child(n + 3) {
      margin-top: 32px;
    }

    &:nth-child(2n) {
      margin-left: 32px;
    }

    &:nth-child(2n - 1):last-child {
      width: calc(50% - 16px);
      max-width: calc(50% - 16px);
    }
  }

  .friend-user-main {
    display: flex;
    flex: 1;
    min-width: 0;
  }

  .friend-avatar-link {
    display: block;
    flex-shrink: 0;
    width: 60px;
    height: 60px;
    overflow: hidden;
    background: var(--color-bg-b2);
    border-radius: 50%;
  }

  .friend-avatar-img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .friend-user-info {
    flex: 1;
    min-width: 0;
    padding-left: 12px;
    color: var(--color-text-t1);
  }

  .friend-user-name {
    display: -webkit-box;
    overflow: hidden;
    color: inherit;
    font-size: 16px;
    line-height: 24px;
    text-decoration: none;
    text-overflow: ellipsis;
    -webkit-line-clamp: 1;
    -webkit-box-orient: vertical;
  }

  .friend-user-reason {
    margin-top: 8px;
    font-size: 12px;
    line-height: 20px;
  }

  .friend-user-actions {
    display: flex;
    align-items: center;
    padding-left: 12px;
    white-space: nowrap;
  }
}

.friend-btn {
  min-width: 68px;
  width: 68px;
  height: 32px;
  margin: 0;
  padding: 0;
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.friend-btn--primary {
  color: #fff;
  background-color: var(--color-primary);

  &:hover {
    background-color: var(--color-primary-hover);
  }
}

.friend-btn--secondary {
  color: var(--color-text-t1);
  background-color: var(--color-fill-hover);

  &:hover {
    background-color: var(--color-fill-press);
  }
}

.friend-user-actions .friend-btn + .friend-btn {
  margin-left: 13px;
}

// 换一批按钮 .i2Axz5py
.friend-change-btn {
  position: absolute;
  top: -51px;
  right: 30px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 80px;
  height: 33px;
  padding: 0;
  background-color: var(--color-bg-b2);
  border: none;
  border-radius: 33px;
  outline: none;
  cursor: pointer;
  user-select: none;

  &:hover {
    background-color: var(--color-bg-b3);
  }

  &.is-disabled,
  &:disabled {
    cursor: no-drop;
  }

  .friend-change-icon {
    flex-shrink: 0;
    color: var(--color-text-t1);
  }

  .friend-change-text {
    margin-left: 4px;
    color: var(--color-text-t2);
    font-size: 13px;
    line-height: 21px;
  }
}

// 去推荐页按钮 .rS6cCVnI / .X7vB4bL7 / .pe_LgZNT / .LK9vXrcK
.friend-skip-box {
  margin-top: 22px;
  text-align: center;
}

.friend-skip-link {
  display: inline-block;
  width: 210px;
  height: 50px;
  text-decoration: none;
}

.friend-skip-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  padding: 0;
  background-color: var(--color-text-t2);
  border: none;
  border-radius: 50px;
  outline: none;
  cursor: pointer;
  user-select: none;

  &:hover {
    background-color: var(--color-text-t0) !important;
  }

  .friend-skip-icon {
    color: var(--color-bg-b2);
  }

  .friend-skip-text {
    margin-left: 8px;
    color: var(--color-bg-b2);
    font-size: 16px;
    line-height: 24px;
  }
}

// 朋友视频流加载失败
.friend-error {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;

  .friend-error-title {
    color: var(--color-text-t0);
    font-size: 18px;
    line-height: 26px;
  }

  .friend-error-desc {
    margin-bottom: 12px;
    color: var(--color-text-t3);
    font-size: 14px;
    line-height: 22px;
  }
}

@media (max-width: 1055px) {
  .friend-recommend {
    justify-content: flex-start;
    padding-top: 40px;
    box-sizing: border-box;

    &.is-no-data {
      justify-content: center;
      padding-top: 0;
    }

    .friend-recommend-container {
      min-width: 443px;
      max-width: 503px;
      padding: 0;
    }

    .friend-card-list {
      margin: 40px auto 0;
      padding-top: 0;
      padding-bottom: 30px;
    }

    .friend-user-card:nth-child(n):not(:first-child) {
      width: 100%;
      min-width: 100%;
      margin: 32px 0 0;
    }

    .friend-change-btn {
      right: 0;
    }
  }
}
</style>
