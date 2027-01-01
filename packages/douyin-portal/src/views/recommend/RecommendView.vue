<script setup lang="ts">
import {
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch
} from 'vue'
import { useRoute, useRouter } from 'vue-router'
import SwiperControl from '@/components/swiper/SwiperControl.vue'
import SwiperVideo from '@/components/swiper/SwiperVideo.vue'
import SidebarModalPlayer from '@/views/player/SidebarModalPlayer.vue'
import { videosCtrolStore } from '@/stores/videosControl'
import { useSidebarStore } from '@/stores/sidebar'
import apis from '@/api/apis'
import type { IAwemeInfo } from '@/api/types/common/aweme'

const loading = ref(true)
const list = ref<IAwemeInfo[]>([])
const control = videosCtrolStore()
const sidebarStore = useSidebarStore()
const message = ref('')
const route = useRoute()

// 推荐页点击 TA的作品/相关推荐等列表中的作品时，通过 modal_id 打开右侧栏弹框
const showModalPlayer = ref(Boolean(route.query.modal_id))

// 打开弹框前保存推荐列表的播放状态，关闭后恢复，避免被作品列表索引覆盖
let savedRecommendState: {
  activeVideoIndex: number
  videosNum: number
  stopScroll: boolean
  translateY: number
} | null = null

watch(
  () => route.query.modal_id,
  (newModalId, oldModalId) => {
    if (newModalId && !oldModalId) {
      savedRecommendState = {
        activeVideoIndex: control.activeVideoIndex,
        videosNum: control.videosNum,
        stopScroll: control.stopScroll,
        translateY: control.translateY
      }
      showModalPlayer.value = true
    } else if (!newModalId && oldModalId) {
      showModalPlayer.value = false
      nextTick(() => {
        if (!savedRecommendState) return
        control.videosNum = savedRecommendState.videosNum
        control.activeVideoIndex = savedRecommendState.activeVideoIndex
        control.stopScroll = savedRecommendState.stopScroll
        control.translateY = savedRecommendState.translateY
        savedRecommendState = null
      })
    }
  },
  { flush: 'sync' }
)

const handleModalClose = () => {
  // 路由更新由 SidebarModalPlayer 处理，这里只负责同步推荐页状态
}

// 获取数据（追加模式）
const getData = async (count: number, refresh_index: number) => {
  try {
    const { aweme_list, has_more } = await apis.getRecommendFeed(
      count,
      refresh_index
    )
    loading.value = false
    list.value.push(...aweme_list)
    control.videosNum = list.value.length
  } catch (err) {}
}

// 刷新数据（清空并重新获取）
const refreshData = async () => {
  list.value = []
  loading.value = true
  control.reset()
  await getData(control.count, control.refresh_index)
}

// 监听刷新版本号变化
watch(
  () => control.refreshVersion,
  () => {
    refreshData()
  }
)

// 监听 refresh_index 变化，加载更多数据
watch(
  () => control.refresh_index,
  (newVal, oldVal) => {
    // 只在 refresh_index 增加时加载更多（排除刷新时的重置）
    if (newVal > 1) {
      getData(control.count, newVal)
    }
  }
)

onMounted(() => {
  document.body.style.position = 'fixed'
  control.reset()
  // 初始加载
  getData(control.count, control.refresh_index)
})

onBeforeUnmount(() => {
  document.body.style.position = ''
})

const router = useRouter()
</script>
<template>
  <div class="recommend">
    <Loading :show="loading" :isShowText="true" :center="true">
      <div class="xgplayer-playswitch">
        <swiper-control />
      </div>
      <div class="slide-list" id="slidelist">
        <swiper-video :videoList="list" :paused="showModalPlayer" />
      </div>
    </Loading>
    <SidebarModalPlayer
      v-if="showModalPlayer"
      :videoList="sidebarStore.currentVideoList"
      @close="handleModalClose"
    />
  </div>
</template>

<style lang="scss" scoped>
.recommend {
  width: 100%;
  min-height: 80vh;
  display: flex;
  flex-direction: column;
  flex-grow: 1;
  height: 878px;
  overflow: hidden;
  position: relative;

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

  @media only screen and (min-width: 878px) {
    .IvL3R0Q4 {
      position: absolute;
      right: 13px;
      top: calc(50% + 60px);
      transform: translateY(calc(-50% - 30px));
      z-index: 2;
    }
  }

  .slide-list {
    display: flex;
    flex: 1 1;
    flex-direction: column;
    height: 100%;
    overflow: hidden;
    position: relative;
  }

  .isCssFullscreen {
    height: 100%;
    left: 0px;
    position: fixed;
    top: 0px;
    width: 100%;
    z-index: 2000;
    // background-color: var(--color-bg-b0);
  }
}
</style>
