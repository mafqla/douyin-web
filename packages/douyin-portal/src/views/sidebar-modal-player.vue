<script setup lang="ts">
import { Loading } from '@/components/common'
import { computed, onMounted, onBeforeUnmount, watch, ref, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { IAwemeInfo } from '@/api/tyeps/common/aweme'
import SwiperPlayer from '@/components/video-player/swiper-player.vue'
import ModalTopBar from '@/components/video-player/modal-top-bar.vue'
import apis from '@/api/apis'
import { videosCtrolStore } from '@/stores/videos-control'
import { useSidebarStore } from '@/stores/sidebar'

const props = defineProps<{
  // 外部传入的视频列表（初始列表）
  videoList: IAwemeInfo[]
  // 叠加在全屏弹框之上打开时，直接传入要播放的作品 id（不使用路由的 modal_id）
  awemeId?: string
  // 是否为叠加层：只在自己的 props.videoList 内切换，不写路由、不改全局播放索引
  overlay?: boolean
  // 短剧弹框：隐藏上下切换按钮，默认顺序连播
  seriesMode?: boolean
}>()

const emit = defineEmits<{
  // 关闭事件，返回当前播放的视频 ID
  close: [currentAwemeId: string]
  // 需要加载更多视频
  loadMore: []
}>()

const route = useRoute()
const router = useRouter()
const control = videosCtrolStore()
const sidebarStore = useSidebarStore()
const isSeriesMode = computed(
  () => Boolean(props.seriesMode) || Boolean(sidebarStore.currentSeries)
)

// 叠加层内部维护的作品 id（不写路由，避免两层抢同一个 modal_id）
const localModalId = ref<string | null>(props.awemeId ?? null)

watch(
  () => props.awemeId,
  (id) => {
    if (props.overlay && id) localModalId.value = id
  }
)

// 从路由参数获取 modal_id；叠加层改用传入的 awemeId
const modalId = computed<string>(() => {
  if (props.overlay) return localModalId.value || props.awemeId || ''
  return (route.query.modal_id as string) || ''
})

// 叠加层的切换列表就是外部传入的列表
const overlayVideoList = computed<IAwemeInfo[]>(() =>
  props.overlay ? props.videoList || [] : []
)

// 当前用于切换的列表类型（由 activeTab 决定，但排除 comment）
const activeListType = computed<
  'folder' | 'works' | 'related' | 'collection' | 'drama' | 'props'
>(() => {
  const tab = sidebarStore.activeTab
  if (
    tab === 'folder' ||
    tab === 'works' ||
    tab === 'related' ||
    tab === 'collection' ||
    tab === 'drama'
  ) {
    return tab
  }
  // comment / ai 不是视频列表，使用 props 列表
  return 'props'
})

// 根据列表类型获取对应的列表
const getListByType = (
  type: 'folder' | 'works' | 'related' | 'collection' | 'drama' | 'props'
) => {
  switch (type) {
    case 'folder':
      return sidebarStore.folderVideoList
    case 'works':
      return sidebarStore.worksVideoList
    case 'related':
      return sidebarStore.relatedVideoList
    case 'collection':
      return sidebarStore.collectionVideoList
    case 'drama':
      return sidebarStore.dramaVideoList
    default:
      return sidebarStore.currentSeries
        ? sidebarStore.dramaVideoList
        : props.videoList
  }
}

// 当前用于上下切换的视频列表
const activeVideoList = computed(() => {
  if (props.overlay) return overlayVideoList.value
  return getListByType(activeListType.value)
})

// 当前视频在活动列表中的索引（可能为 -1，表示不在当前列表中）
const currentIndexInActiveList = computed(() => {
  return activeVideoList.value.findIndex(
    (item) => item.aweme_id === modalId.value
  )
})

// 在所有列表中查找当前视频
const findVideoInAllLists = (awemeId: string): IAwemeInfo | undefined => {
  // 按优先级查找：当前活动列表 -> 收藏夹 -> 作品 -> 合集 -> 短剧 -> 相关推荐 -> props
  const lists = [
    activeVideoList.value,
    sidebarStore.folderVideoList,
    sidebarStore.worksVideoList,
    sidebarStore.collectionVideoList,
    sidebarStore.dramaVideoList,
    sidebarStore.relatedVideoList,
    props.videoList
  ]
  for (const list of lists) {
    if (!list || !Array.isArray(list)) continue
    const found = list.find((item) => item.aweme_id === awemeId)
    if (found) return found
  }
  return undefined
}

// 列表里没有目标作品时（如直接通过 modal_id 链接打开），单独拉取作品详情兜底
const standaloneAweme = ref<IAwemeInfo | null>(null)
const fetchingStandalone = ref(false)

const fetchStandaloneVideo = async (awemeId: string) => {
  if (!awemeId || fetchingStandalone.value) return
  fetchingStandalone.value = true
  try {
    const res: any = await apis.getVideoDetail(awemeId)
    const detail = res?.aweme_detail
    if (detail && modalId.value === awemeId) {
      standaloneAweme.value = detail
    }
  } catch (error) {
    console.warn('获取弹框作品详情失败:', error)
  } finally {
    fetchingStandalone.value = false
  }
}

// 当前播放的视频（从所有列表中查找）
const currentAweme = computed(() => {
  const found = findVideoInAllLists(modalId.value)
  if (found) return found
  if (
    standaloneAweme.value &&
    standaloneAweme.value.aweme_id === modalId.value
  ) {
    return standaloneAweme.value
  }
  return undefined
})

watch(
  () => modalId.value,
  (id) => {
    if (id && !findVideoInAllLists(id)) {
      fetchStandaloneVideo(id)
    }
  },
  { immediate: true }
)

const loading = computed(() => !currentAweme.value)

// 内部更新标记，防止 watch 循环触发视频切换
let isInternalUpdate = false

// 切换到指定视频（通过 URL）
const switchToVideo = (awemeId: string) => {
  // 叠加层不写路由，只更新自己的内部 id
  if (props.overlay) {
    localModalId.value = awemeId
    return
  }
  router.replace({
    path: route.path,
    query: {
      ...route.query,
      modal_id: awemeId
    }
  })
}

// 初始化 store 状态
const initStoreState = () => {
  // 叠加层不改动全局播放索引，避免影响底层弹框的当前视频
  if (props.overlay) return
  const idx = currentIndexInActiveList.value
  // 只有当前视频在列表中时才更新索引，否则保持 URL 中的 modal_id
  if (idx >= 0) {
    isInternalUpdate = true
    control.activeVideoIndex = idx
    control.videosNum = activeVideoList.value.length
    control.stopScroll = idx >= activeVideoList.value.length - 1
    isInternalUpdate = false
  } else {
    // 当前视频不在活动列表中，使用 props.videoList 的长度
    control.videosNum = props.videoList.length
    const propsIdx = props.videoList.findIndex(
      (item) => item.aweme_id === modalId.value
    )
    if (propsIdx >= 0) {
      isInternalUpdate = true
      control.activeVideoIndex = propsIdx
      control.stopScroll = propsIdx >= props.videoList.length - 1
      isInternalUpdate = false
    }
  }
}

// 监听 activeTab 变化，更新 store 状态（不强制切换视频）
watch(
  () => sidebarStore.activeTab,
  () => {
    if (props.overlay) return
    // 评论、AI 和合集 tab 不处理
    if (
      sidebarStore.activeTab === 'comment' ||
      sidebarStore.activeTab === 'ai' ||
      sidebarStore.activeTab === 'collection'
    )
      return

    const newList = activeVideoList.value
    if (newList.length === 0) return

    // 更新 store 的列表长度
    control.videosNum = newList.length

    // 检查当前视频是否在新列表中
    const newIndex = newList.findIndex(
      (item) => item.aweme_id === modalId.value
    )

    // 使用 isInternalUpdate 标记，防止触发视频切换
    isInternalUpdate = true
    if (newIndex >= 0) {
      // 当前视频在新列表中，更新索引
      control.activeVideoIndex = newIndex
      control.stopScroll = newIndex >= newList.length - 1
    }
    // 当前视频不在新列表中时，不更新 activeVideoIndex，保持当前视频不变
    // 等待列表加载完成后再处理
    isInternalUpdate = false
  }
)

// 监听 store 的 activeVideoIndex 变化，同步切换视频
// 是否已完成初始化（防止初始化时错误切换视频）
const isInitialized = ref(false)

watch(
  () => control.activeVideoIndex,
  (newIndex) => {
    if (props.overlay) return
    if (isInternalUpdate || !isInitialized.value) return

    const targetVideo = activeVideoList.value[newIndex]
    if (targetVideo && targetVideo.aweme_id !== modalId.value) {
      switchToVideo(targetVideo.aweme_id)
    }

    // 提前加载更多
    if (newIndex >= activeVideoList.value.length - 3) {
      emit('loadMore')
    }

    // 更新是否到达底部
    control.stopScroll = newIndex >= activeVideoList.value.length - 1
  }
)

// 监听 URL 的 modal_id 变化，同步更新 store
watch(
  () => modalId.value,
  () => {
    if (props.overlay) return
    const idx = currentIndexInActiveList.value
    if (idx >= 0 && idx !== control.activeVideoIndex) {
      isInternalUpdate = true
      control.activeVideoIndex = idx
      control.stopScroll = idx >= activeVideoList.value.length - 1
      isInternalUpdate = false
    }
  }
)

// 监听 activeVideoList 变化，更新 store
watch(
  () => activeVideoList.value.length,
  (newLen) => {
    if (props.overlay) return
    if (newLen === 0) return

    control.videosNum = newLen
    const idx = currentIndexInActiveList.value

    // 使用 isInternalUpdate 标记，防止触发视频切换
    isInternalUpdate = true
    if (idx >= 0) {
      // 当前视频在列表中，更新索引
      control.activeVideoIndex = idx
      control.stopScroll = idx >= newLen - 1
    }
    // 当前视频不在列表中时，不更新 activeVideoIndex，等待列表继续加载
    isInternalUpdate = false
  }
)

// 叠加层内部切换（只在 props.videoList 内移动，不碰全局索引）
const moveOverlay = (delta: number) => {
  const list = overlayVideoList.value
  if (list.length === 0) return
  const current = list.findIndex((v) => v.aweme_id === modalId.value)
  const next = (current < 0 ? 0 : current) + delta
  if (next < 0 || next >= list.length) return
  localModalId.value = list[next].aweme_id
}

// 键盘事件处理
const handleKeydown = (event: KeyboardEvent) => {
  if (event.key === 'ArrowUp') {
    event.preventDefault()
    if (props.overlay) moveOverlay(-1)
    else control.handlePrev()
  } else if (event.key === 'ArrowDown') {
    event.preventDefault()
    if (props.overlay) moveOverlay(1)
    else control.handleNext()
  } else if (event.key === 'Escape') {
    handleClose()
  }
}

// 滚轮事件处理
let lastWheelTime = 0
const wheelCooldown = 500
const handleWheel = (event: WheelEvent) => {
  const target = event.target as HTMLElement
  // 如果在可滚动区域内，不处理
  const scrollableParent = target.closest('[data-scrollable]')
  if (scrollableParent) return

  event.preventDefault()
  const now = Date.now()
  if (now - lastWheelTime < wheelCooldown) return

  if (event.deltaY > 50) {
    lastWheelTime = now
    if (props.overlay) moveOverlay(1)
    else control.handleNext()
  } else if (event.deltaY < -50) {
    lastWheelTime = now
    if (props.overlay) moveOverlay(-1)
    else control.handlePrev()
  }
}

// 保存打开 modal 前的滚动位置
let savedScrollY = 0
// 保存打开 modal 前的侧边栏状态
let savedIsShowSidebar = false
// 保存打开 modal 前的 body 内联样式（推荐页本身会将 body 设为 fixed）
let savedBodyStyle = { position: '', width: '', top: '' }

// 组件挂载时
onMounted(() => {
  // 保存当前滚动位置
  savedScrollY = window.scrollY

  // 保存并设置侧边栏状态（显示侧边栏）
  savedIsShowSidebar = control.isShowSidebar
  control.isShowSidebar = true

  // 保存 body 原始内联样式，再设置 position:fixed 防止背景滚动
  savedBodyStyle = {
    position: document.body.style.position,
    width: document.body.style.width,
    top: document.body.style.top
  }
  document.body.style.position = 'fixed'
  document.body.style.width = '100%'
  document.body.style.top = `-${savedScrollY}px`

  // 初始化 store 状态
  initStoreState()

  // 标记初始化完成，允许后续的 activeVideoIndex 变化触发视频切换
  nextTick(() => {
    isInitialized.value = true
  })

  // 添加键盘和滚轮事件监听
  document.addEventListener('keydown', handleKeydown)
  document.addEventListener('wheel', handleWheel, { passive: false })
})

// 组件销毁时
onBeforeUnmount(() => {
  // 恢复打开前的 body 样式
  document.body.style.position = savedBodyStyle.position
  document.body.style.width = savedBodyStyle.width
  document.body.style.top = savedBodyStyle.top

  // 恢复滚动位置
  window.scrollTo(0, savedScrollY)

  // 恢复侧边栏状态
  control.isShowSidebar = savedIsShowSidebar

  // 移除事件监听
  document.removeEventListener('keydown', handleKeydown)
  document.removeEventListener('wheel', handleWheel)
})

// 关闭弹框，移除 URL 的 modal_id 参数（叠加层只销毁自己，不动路由）
const handleClose = () => {
  // 获取当前播放的视频 ID
  const currentAwemeId = modalId.value

  if (!props.overlay) {
    // 创建新的 query 对象，移除 modal_id
    const newQuery = { ...route.query }
    delete newQuery.modal_id

    router.replace({
      path: route.path,
      query: newQuery
    })
  }

  emit('close', currentAwemeId)
}

// 弹框顶部搜索：由 SearchInput 自行暂停播放并在新标签页打开搜索页
</script>

<template>
  <div class="sidebar-modal-player" :class="{ 'is-overlay': props.overlay }">
    <Loading
      :show="loading"
      :isShowText="true"
      :center="true"
      text="视频加载中..."
    >
      <!-- 返回按钮与搜索框：鼠标在视频区域移动/触屏触碰时显示，静止后隐藏 -->
      <ModalTopBar icon="back-big" @close="handleClose" />

      <!-- 单个视频播放器 -->
      <div class="player-container" v-if="currentAweme">
        <SwiperPlayer
          :awemeInfo="currentAweme"
          :isPlay="true"
          :showSwiperControl="!isSeriesMode"
          :loop="!isSeriesMode"
          :loop-control="true"
          :loop-mode="isSeriesMode ? 'order' : undefined"
          class="single-player"
        />
      </div>
    </Loading>
  </div>
</template>

<style lang="scss" scoped>
.sidebar-modal-player {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  width: 100%;
  height: 100vh;
  display: flex;
  flex-direction: column;
  flex-grow: 1;
  overflow: hidden;
  z-index: 2000;
  background-color: #000;
  animation: modal-fade-in 0.25s ease-out;

  // 叠加在全屏列表弹框之上时，保证盖住底层播放器与控件
  &.is-overlay {
    z-index: 2400;
  }

  .close-btn {
    position: fixed;
    top: 35px;
    left: 35px;
    width: 64px;
    height: 64px;
    background-color: rgba(0, 0, 0, 0.18);
    border: 0.5px solid hsla(0, 0%, 100%, 0.15);
    border-radius: 32px;
    z-index: 100;
    cursor: pointer;

    &:hover {
      background-color: rgba(0, 0, 0, 0.35);

      .icon {
        color: #fff;
      }
    }

    .icon {
      height: 24px;
      left: 50%;
      position: absolute;
      top: 50%;
      transform: translate(-50%, -50%);
      width: 24px;
      color: hsla(0, 0%, 100%, 0.25);
    }
  }

  .player-container {
    display: flex;
    flex: 1 1;
    flex-direction: column;
    width: 100%;
    height: 100%;
    overflow: hidden;
    position: relative;

    .single-player {
      border-radius: 16px;
      height: 100%;
      width: 100%;
    }
  }
}

@keyframes modal-fade-in {
  from {
    opacity: 0;
    transform: scale(0.96);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}
</style>
