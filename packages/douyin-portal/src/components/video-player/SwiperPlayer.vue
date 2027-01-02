<script setup lang="ts">
import { computed, reactive, ref, toRefs, watch } from 'vue'
import { v4 as uuidv4 } from 'uuid'
import type { IAwemeInfo } from '@/api/types/common/aweme'

import {
  VideoInfo,
  VideoSidebar,
  VideoSideBarBtn,
  VideoAction
} from '@/components/video'
import { videosCtrolStore } from '@/stores/videosControl'
import { playerSettingStore } from '@/stores/playerSetting'
import { useCurrentVideoStore } from '@/stores/currentVideo'
import { useSidebarStore } from '@/stores/sidebar'
import BasePlayer from './BasePlayer.vue'
import ChapterVideoCard from './ChapterVideoCard.vue'
import ImageGalleryPlayer from './ImageGalleryPlayer.vue'
import { prepareMiniRootForReplacement } from './plugin/mini-win/miniWin'
import { Toast } from '@/components/ui/toast'
import { parseVideoChapters } from '@/utils/videoChapter'
import VideoContextMenu from '@/components/video/video-context-menu/VideoContextMenu.vue'
import AiRecognizeButton from '@/components/video/ai-douyin/AiRecognizeButton.vue'
import {
  getPaidMaskText,
  getPaidUnlockText,
  getSeriesPurchaseUrl,
  isPaidLockedAweme
} from '@/utils/seriesPaid'

const currentVideoStore = useCurrentVideoStore()
const sidebarStore = useSidebarStore()

interface SwiperPlayerProps {
  awemeInfo: IAwemeInfo
  isPlay: boolean
  globalVolume?: number
  isShowInfo?: boolean
  isShowAvatar?: boolean
  showSwiperControl?: boolean
  loop?: boolean
  loopControl?: boolean
  loopMode?: 'order' | 'reverse' | 'loop'
}
const props = withDefaults(defineProps<SwiperPlayerProps>(), {
  globalVolume: 0,
  isShowInfo: true,
  isShowAvatar: true,
  showSwiperControl: false,
  loop: false,
  loopControl: false
})

const { isPlay } = toRefs(props)
const playerOptions = {
  ignores: ['playbackrate']
}

// 监听当前播放的视频，同步到全局store
// 切换作品前先把处于小窗中的旧播放器节点移回原父容器，
// 避免 Vue 以 PiP 文档作为替换容器挂载新播放器
watch(
  () => props.awemeInfo?.aweme_id,
  () => {
    prepareMiniRootForReplacement()
  },
  { flush: 'sync' }
)

const isPaidLocked = computed(() =>
  isPaidLockedAweme(props.awemeInfo)
)
const paidMaskText = computed(() => getPaidMaskText(props.awemeInfo))
const seriesInfoOfAweme = computed<any>(
  () => (props.awemeInfo as any)?.series_info || null
)
const paidUnlockText = computed(() =>
  getPaidUnlockText(props.awemeInfo, seriesInfoOfAweme.value)
)
const paidCoverUrl = computed(
  () => props.awemeInfo?.video?.cover?.url_list?.[0] || ''
)
const paidPurchaseUrl = computed(() =>
  getSeriesPurchaseUrl(
    String(seriesInfoOfAweme.value?.series_id || ''),
    seriesInfoOfAweme.value
  )
)
const openPaidPurchase = () => {
  if (!paidPurchaseUrl.value) {
    Toast.info('请在抖音客户端购买后观看')
    return
  }
  window.open(paidPurchaseUrl.value, '_blank', 'noopener,noreferrer')
}

watch(
  () => props.awemeInfo,
  (newVideo) => {
    if (newVideo && isPlay.value && !isPaidLockedAweme(newVideo)) {
      // swiper播放器使用detail_inbox_rex场景
      currentVideoStore.setScene('detail_inbox_rex')
      currentVideoStore.setCurrentVideo(newVideo)
    }
  },
  { immediate: true }
)

// 监听播放状态变化
watch(isPlay, (playing) => {
  if (playing && props.awemeInfo && !isPaidLocked.value) {
    currentVideoStore.setScene('detail_inbox_rex')
    currentVideoStore.setCurrentVideo(props.awemeInfo)
  }
})
const awemeUrl = computed(() => {
  if (isPaidLocked.value) return []
  if (
    props.awemeInfo?.is_live_photo === 1 &&
    props.awemeInfo?.images?.[0]?.video
  ) {
    return props.awemeInfo.images[0].video?.play_addr?.url_list ?? []
  }
  return props.awemeInfo?.video.play_addr.url_list ?? []
})
const isImageGallery = computed(
  () => props.awemeInfo.aweme_type === 68 || props.awemeInfo.is_live_photo === 1
)

const imgGallery = computed(() => {
  if (!isImageGallery.value) return []
  return props.awemeInfo.images || []
})

// 计算当前视频作者的认证信息
const authorAccountCertInfo = computed(() => {
  return props.awemeInfo.author.account_cert_info
})

const control = videosCtrolStore()
const playerSettings = playerSettingStore()
const playerRef = ref<InstanceType<typeof BasePlayer> | null>(null)

const chapterInfo = computed(() => parseVideoChapters(props.awemeInfo))
const chapterPanelOpen = ref(false)
const currentSeconds = ref(0)
const showChapterCard = computed(
  () => props.isPlay && chapterPanelOpen.value && Boolean(chapterInfo.value)
)
const hasRightSidePanel = computed(
  () =>
    props.isPlay &&
    (control.isShowSidebar ||
      (chapterPanelOpen.value && Boolean(chapterInfo.value)))
)

// 计算视频容器宽度
const calcWidth = () => {
  if (!hasRightSidePanel.value) {
    return '100%'
  } else {
    const screenWidth = document.body.clientWidth
    if (screenWidth >= 1440) {
      return 'calc(100% - 28.5714285714%)'
    }
    return 'calc(100% - 336px)'
  }
}

let currentWidth = ref(calcWidth())

watch(
  [() => control.isShowSidebar, hasRightSidePanel],
  () => {
    currentWidth.value = calcWidth()
  },
  { immediate: true }
)

const handleOpenChapter = () => {
  if (!chapterInfo.value) return
  chapterPanelOpen.value = !chapterPanelOpen.value
}

const handleChapterSeek = (seconds: number) => {
  playerRef.value?.seek?.(seconds)
}

const handlePlayerTimeUpdate = (time: number) => {
  currentSeconds.value = Number(time) || 0
}
//打开评论（显示侧边栏并切换到评论 tab）
const openComments = () => {
  control.isShowSidebar = true
  control.isShowComment = true
  sidebarStore.setActiveTab('comment')
}

//关闭评论（隐藏侧边栏）
const closeComments = () => {
  control.isShowSidebar = false
  control.isShowComment = false
}

//切换评论区的显示状态
const toggleComments = (id: any) => {
  if (!control.isShowSidebar) {
    // 侧边栏未打开，打开并显示评论
    openComments()
  } else if (control.isShowComment) {
    // 侧边栏已打开且是评论 tab，则关闭
    closeComments()
  } else {
    // 侧边栏已打开但不是评论 tab，切换到评论 tab
    control.isShowComment = true
    sidebarStore.setActiveTab('comment')
  }
}

// 点击视频左下角合集标签：打开侧栏并加载对应合集列表
const openCollectionFromChip = async (mixId: string) => {
  if (!mixId) return
  control.isShowSidebar = true
  control.isShowComment = false
  const ok = await sidebarStore.openMixById(
    mixId,
    false,
    props.awemeInfo?.mix_info?.statis?.current_episode
  )
  if (!ok) {
    Toast.error('合集加载失败，请稍后重试')
  }
}

// 视频内鼠标右键菜单
const contextMenu = reactive({
  visible: false,
  x: 0,
  y: 0
})

const handleVideoContextMenu = (event: MouseEvent) => {
  const target = event.target as HTMLElement | null
  // 只在视频播放区域内响应右键，侧边栏不弹出视频右键菜单
  if (!target || !target.closest('.slide-video')) return
  if (target.closest('.video-sidebar')) return
  event.preventDefault()
  event.stopPropagation()
  contextMenu.x = event.clientX
  contextMenu.y = event.clientY
  contextMenu.visible = true
}

const closeContextMenu = () => {
  contextMenu.visible = false
}

watch(
  () => props.awemeInfo?.aweme_id,
  () => {
    closeContextMenu()
  }
)

//打开相关内容
const openRelated = () => {
  control.isShowRelated = true
  control.isShowSidebar = true
  control.isShowComment = false
  sidebarStore.setActiveTab('related')
}

// 视频暂停状态（用于显示“识别画面”入口）
const isVideoPaused = ref(false)

const handlePlayerPlay = () => {
  isVideoPaused.value = false
}

const handlePlayerPause = () => {
  isVideoPaused.value = true
}

const showRecognizeButton = computed(
  () =>
    props.isPlay &&
    isVideoPaused.value &&
    !isImageGallery.value &&
    !isPaidLocked.value
)

// 打开侧边栏 AI抖音 tab（点击头像上方 AI 入口或暂停时的“识别画面”）
const openAiSummary = () => {
  control.isShowSidebar = true
  control.isShowComment = false
  sidebarStore.setActiveTab('ai')
}

watch(
  () => props.awemeInfo?.aweme_id,
  () => {
    isVideoPaused.value = false
    chapterPanelOpen.value = false
    currentSeconds.value = 0
  }
)

watch(isPlay, (playing) => {
  if (!playing) {
    isVideoPaused.value = false
  }
})

const thumbnail = computed(() => {
  if (props.awemeInfo.video.big_thumbs) {
    return {
      img_urls: props.awemeInfo.video?.big_thumbs[0]?.img_urls,
      pic_num: props.awemeInfo.video?.big_thumbs[0]?.img_num,
      row: props.awemeInfo.video?.big_thumbs[0]?.img_x_len,
      col: props.awemeInfo.video?.big_thumbs[0]?.img_y_len,
      height: props.awemeInfo.video?.big_thumbs[0]?.img_y_size,
      width: props.awemeInfo.video?.big_thumbs[0]?.img_x_size
    }
  } else {
    return {}
  }
})
</script>

<template>
  <div class="swiper-player" @contextmenu="handleVideoContextMenu">
    <div
      class="videos-container"
      :style="{ width: currentWidth }"
      id="videos-controll"
    >
      <div class="slide-video">
        <BasePlayer
          v-if="!isImageGallery && !isPaidLocked"
          ref="playerRef"
          :key="props.awemeInfo.aweme_id"
          :url="awemeUrl"
          :bit-rates="props.awemeInfo.video.bit_rate"
          :options="playerOptions"
          :is-play="isPlay"
          :loop="props.loop"
          :loop-control="props.loopControl"
          :loop-mode="props.loopMode"
          :thumbnail="thumbnail"
          :preview-title="
            (props.awemeInfo as any).preview_title ||
            props.awemeInfo.desc ||
            props.awemeInfo.author?.nickname
          "
          :aweme-id="props.awemeInfo.aweme_id"
          :duration="props.awemeInfo.video?.duration || 0"
          :author-name="props.awemeInfo.author?.nickname"
          :cover-url="props.awemeInfo.video?.cover?.url_list?.[0]"
          :chapter-info="chapterInfo"
          @play="handlePlayerPlay"
          @pause="handlePlayerPause"
          @timeupdate="handlePlayerTimeUpdate"
          @open-chapter="handleOpenChapter"
        >
          <video-info
            v-if="props.isShowInfo && !playerSettings.isImmersive"
            :username="props.awemeInfo.author.nickname"
            :uploadTime="props.awemeInfo.create_time"
            :description="props.awemeInfo.desc"
            :text-extra="props.awemeInfo?.text_extra ?? []"
            :account-cert-info="authorAccountCertInfo"
            :cooperation-info="props.awemeInfo.cooperation_info"
            :author="props.awemeInfo.author"
            :is-image-text="props.awemeInfo.aweme_type === 68"
            :is-live-photo="props.awemeInfo.is_live_photo === 1"
            :risk-infos="props.awemeInfo.risk_infos"
            :mix-info="props.awemeInfo.mix_info"
            :is-paused="showRecognizeButton"
            @open-mix="openCollectionFromChip"
            @recognize="openAiSummary"
          />
          <video-action
            v-if="!playerSettings.isImmersive"
            :aweme_id="props.awemeInfo.aweme_id"
            :user_id="props.awemeInfo.author.sec_uid"
            :avatar="props.awemeInfo.author.avatar_thumb.url_list[0] ?? ''"
            :digg_count="props.awemeInfo.statistics.digg_count"
            :comment_count="props.awemeInfo.statistics.comment_count"
            :collect_count="props.awemeInfo.statistics.collect_count"
            :share_count="props.awemeInfo.statistics.share_count"
            :user_digged="props.awemeInfo.user_digged"
            :collect_stat="props.awemeInfo.collect_stat"
            :follow_status="props.awemeInfo.author.follow_status"
            :isShowAvatar="props.isShowAvatar"
            :showSwiperControl="props.showSwiperControl"
            :music="props.awemeInfo.music"
            :bit-rates="props.awemeInfo.video.bit_rate"
            :share-info="props.awemeInfo.share_info"
            :video-desc="props.awemeInfo.desc"
            @toggleComments="toggleComments(props.awemeInfo.aweme_id)"
            @openAiSummary="openAiSummary"
          >
          </video-action>
        </BasePlayer>
        <!-- 短剧付费剧集锁定提示，不请求/播放未购买内容 -->
        <div
          v-if="isPaidLocked"
          class="swiper-paid-layer"
          :style="paidCoverUrl ? { backgroundImage: `url(${paidCoverUrl})` } : undefined"
        >
          <div class="swiper-paid-mask"></div>
          <div class="swiper-paid-content">
            <div class="swiper-paid-lock">
              <svg viewBox="0 0 24 24" width="26" height="26" fill="none">
                <rect x="5" y="10" width="14" height="10" rx="2.4" fill="currentColor" />
                <path d="M8 10V7.8a4 4 0 018 0V10" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
              </svg>
            </div>
            <div class="swiper-paid-title">{{ paidMaskText }}</div>
            <div class="swiper-paid-desc">本集为付费内容，购买后可观看完整剧集</div>
            <button type="button" class="swiper-paid-btn" @click.stop="openPaidPurchase">
              {{ paidUnlockText }}
            </button>
          </div>
        </div>
        <!-- 清屏/隐藏信息时，暂停状态也显示“识别画面”入口 -->
        <AiRecognizeButton
          v-if="showRecognizeButton && (!props.isShowInfo || playerSettings.isImmersive)"
          class="recognize-float-btn"
          @click="openAiSummary"
        />
        <ImageGalleryPlayer
          v-if="isImageGallery"
          :key="props.awemeInfo.aweme_id"
          :music_url="props.awemeInfo.music.play_url.url_list"
          :imgGallery="imgGallery"
          :isPlay="isPlay"
          :arrow-style="'side'"
          :musicInfo="props.awemeInfo.image_album_music_info"
        >
          <video-info
            v-if="props.isShowInfo && !playerSettings.isImmersive"
            :username="props.awemeInfo.author.nickname"
            :uploadTime="props.awemeInfo.create_time"
            :description="props.awemeInfo.desc"
            :text-extra="props.awemeInfo?.text_extra ?? []"
            :account-cert-info="authorAccountCertInfo"
            :cooperation-info="props.awemeInfo.cooperation_info"
            :author="props.awemeInfo.author"
            :is-image-text="props.awemeInfo.aweme_type === 68"
            :is-live-photo="props.awemeInfo.is_live_photo === 1"
            :risk-infos="props.awemeInfo.risk_infos"
            :mix-info="props.awemeInfo.mix_info"
            @open-mix="openCollectionFromChip"
          />
          <video-action
            v-if="!playerSettings.isImmersive"
            :aweme_id="props.awemeInfo.aweme_id"
            :user_id="props.awemeInfo.author.sec_uid"
            :avatar="props.awemeInfo.author.avatar_thumb.url_list[0] ?? ''"
            :digg_count="props.awemeInfo.statistics.digg_count"
            :comment_count="props.awemeInfo.statistics.comment_count"
            :collect_count="props.awemeInfo.statistics.collect_count"
            :share_count="props.awemeInfo.statistics.share_count"
            :user_digged="props.awemeInfo.user_digged"
            :collect_stat="props.awemeInfo.collect_stat"
            :follow_status="props.awemeInfo.author.follow_status"
            :isShowAvatar="props.isShowAvatar"
            :showSwiperControl="props.showSwiperControl"
            :music="props.awemeInfo.music"
            :bit-rates="props.awemeInfo.video?.bit_rate || []"
            :share-info="props.awemeInfo.share_info"
            :video-desc="props.awemeInfo.desc"
            @toggleComments="toggleComments(props.awemeInfo.aweme_id)"
            @openAiSummary="openAiSummary"
          >
          </video-action>
        </ImageGalleryPlayer>
      </div>
      <video-search-btn @click="openRelated" v-if="!control.isShowRelated" />
      <!-- <video-side-bar-btn @click="openComments" v-if="control.isShowComment" /> -->
    </div>
    <slot></slot>
    <ChapterVideoCard
      v-if="showChapterCard"
      :abstract="chapterInfo?.abstract || ''"
      :chapters="chapterInfo?.chapters || []"
      :current-time="currentSeconds"
      @close="chapterPanelOpen = false"
      @seek="handleChapterSeek"
    />
    <video-sidebar
      v-else-if="control.isShowSidebar && props.isPlay"
      :user_sec_id="props.awemeInfo.author.sec_uid"
      :aweme_id="props.awemeInfo.aweme_id"
      :username="props.awemeInfo.author.nickname"
      :author_id="props.awemeInfo.author_user_id ?? ''"
      :currentAweme="props.awemeInfo"
      :relatedText="
        props.awemeInfo.suggest_words?.suggest_words[0]?.words[0]?.word ?? ''
      "
      @closeComments="closeComments"
    />
    <div class="video-blur">
      <img
        :src="props.awemeInfo.video.cover.url_list[0] ?? ''"
        :alt="props.awemeInfo.desc"
      />
    </div>
    <!-- 视频内右键菜单 -->
    <VideoContextMenu
      :aweme-info="props.awemeInfo"
      :visible="contextMenu.visible"
      :x="contextMenu.x"
      :y="contextMenu.y"
      @close="closeContextMenu"
      @comments="toggleComments(props.awemeInfo.aweme_id)"
    />
  </div>
</template>

<style lang="scss" scoped>
.swiper-player {
  border-radius: 16px;
  flex-grow: 1;
  height: 100%;
  opacity: 1;
  overflow: hidden;
  position: relative;
  transition: all 0.15s linear;
  width: 100%;
  min-width: 760px;
  display: flex;

  .videos-container {
    position: relative;
    width: 100%;
    height: 100%;
    z-index: 2;
    background-color: transparent;
    flex-grow: 1;
    flex-shrink: 1;
    min-width: 297px;
    display: inline-block;

    .slide-video {
      bottom: 0;
      overflow: hidden;
      position: absolute;
      top: 0;
      width: 100%;

      .swiper-paid-layer {
        position: absolute;
        inset: 0;
        z-index: 6;
        background-color: #0b0c12;
        background-size: cover;
        background-position: center;
        display: flex;
        align-items: center;
        justify-content: center;

        .swiper-paid-mask {
          position: absolute;
          inset: 0;
          background: rgba(0, 0, 0, 0.56);
          backdrop-filter: blur(2px);
        }

        .swiper-paid-content {
          position: relative;
          z-index: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          padding: 20px;
          max-width: 280px;

          .swiper-paid-lock {
            width: 58px;
            height: 58px;
            border-radius: 50%;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            background: rgba(255, 221, 153, 0.16);
            color: #ffdd99;
            border: 1px solid rgba(255, 221, 153, 0.35);
            margin-bottom: 14px;
          }

          .swiper-paid-title {
            color: #fff;
            font-size: 20px;
            font-weight: 600;
            line-height: 28px;
          }

          .swiper-paid-desc {
            margin-top: 8px;
            color: rgba(255, 255, 255, 0.72);
            font-size: 13px;
            line-height: 20px;
          }

          .swiper-paid-btn {
            margin-top: 18px;
            height: 38px;
            padding: 0 24px;
            border: 0;
            border-radius: 6px;
            background: #ffdd99;
            color: #703a17;
            font-size: 14px;
            font-weight: 600;
            font-family: inherit;
            cursor: pointer;

            &:hover {
              background: #ffe7b8;
            }
          }
        }
      }

    .recognize-float-btn {
      position: absolute;
      left: 16px;
      bottom: 64px;
      z-index: 15;
    }

    .close-btn {
      position: fixed;
      top: 20px;
      left: 20px;
      width: 64px;
      height: 64px;
      background-color: rgba(0, 0, 0, 0.18);
      border: 0.5px solid hsla(0, 0%, 100%, 0.15);
      border-radius: 32px;
      z-index: 100;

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
  }
}

  .video-blur {
    bottom: 0;
    left: 0;
    overflow: hidden;
    position: absolute;
    right: 0;
    top: 0;
    z-index: 0;
    transform: scale(1.2);

    img {
      filter: blur(60px);
      height: 100%;
      opacity: 0.8;
      -webkit-user-select: none;
      -ms-user-select: none;
      user-select: none;
      width: 100%;
    }
  }
}

@media screen and (min-width: 1440px) and (max-width: 2560px) {
  .videos-container {
    width: 71.4285714286%;
  }
}

@media screen and (min-width: 2560px) {
  .videos-container {
    width: calc(100% - 656px);
  }
}
</style>
