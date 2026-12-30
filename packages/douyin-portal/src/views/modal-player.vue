<script setup lang="ts">
import SwiperVideo from '@/components/swiper/swiper-video.vue'
import { Loading } from '@/components/common'
import SidebarModalPlayer from '@/views/sidebar-modal-player.vue'
import ModalTopBar from '@/components/video-player/modal-top-bar.vue'
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { IAwemeInfo } from '@/api/tyeps/common/aweme'
import apis from '@/api/apis'
import { videosCtrolStore } from '@/stores/videos-control'
import { useSidebarStore } from '@/stores/sidebar'

const props = defineProps<{
  // 外部传入的视频列表
  videoList: IAwemeInfo[]
  // 是否还有更多数据
  hasMore?: boolean
  // 是否暂停底层视频（叠加层打开时暂停，关闭后恢复播放）
  paused?: boolean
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

// 从路由参数获取 modal_id
const modalId = computed(() => route.query.modal_id as string)

// 叠加层播放的作品 id（由侧栏列表项点击写入 store）
const overlayAwemeId = computed(() => sidebarStore.overlayAwemeId)
// 叠加层来源列表
const overlayVideoList = computed(() => sidebarStore.overlayVideoList)
// 叠加层打开时暂停底层视频
const isPaused = computed(() => Boolean(props.paused) || Boolean(overlayAwemeId.value))

// 内部使用的视频列表
const list = ref<IAwemeInfo[]>([])
const loading = ref(true)
// 初始视频索引
const initialIndex = ref(0)

// 列表里没有目标视频时，单独取视频详情插到最前面，保证点开的作品能播放
const fetchStandaloneVideo = async (awemeId: string) => {
  try {
    const res: any = await apis.getVideoDetail(awemeId)
    const detail = res?.aweme_detail
    if (!detail) return -1
    list.value = [
      detail,
      ...list.value.filter((v) => v.aweme_id !== detail.aweme_id)
    ]
    return 0
  } catch (err) {
    return -1
  }
}

// 根据 modal_id 定位视频：数据未就绪时保持 loading，等 videoList 到达后再次调用
const applyModalId = async () => {
  const id = modalId.value
  if (!id) return

  if (list.value.length === 0) {
    if (!props.videoList || props.videoList.length === 0) return
    list.value = [...props.videoList]
  }

  let index = list.value.findIndex((v) => v.aweme_id === id)
  if (index < 0) {
    index = await fetchStandaloneVideo(id)
  }

  initialIndex.value = index < 0 ? 0 : index
  control.activeVideoIndex = initialIndex.value
  control.videosNum = list.value.length
  loading.value = false
}

// videoList 同步：首次数据到达时完成初始化并定位，后续加载更多只按 aweme_id 去重追加
const syncVideoList = () => {
  const incoming = props.videoList ? [...props.videoList] : []
  if (incoming.length === 0) return
  if (list.value.length === 0) {
    applyModalId()
    return
  }
  const existingIds = new Set(list.value.map((v) => v.aweme_id))
  const newVideos = incoming.filter((v) => !existingIds.has(v.aweme_id))
  if (newVideos.length > 0) {
    list.value = [...list.value, ...newVideos]
    control.videosNum = list.value.length
  }
}

// 监听 modalId 变化（点击其它作品、侧栏列表切换），重新定位
watch(
  () => modalId.value,
  (id) => {
    if (!id) return
    control.reset()
    applyModalId()
  },
  { immediate: true }
)

// 监听 videoList 引用变化（父组件换数组）
watch(() => props.videoList, syncVideoList, { flush: 'post' })

// 监听 videoList 长度变化（父组件原地 push 不换引用时也能感知）
watch(() => props.videoList?.length ?? 0, syncVideoList, { immediate: true })

// 监听 hasMore 和 activeVideoIndex 变化，控制下一个按钮的禁用状态
watch(
  [
    () => props.hasMore,
    () => control.activeVideoIndex,
    () => control.videosNum
  ],
  ([hasMore, activeIndex, videosNum]) => {
    // 当没有更多数据且已经是最后一个视频时，禁用下一个按钮
    control.stopScroll = hasMore === false && activeIndex >= videosNum - 1
  },
  { immediate: true }
)

// 监听 refresh_index 变化，通知父组件加载更多
watch(
  () => control.refresh_index,
  () => {
    // 只有在还有更多数据时才触发加载
    if (props.hasMore !== false) {
      emit('loadMore')
    }
  }
)

// 保存打开 modal 前的滚动位置
const savedScrollY = ref(0)

// 组件挂载时
onMounted(() => {
  // 标记全屏列表弹框已打开，侧栏列表项点击时改为叠加侧栏弹框
  sidebarStore.isModalPlayerOpen = true
  // 保存当前滚动位置
  savedScrollY.value = window.scrollY
  // 设置 body 为 position:fixed 防止背景滚动
  document.body.style.position = 'fixed'
  document.body.style.width = '100%'
  document.body.style.top = `-${savedScrollY.value}px`
})

// 组件销毁时，去除 body 的 position:fixed 并恢复滚动位置
onBeforeUnmount(() => {
  sidebarStore.isModalPlayerOpen = false
  sidebarStore.closeOverlay()
  document.body.style.position = ''
  document.body.style.width = ''
  document.body.style.top = ''
  // 恢复滚动位置
  window.scrollTo(0, savedScrollY.value)
})

// 关闭弹框，移除 URL 的 modal_id 参数
const handleClose = () => {
  // 获取当前播放的视频 ID
  const currentAwemeId =
    list.value[control.activeVideoIndex]?.aweme_id || modalId.value

  // 创建新的 query 对象，移除 modal_id
  const newQuery = { ...route.query }
  delete newQuery.modal_id

  router.replace({
    path: route.path,
    query: newQuery
  })

  emit('close', currentAwemeId)
}

// 弹框顶部搜索：由 SearchInput 自行暂停播放并在新标签页打开搜索页
</script>

<template>
  <div class="modal-player">
    <Loading
      :show="loading"
      :isShowText="true"
      :center="true"
      text="视频加载中..."
    >
      <!-- 返回按钮与搜索框：鼠标在视频区域移动/触屏触碰时显示，静止后隐藏 -->
      <ModalTopBar icon="close-big" @close="handleClose" />

      <!-- 视频滚动列表 -->
      <div class="slide-list" id="slidelist">
        <SwiperVideo
          :videoList="list"
          :showSwiperControl="true"
          :isModal="true"
          :paused="isPaused"
        />
      </div>
    </Loading>

    <!-- 叠加层：侧栏「TA的作品/相关推荐/合集/收藏夹」点作品时在其上打开，底层暂停 -->
    <SidebarModalPlayer
      v-if="overlayAwemeId"
      overlay
      :awemeId="overlayAwemeId"
      :videoList="overlayVideoList"
      @close="sidebarStore.closeOverlay()"
    />
  </div>
</template>

<style lang="scss" scoped>
.modal-player {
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
      height: 18px;
      left: 50%;
      position: absolute;
      top: 50%;
      transform: translate(-50%, -50%);
      width: 18px;
      color: hsla(0, 0%, 100%, 0.25);
    }
  }

  .slide-list {
    display: flex;
    flex: 1 1;
    flex-direction: column;
    width: 100%;
    height: 100%;
    overflow: hidden;
    position: relative;
  }
}
</style>
