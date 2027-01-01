<script setup lang="ts">
import apis from '@/api/apis'
import type { IAwemeInfo } from '@/api/types/common/aweme'
import type { IUser } from '@/api/types/common/user'
import { useCount, useGridScrollToItem } from '@/composables'
import { vInfiniteScroll } from '@vueuse/components'
import { ref, watch, computed, onMounted, nextTick } from 'vue'
import SideItem from './SideItem.vue'
import { useSidebarStore } from '@/stores/sidebar'
import { Toast } from '@/components/ui/toast'
import type { IMixInfo } from '@/api/types/common/mix'

const sidebarStore = useSidebarStore()

const props = defineProps({
  user_sec_id: {
    type: String,
    required: true
  },
  username: {
    type: String,
    required: true
  },
  aweme_id: {
    type: String,
    required: true
  }
})

const userInfo = ref<IUser>({} as IUser)
const scrollContainerRef = ref<HTMLElement | null>(null)

// 是否已关注
const isFollow = computed(() => Boolean(userInfo.value.follow_status))

// 请求用户信息
const getUserInfo = async (user_id: string) => {
  try {
    const res = await apis.getUserOtherInfo(user_id || props.user_sec_id)
    const user = res?.user
    // 接口偶发返回空对象/风控失败时保留默认值，避免渲染崩溃
    if (!user) return
    userInfo.value = {
      ...(userInfo.value || {}),
      ...user
    } as IUser
    // 设置用户认证类型到 store（同时传递 sec_uid）
    sidebarStore.setCurrentUserVerificationType(
      user.verification_type ?? 0,
      props.user_sec_id
    )
  } catch (error) {
    console.warn('getUserInfo error:', error)
  }
}

const isLoadingMore = ref(false)
const isLoadingPrev = ref(false)
const hasMore = ref(true)
const hasPrev = ref(false)

// 向下加载游标
const maxCursor = ref('0')
// 向上加载游标
const forwardAnchorCursor = ref(0)
const forwardEndCursor = ref(0)

// 视频列表数据
const postList = ref<IAwemeInfo[]>([])

// 同步视频列表到 store
watch(
  postList,
  (newList) => {
    if (newList && newList.length > 0) {
      sidebarStore.setWorksVideoList(newList)
    }
  },
  { deep: true }
)

// 当前视频 ID（用于滚动定位）
const currentId = ref<string | null>(props.aweme_id)

// 列表容器 ref
const listContainerRef = ref<HTMLElement | null>(null)

// 使用滚动定位 hook
const { scrollToItem } = useGridScrollToItem({
  containerRef: listContainerRef,
  currentId,
  items: postList,
  idKey: 'aweme_id',
  autoScroll: false,
  behavior: 'instant',
  block: 'start'
})

// 手动滚动到当前视频位置
const scrollToCurrentVideo = () => {
  if (!listContainerRef.value || !scrollContainerRef.value) return
  const currentIndex = postList.value.findIndex(
    (item) => item.aweme_id === props.aweme_id
  )
  if (currentIndex >= 0) {
    const targetElement = listContainerRef.value.children[
      currentIndex
    ] as HTMLElement
    if (targetElement) {
      const containerRect = scrollContainerRef.value.getBoundingClientRect()
      const targetRect = targetElement.getBoundingClientRect()
      const scrollTop =
        scrollContainerRef.value.scrollTop +
        (targetRect.top - containerRect.top)
      scrollContainerRef.value.scrollTo({ top: scrollTop, behavior: 'instant' })
    }
  }
}

// 初始化加载（定位到当前视频）
const initLoad = async () => {
  // 参数校验
  if (!props.user_sec_id || !props.aweme_id) return

  isLoadingMore.value = true
  try {
    // 第一次调用：获取最新列表，不定位
    const firstRes = await apis.getUserPost({
      sec_user_id: props.user_sec_id,
      count: 24,
      max_cursor: '0',
      locate_query: false,
      locate_item_id: props.aweme_id,
      show_live_replay_strategy: 1,
      need_time_list: 0,
      time_list_query: 0
    })

    // 检查当前视频是否在第一次返回的列表中
    const currentInFirst = firstRes.aweme_list.some(
      (item) => item.aweme_id === props.aweme_id
    )

    if (currentInFirst) {
      // 当前视频在第一页，直接使用
      postList.value = firstRes.aweme_list
      maxCursor.value = firstRes.max_cursor
      hasMore.value = firstRes.has_more

      // 当前视频在第一页，不需要向上加载（已经是最新的了）
      hasPrev.value = false
    } else if ((firstRes as any).locate_item_cursor) {
      // 当前视频不在第一页，需要第二次调用定位
      const locateRes = await apis.getUserLocatePost({
        sec_user_id: props.user_sec_id,
        count: 10,
        max_cursor: firstRes.max_cursor,
        locate_query: true,
        locate_item_id: props.aweme_id,
        locate_item_cursor: (firstRes as any).locate_item_cursor
      })

      // 只使用第二次定位返回的列表（以当前视频为起点）
      postList.value = locateRes.aweme_list

      // 设置向下加载游标
      maxCursor.value = locateRes.max_cursor
      hasMore.value = locateRes.has_more

      // 设置向上加载游标
      const minCursor = (locateRes as any).min_cursor
      if (minCursor && Number(minCursor) > 0) {
        forwardAnchorCursor.value = Number(minCursor)
        forwardEndCursor.value = Number(firstRes.max_cursor)
        // 只要有 min_cursor 就可以向上加载
        hasPrev.value = true
      }
    } else {
      // 没有 locate_item_cursor，直接使用第一次结果
      postList.value = firstRes.aweme_list
      maxCursor.value = firstRes.max_cursor
      hasMore.value = firstRes.has_more
    }

    // 滚动到当前视频位置
    await nextTick()
    scrollToCurrentVideo()
  } catch (error) {
    console.error('initLoad error:', error)
    hasMore.value = false
  } finally {
    isLoadingMore.value = false
  }
}

// 获取作品列表（向下加载更多）
const getUserPostList = async () => {
  if (!props.user_sec_id || !hasMore.value || isLoadingMore.value) return
  isLoadingMore.value = true
  try {
    const res = await apis.getUserPost({
      sec_user_id: props.user_sec_id,
      count: 20,
      max_cursor: maxCursor.value,
      locate_query: false,
      locate_item_id: props.aweme_id,
      show_live_replay_strategy: 1,
      need_time_list: 0,
      time_list_query: 0
    })

    maxCursor.value = res.max_cursor
    postList.value.push(...res.aweme_list)
    hasMore.value = res.has_more
  } catch (error) {
    hasMore.value = false
  } finally {
    isLoadingMore.value = false
  }
}

// 向上滚动加载更早的视频
const loadPrevVideos = async () => {
  if (!hasPrev.value || isLoadingPrev.value) return

  isLoadingPrev.value = true
  try {
    const res = await apis.getUserPost({
      sec_user_id: props.user_sec_id,
      count: 20,
      max_cursor: String(forwardAnchorCursor.value),
      locate_query: false,
      locate_item_id: props.aweme_id,
      forward_anchor_cursor: forwardAnchorCursor.value,
      forward_end_cursor: forwardEndCursor.value,
      show_live_replay_strategy: 1,
      need_time_list: 0,
      time_list_query: 0
    })

    if (res.aweme_list.length > 0) {
      // 记录当前滚动位置
      const scrollContainer = scrollContainerRef.value
      const prevScrollHeight = scrollContainer?.scrollHeight || 0

      // 将新数据插入到列表前面
      postList.value.unshift(...res.aweme_list)

      // 更新向上加载游标（使用 min_cursor）
      const minCursor = (res as any).min_cursor
      if (minCursor && Number(minCursor) > 0) {
        forwardAnchorCursor.value = Number(minCursor)
      } else {
        hasPrev.value = false
      }

      // 检查是否还有更多
      if ((res as any).forward_has_more === 0) {
        hasPrev.value = false
      }

      // 保持滚动位置
      await nextTick()
      if (scrollContainer) {
        const newScrollHeight = scrollContainer.scrollHeight
        scrollContainer.scrollTop = newScrollHeight - prevScrollHeight
      }
    } else {
      hasPrev.value = false
    }
  } catch (error) {
    hasPrev.value = false
  } finally {
    isLoadingPrev.value = false
  }
}

// 处理滚动事件，检测是否滚动到顶部
const handleScroll = (event: Event) => {
  const target = event.target as HTMLElement
  if (target.scrollTop < 100 && hasPrev.value && !isLoadingPrev.value) {
    loadPrevVideos()
  }
}

// 当前作品
const currentWork = computed(() =>
  postList.value.find((item) => item.aweme_id === props.aweme_id)
)

// 当前作者的合集列表（按作者 sec_uid 隔离，避免其它侧栏请求覆盖）
const authorMixList = computed(() =>
  sidebarStore.getUserMixList(props.user_sec_id)
)

// 展示用合集卡片：作者合集接口未返回当前作品的合集时（如短剧类合集）兜底展示当前合集
const displayMixList = computed(() => {
  const list = [...authorMixList.value]
  const currentMix = currentWork.value?.mix_info
  if (
    currentMix?.mix_id &&
    !list.some((item) => item.mix_id === currentMix.mix_id)
  ) {
    list.unshift({
      mix_id: currentMix.mix_id,
      mix_name: currentMix.mix_name
    } as IMixInfo)
  }
  return list
})

// 获取合集列表
const getMixList = async (
  sec_user_id: string,
  count: number,
  cursor: string
) => {
  try {
    const res = await apis.getUserMix(sec_user_id, count, cursor, 1)
    if (res?.mix_infos && res.mix_infos.length > 0) {
      sidebarStore.setUserMixList(sec_user_id, res.mix_infos)
    } else {
      sidebarStore.clearUserMixList(sec_user_id)
    }
  } catch (error) {
    sidebarStore.clearUserMixList(sec_user_id)
  }
}

// 点击作者头部合集卡片：加载合集详情并切换到侧栏合集 tab
const handleMixClick = async (mix: IMixInfo) => {
  if (sidebarStore.isLoadingMix) return
  const currentWorkItem = currentWork.value
  const locateEpisode =
    currentWorkItem?.mix_info?.mix_id === mix.mix_id
      ? currentWorkItem?.mix_info?.statis?.current_episode
      : undefined
  const ok = await sidebarStore.openMixById(
    mix.mix_id,
    false,
    locateEpisode
  )
  if (!ok) {
    Toast.error('合集加载失败，请稍后重试')
  }
}

onMounted(() => {
  // 初始化为当前作品定位列表
  initLoad()
  // 作者信息与合集列表：不等切换 tab 就加载，侧栏才能及时显示合集入口
  getUserInfo(props.user_sec_id)
  getMixList(props.user_sec_id, 12, '0')
})
</script>
<template>
  <div class="video-side-list">
    <div class="side-list-header">
      <div class="side-list-header-row">
        <div class="side-list-header-info">
          <a :href="`/user/${props.user_sec_id}`" target="_blank">
            <div class="info-author">
              <span>@</span>
              <span>{{ props.username }}</span>
              <svg-icon icon="side-list-right" class="icon" />
            </div>
            <div class="info-number">
              {{ useCount(userInfo?.follower_count ?? 0) }}粉丝
              <span></span>
              {{ useCount(userInfo?.total_favorited ?? 0) }}获赞
            </div>
          </a>
        </div>
        <div class="side-list-header-btn">
          <button class="btn" :class="{ followed: isFollow }">
            <svg
              v-if="!isFollow"
              class="follow-icon"
              width="14"
              height="14"
              viewBox="0 0 14 14"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                fill-rule="evenodd"
                clip-rule="evenodd"
                d="M7.03 1.5C6.61579 1.5 6.28 1.83579 6.28 2.25L6.28 6.01063L2.25018 6.01064C1.83597 6.01064 1.50018 6.34642 1.50018 6.76064C1.50018 7.17485 1.83597 7.51064 2.25018 7.51064L6.27999 7.51063L6.27998 11.75C6.27998 12.1642 6.61577 12.5 7.02998 12.5C7.4442 12.5 7.77998 12.1642 7.77998 11.75L7.77999 7.51063L11.7498 7.51063C12.164 7.51063 12.4998 7.17484 12.4998 6.76063C12.4998 6.34642 12.164 6.01063 11.7498 6.01063L7.78 6.01063L7.78 2.25C7.78 1.83579 7.44422 1.5 7.03 1.5Z"
                fill="currentColor"
              />
            </svg>
            <span>{{ isFollow ? '已关注' : '关注' }}</span>
          </button>
        </div>
      </div>
      <!-- 作者合集卡片：有合集时才展示，点击进入对应合集 -->
      <div
        v-if="displayMixList.length > 0"
        class="side-list-mix-list"
      >
        <button
          v-for="mix in displayMixList"
          :key="mix.mix_id"
          type="button"
          class="side-list-mix-item"
          :title="mix.mix_name"
          @click.stop="handleMixClick(mix)"
        >
          <svg
            class="mix-icon"
            width="16"
            height="16"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 20 20"
          >
            <g fill="#fff">
              <path
                d="M3.424 7.743a1.061 1.061 0 0 1 0-1.864l5.434-3.08c.705-.399 1.58-.399 2.284 0l5.434 3.08a1.061 1.061 0 0 1 0 1.864l-5.434 3.08c-.704.399-1.58.399-2.284 0l-5.434-3.08z"
              />
              <path
                d="M2.604 9.69a.767.767 0 0 1 1.027-.255l5.607 3.178c.47.266 1.054.266 1.524 0l5.607-3.178a.767.767 0 0 1 1.027.255.706.706 0 0 1-.265.987l-5.608 3.178a3.104 3.104 0 0 1-3.046 0l-5.608-3.178a.706.706 0 0 1-.265-.987z"
              />
              <path
                d="M3.63 12.68a.767.767 0 0 0-1.026.255.706.706 0 0 0 .265.987L8.477 17.1c.94.533 2.106.533 3.046 0l5.608-3.178a.706.706 0 0 0 .265-.987.767.767 0 0 0-1.027-.255l-5.607 3.178a1.552 1.552 0 0 1-1.524 0L3.631 12.68z"
              />
            </g>
          </svg>
          <span class="mix-name">{{ mix.mix_name }}</span>
        </button>
      </div>
    </div>
    <div class="side-list-content">
      <div class="user-post-list">
        <div
          ref="scrollContainerRef"
          class="scroll-content"
          data-scrollable
          v-infinite-scroll="[getUserPostList, { distance: 10 }]"
          @scroll="handleScroll"
        >
          <!-- 顶部加载提示 -->
          <Loading :show="isLoadingPrev" />

          <div ref="listContainerRef" class="list-container">
            <side-item
              v-for="item in postList"
              :key="item.aweme_id"
              :item="item"
              :aweme_id="props.aweme_id"
            />
          </div>

          <!-- 底部加载提示 -->
          <Loading :show="isLoadingMore" />
          <list-footer v-if="!hasMore" />
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.video-side-list {
  height: 100%;
  flex-direction: column;
  display: flex;

  .side-list-header {
    -webkit-app-region: no-drag;
    display: flex;
    flex-direction: column;
    border-bottom: 1px solid hsla(0, 0%, 100%, 0.06);
    padding-bottom: 12px;
    margin-bottom: 4px;

    .side-list-header-row {
      display: flex;
      justify-content: space-between;
      height: 70px;
    }

    .side-list-mix-list {
      display: flex;
      align-items: center;
      gap: 8px;
      width: 100%;
      overflow-x: auto;
      scrollbar-width: none;

      &::-webkit-scrollbar {
        display: none;
      }

      .side-list-mix-item {
        flex: 0 0 auto;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        height: 30px;
        padding: 0 12px 0 9px;
        border: none;
        border-radius: 8px;
        background: rgba(255, 255, 255, 0.12);
        color: rgba(255, 255, 255, 0.9);
        font-size: 13px;
        font-weight: 400;
        line-height: 30px;
        cursor: pointer;
        transition: background-color 0.15s ease;

        &:hover {
          background: rgba(255, 255, 255, 0.2);
        }

        .mix-icon {
          flex-shrink: 0;
        }

        .mix-name {
          display: block;
          max-width: 112px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
      }
    }

    .side-list-header-info {
      display: flex;
      align-items: center;

      a {
        display: flex;
        flex-direction: column;
        height: 46px;
        justify-content: space-between;

        .info-author {
          align-items: center;
          color: rgba(255, 255, 255, 0.9);
          display: flex;
          height: 22px;
          font-size: 14px;
          font-weight: 500;
          line-height: 22px;
          max-width: unset;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;

          .icon {
            width: 14px;
            height: 14px;
            color: rgba(255, 255, 255, 0.5);
          }
        }

        .info-number {
          align-items: center;
          color: rgba(255, 255, 255, 0.6);
          display: flex;
          font-size: 12px;
          font-weight: 400;
          height: 20px;
          line-height: 20px;

          span {
            border-left: 1px solid rgba(255, 255, 255, 0.6);
            display: block;
            height: 10px;
            margin: 0 8px;
            width: 0;
            font-size: 16px;
            font-weight: 500;
          }
        }
      }
    }

    .side-list-header-btn {
      align-items: center;
      display: flex;
      margin: 0 -8px 0 0;

      .btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 14px;
        font-weight: 500;
        width: 88px;
        min-width: 88px;
        height: 28px;
        line-height: 22px;
        margin-right: 8px;
        padding: 0 8px;
        text-align: center;
        border-radius: 8px;
        cursor: pointer;

        background-color: #fe2c55;
        color: #fff;
        text-shadow: none;
        border: none;

        .follow-icon {
          flex-shrink: 0;
          margin-right: 4px;
        }

        &:hover {
          background-color: rgba(210, 27, 70, 1);
        }

        &.followed {
          background-color: rgba(242, 242, 244, 0.08);
          color: rgba(255, 255, 255, 0.9);

          &:hover {
            background-color: rgba(242, 242, 244, 0.12);
          }
        }
      }
    }
  }

  .side-list-content {
    margin: 16px -16px 0;
    height: 100%;
    -ms-overflow-style: none;
    overflow: hidden;
    overflow: -moz-scrollbars-none;
    scrollbar-width: none;
    flex: 1;

    .user-post-list {
      height: 100%;
      position: relative;
      display: flex;
      flex-direction: column;
      .scroll-content {
        outline: none;
        position: relative;
        overflow-x: hidden;
        overflow-y: scroll;
        scrollbar-width: thin;
        scrollbar-color: rgba(255, 255, 255, 0.16) transparent;
        margin-right: 4px;
        padding: 0 4px 0 16px;
      }
    }
  }
}

@media screen and (min-width: 1440px) and (max-width: 2560px) {
  .video-side-list {
    .side-list-header {
      .side-list-header-info a {
        height: auto;
        justify-content: center;
        gap: 4px;

        .info-author {
          height: auto;
          font-size: calc(0.535714vw + 6.28571px);
          line-height: calc(0.535714vw + 14.2857px);
        }

        .info-number {
          height: auto;
          font-size: calc(0.357143vw + 6.85714px);
          line-height: calc(0.535714vw + 12.2857px);
        }
      }

      .side-list-header-btn .btn {
        height: calc(0.714286vw + 17.7143px);
        font-size: calc(0.535714vw + 6.28571px);
        line-height: calc(0.535714vw + 14.2857px);
      }

      .side-list-mix-list {
        .side-list-mix-item {
          height: calc(0.178571vw + 27.4286px);
          padding: 0 8px;
          font-size: calc(0.535714vw + 6.28571px);
          line-height: calc(0.178571vw + 27.4286px);

          .mix-icon {
            width: calc(0.357143vw + 10.8571px);
            height: calc(0.357143vw + 10.8571px);
          }

          .mix-name {
            max-width: calc(3.392857vw + 63.1429px);
          }
        }
      }
    }
  }
}

@media screen and (min-width: 2560px) {
  .video-side-list {
    .side-list-header {
      .side-list-header-info a {
        height: auto;
        justify-content: center;
        gap: 4px;

        .info-author {
          height: auto;
          font-size: 20px;
          line-height: 28px;
        }

        .info-number {
          height: auto;
          font-size: 16px;
          line-height: 26px;
        }
      }

      .side-list-header-btn .btn {
        height: 36px;
        font-size: 20px;
        line-height: 28px;
      }

      .side-list-mix-list {
        .side-list-mix-item {
          height: 32px;
          padding: 0 8px;
          font-size: 20px;
          line-height: 32px;

          .mix-icon {
            width: 20px;
            height: 20px;
          }

          .mix-name {
            max-width: 150px;
          }
        }
      }
    }
  }
}
</style>
