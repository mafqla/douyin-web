<script setup lang="ts">
import { computed } from 'vue'
import TitleBox from './title-box.vue'
import DiscoverVideo from './discover-video.vue'
import miniPlayer from '@/components/video-player/mini-player.vue'
import { getLiveStreamUrls } from '@/utils/live-stream'

interface WaterfallItemProps {
  videoId: string
  videoImg: string
  videoUrl: string | string[]
  videoTime?: number
  videoUploadtime?: number
  videoLike?: number
  // 是否收藏（0: 未收藏, 1: 已收藏）
  videoCollect?: number
  videoTitle?: string
  videoAuthor?: string
  // 是否关注作者（0: 未关注, 1: 已关注）
  videoIsFellow?: number
  // 视频类型，68为图集，101为直播
  awemeType?: number
  // 是否为实况照片
  isLivePhoto?: number
  isLoading?: boolean
  // 直播间信息
  cellRoom?: Record<string, any> | null
  // 作者头像
  authorAvatar?: string
  // 作者 ID
  authorId?: string
  // 大屏首卡：内嵌自动播放视频
  featured?: boolean
  featuredActive?: boolean
}

const props = withDefaults(defineProps<WaterfallItemProps>(), {
  videoId: '',
  videoImg: '',
  videoUrl: '',
  videoTime: 0,
  videoUploadtime: 0,
  videoLike: 0,
  videoCollect: 0,
  videoTitle: '',
  videoAuthor: '',
  videoIsFellow: 0,
  awemeType: 0,
  isLivePhoto: 0,
  isLoading: false,
  cellRoom: null,
  authorAvatar: '',
  authorId: '',
  featured: false,
  featuredActive: true
})

const emit = defineEmits<{
  (e: 'click', videoId: string): void
}>()

// 是否为直播
const isLive = computed(() => props.awemeType === 101 && !!props.cellRoom)

// 是否为图文（图集）
const isImageGallery = computed(
  () => props.awemeType === 68 && props.isLivePhoto !== 1
)

const hasVideoUrl = computed(() =>
  Array.isArray(props.videoUrl)
    ? props.videoUrl.length > 0
    : Boolean(props.videoUrl)
)

// 大屏首卡且为普通视频：使用内嵌自动播放播放器
const isFeaturedVideo = computed(
  () =>
    props.featured &&
    !isLive.value &&
    !isImageGallery.value &&
    hasVideoUrl.value &&
    !props.isLoading
)

const featuredUploadDate = computed(() => {
  const raw = Number(props.videoUploadtime) || 0
  if (!raw) return ''
  const ms = raw < 1e12 ? raw * 1000 : raw
  const date = new Date(ms)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`
})

// 首卡内播放器控件区域不触发打开弹框
const isFeaturedControlTarget = (target: EventTarget | null) => {
  const el = target as HTMLElement | null
  return Boolean(
    el?.closest?.(
      '.xgplayer-controls, .xgplayer-progress, .douyin-mini-overlay, .douyin-mini-ui'
    )
  )
}

const handleFeaturedClick = (event: MouseEvent) => {
  if (isFeaturedControlTarget(event.target)) return
  event.preventDefault()
  emit('click', props.videoId)
}

const handleFeaturedKeydown = (event: KeyboardEvent) => {
  if (event.target !== event.currentTarget) return
  event.preventDefault()
  emit('click', props.videoId)
}

// 直播间信息（从 cellRoom.rawdata 解析）
const liveRoomInfo = computed(() => {
  if (!props.cellRoom?.rawdata) return null
  try {
    return JSON.parse(props.cellRoom.rawdata)
  } catch {
    return null
  }
})

// 直播封面
const liveCover = computed(() => {
  return liveRoomInfo.value?.cover?.url_list?.[0] || props.videoImg
})

// 直播流地址（优先使用 HLS，兼容性更好）
const liveStreamUrls = computed(() => {
  const streamUrl = liveRoomInfo.value?.stream_url
  return getLiveStreamUrls(streamUrl)
})

// 直播观看人数
const liveViewCount = computed(() => {
  const stats = liveRoomInfo.value?.room_view_stats
  return stats?.display_short || stats?.display_value || ''
})

// 直播标题
const liveTitle = computed(() => {
  return liveRoomInfo.value?.title || props.videoTitle
})

// 主播头像
const anchorAvatar = computed(() => {
  return (
    liveRoomInfo.value?.owner?.avatar_thumb?.url_list?.[0] || props.authorAvatar
  )
})

// 主播昵称
const anchorNickname = computed(() => {
  return liveRoomInfo.value?.owner?.nickname || props.videoAuthor
})

// 根据类型生成链接
const videoLink = computed(() => {
  if (isLive.value) {
    return `/live/${props.videoId}`
  }
  const isImageGallery = props.awemeType === 68 && props.isLivePhoto !== 1
  return isImageGallery ? `/note/${props.videoId}` : `/video/${props.videoId}`
})

// 处理点击事件
const handleClick = (event: MouseEvent) => {
  event.preventDefault()
  // 直播时跳转到直播页面，不打开 modal
  if (isLive.value) {
    window.location.href = videoLink.value
    return
  }
  emit('click', props.videoId)
}
</script>
<template>
  <div class="waterfall-item" :class="{ 'is-featured': isFeaturedVideo }">
    <dy-skeleton
      animated
      :loading="isLoading"
      :class="{ 'discover-item-skeleton': isLoading }"
    >
      <template #template>
        <div class="skeleton-content">
          <div class="skeleton-logo">
            <svg-icon class="icon" icon="loading-logo" />
          </div>

          <div class="skeleton-bottom">
            <dy-skeleton-item variant="h3" style="width: 40%" />
            <dy-skeleton-item variant="h3" style="width: 100%" />
          </div>
        </div>
      </template>
      <template #default>
        <!-- 大屏首卡：内嵌视频自动播放 + 底部信息与控制栏；点击视频区域打开弹框 -->
        <div
          v-if="isFeaturedVideo"
          class="waterfall-videoCardContainer featured-card"
          role="link"
          tabindex="0"
          @click="handleFeaturedClick"
          @keydown.enter="handleFeaturedKeydown"
        >
          <div class="featured-player-shell">
            <img
              v-if="props.videoImg"
              class="featured-cover"
              :src="props.videoImg"
              alt=""
            />
            <miniPlayer
              class="featured-player"
              :featured="true"
              :url="props.videoUrl"
              :isPlay="props.featuredActive"
              :awemeId="props.videoId"
              :duration="props.videoTime"
              :previewTitle="props.videoTitle"
              :authorName="props.videoAuthor"
              :coverUrl="props.videoImg"
            />
            <div class="featured-info-mask"></div>
            <div class="featured-info">
              <div class="featured-info-author-row">
                <span class="featured-info-author">@{{ props.videoAuthor }}</span>
                <span v-if="featuredUploadDate" class="featured-info-date">
                  · {{ featuredUploadDate }}
                </span>
              </div>
              <div class="featured-info-desc">{{ props.videoTitle }}</div>
            </div>
          </div>
        </div>
        <a
          v-else
          :href="videoLink"
          class="waterfall-videoCardContainer"
          @click="handleClick"
        >
          <div class="item-content">
            <discover-video
              :img="isLive ? liveCover : props.videoImg"
              :videoTime="props.videoTime"
              :like="props.videoLike"
              :videoUrl="props.videoUrl"
              :isLive="isLive"
              :liveStreamUrls="liveStreamUrls"
              :liveViewCount="liveViewCount"
              :anchorAvatar="anchorAvatar"
            />
            <title-box
              :author="isLive ? anchorNickname : props.videoAuthor"
              :authorId="props.authorId"
              :title="isLive ? liveTitle : props.videoTitle"
              :time="props.videoUploadtime"
              :fellow="props.videoIsFellow"
              :collect="props.videoCollect"
              :isLive="isLive"
            />
          </div>
        </a>
      </template>
    </dy-skeleton>
  </div>
</template>

<style lang="scss" scoped>
.waterfall-item {
  min-width: 310px;
  &.is-featured {
    height: 100%;

    :deep(.dy-skeleton) {
      height: 100%;
    }
  }

  .featured-card {
    width: 100%;
    height: 100%;
    border-radius: 12px;
    background: #000;

    .featured-player-shell {
      position: relative;
      width: 100%;
      height: 100%;
      min-height: 0;
      flex: 1;
      overflow: hidden;
      border-radius: 12px;
      background: #000;
    }

    .featured-cover {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      pointer-events: none;
      z-index: 0;
    }

    .featured-player {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      z-index: 1;
    }

    .featured-info-mask {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      height: 160px;
      z-index: 2;
      pointer-events: none;
      background: linear-gradient(
        360deg,
        rgba(0, 0, 0, 0.4) 0%,
        rgba(0, 0, 0, 0) 100%
      );
    }

    .featured-info {
      position: absolute;
      left: 0;
      bottom: 60px;
      z-index: 3;
      max-width: 36%;
      padding: 0 16px;
      box-sizing: border-box;
      color: #fff;
      text-shadow: 0.5px 0.5px 1px rgba(0, 0, 0, 0.7);
      pointer-events: auto;
    }

    .featured-info-author-row {
      display: flex;
      align-items: baseline;
      min-width: 0;
      margin-bottom: 2px;
      white-space: nowrap;
    }

    .featured-info-author {
      font-size: 18px;
      line-height: 26px;
      font-weight: 500;
      color: #fff;
      overflow: hidden;
      text-overflow: ellipsis;
      flex-shrink: 0;
      max-width: 100%;
    }

    .featured-info-date {
      font-size: 14px;
      line-height: 22px;
      font-weight: 400;
      color: #fff;
      margin-left: 1px;
      flex-shrink: 0;
    }

    .featured-info-desc {
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      overflow: hidden;
      text-overflow: ellipsis;
      word-break: break-word;
      font-size: 14px;
      line-height: 22px;
      font-weight: 400;
      color: #fff;
    }
  }
  .waterfall-videoCardContainer {
    // border: 0.5px solid var(--color-line-l3);
    // box-shadow: 0 0 0.5px 0 var(--color-secondary-default);
    // border-radius: 12px;
    flex-direction: column;
    transition-property: transform, box-shadow;
    transition-duration: 0.35s;
    display: flex;
    position: relative;
    overflow: hidden;
    cursor: pointer;

    .item-content {
      display: flex;
      flex-direction: column;

      &:hover {
        box-shadow: 0 0 24px rgba(0, 0, 0, 0.1);
      }
    }
  }
}

.discover-item-skeleton {
  background: var(--color-bg-b1);
  border-radius: 6px;
  display: flex;
  flex-direction: column;

  .skeleton-content {
    padding: 16px;

    .skeleton-logo {
      display: flex;
      justify-content: center;
      align-items: center;
      // padding-bottom: 16px;
      padding-top: 60px;
    }

    .skeleton-bottom {
      padding-top: 20px;
      padding-top: 96px;
    }
  }
}

.icon {
  width: 105px;
  height: 120px;
  // color: var(--color-bg-b2);
}
</style>
