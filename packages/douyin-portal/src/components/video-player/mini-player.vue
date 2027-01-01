<script setup lang="ts">
import { computed } from 'vue'
import type { IPlayerOptions } from 'xgplayer'

interface MiniPlayerProps {
  url: string | string[]
  // 精选页首卡内嵌自动播放模式：静音自动播放，仅保留基础控制与稍后再看/小窗
  featured?: boolean
  isPlay?: boolean
  loop?: boolean
  awemeId?: string
  duration?: number
  previewTitle?: string
  authorName?: string
  coverUrl?: string
}

const props = withDefaults(defineProps<MiniPlayerProps>(), {
  featured: false,
  isPlay: true,
  loop: false,
  awemeId: '',
  duration: 0,
  previewTitle: '',
  authorName: '',
  coverUrl: ''
})

const emit = defineEmits<{
  error: []
}>()

// 卡片 hover / 直播流预览：只保留基础控制
const previewIgnores = [
  'fullscreen',
  'cssfullscreen',
  'playbackrate',
  'PlaybackPlugin',
  'miniWin',
  'watchLater',
  'automaticContinuous',
  'immersiveSwitch',
  'claritySwitch',
  'videoSetting',
  'chapterVideo'
]

// 精选首卡：隐藏其余插件，只展示底部播放/时间/音量/稍后再看/小窗
const featuredIgnores = [
  'fullscreen',
  'cssfullscreen',
  'playbackrate',
  'pip',
  'playNext',
  'definition',
  'download',
  'screenShot',
  'rotate',
  'miniScreen',
  'gapJump',
  'waitingTimeoutJump',
  'progresspreview',
  'start',
  'danmu',
  'douyinDanmaku',
  'playbackPlugin',
  'automaticContinuous',
  'immersiveSwitch',
  'claritySwitch',
  'videoSetting',
  'chapterVideo'
]

const playerOptions = computed<IPlayerOptions>(() =>
  props.featured
    ? {
        // 首卡默认静音自动播放
        autoplayMuted: true,
        closeVideoClick: true,
        ignores: featuredIgnores
      }
    : {
        // 其他卡片预览不默认静音
        autoplayMuted: false,
        ignores: previewIgnores
      }
)

// 播放器错误
const onError = () => {
  emit('error')
}
</script>

<template>
  <div class="mini-play" :class="{ 'mini-play--featured': props.featured }">
    <BasePlayer
      :url="props.url"
      :options="playerOptions"
      :isPlay="props.isPlay"
      :presetMuted="props.featured ? true : false"
      :loop="props.featured ? props.loop : true"
      :class="props.featured ? 'mini-video-featured' : 'mini-video'"
      :awemeId="props.awemeId"
      :duration="props.duration"
      :previewTitle="props.previewTitle"
      :authorName="props.authorName"
      :coverUrl="props.coverUrl"
      @error="onError"
      :mode="props.featured ? 'normal' : 'bottom'"
      :marginControls="false"
    />
    <!-- <video-process /> -->
  </div>
</template>

<style lang="scss" scoped>
.mini-play {
  position: relative;
  width: 100%;
  height: 100%;
  // bottom: 48px;
  // bottom: 60px;

  .xgplayer {
    overflow: unset;
  }

  // 精选页首卡控制栏：与抖音网页版首卡一致的底部控制栏
  &.mini-play--featured {
    :deep(.xgplayer) {
      width: 100%;
      height: 100%;
      overflow: hidden;
    }

    :deep(.xgplayer video) {
      object-fit: cover;
    }

    :deep(.xgplayer-controls) {
      display: block !important;
      opacity: 1 !important;
      visibility: visible !important;
      bottom: 0 !important;
      left: 0;
      right: 0;
      height: 40px;
      padding: 0;
      background: transparent !important;
      pointer-events: none;
    }

    :deep(.xg-center-grid) {
      position: static !important;
      top: auto !important;
      width: 0 !important;
      height: 0 !important;
      margin: 0 !important;
      padding: 0 !important;
      transform: none !important;
      z-index: auto !important;
    }

    :deep(.xg-inner-controls) {
      top: auto !important;
      bottom: 0 !important;
      height: 40px !important;
      min-height: 0 !important;
      margin: 0 !important;
      padding: 0 16px 8px !important;
      box-sizing: border-box !important;
      align-items: center !important;
      pointer-events: auto;
    }

    :deep(.xg-left-grid),
    :deep(.xg-right-grid) {
      height: 32px !important;
      margin: 0 !important;
      padding: 0 !important;
      align-items: center !important;
    }

    :deep(.xg-left-grid) {
      gap: 0 !important;
    }

    :deep(.xg-right-grid) {
      gap: 0 !important;
    }

    :deep(.xgplayer-progress) {
      position: absolute !important;
      left: 16px !important;
      right: 16px !important;
      top: auto !important;
      bottom: 48px !important;
      height: 2px !important;
      margin: 0 !important;
      padding: 0 !important;
      pointer-events: auto;
    }

    :deep(.xgplayer-progress .progress-list),
    :deep(.xgplayer-progress-outer) {
      height: 2px !important;
    }

    :deep(.xgplayer-progress-played) {
      background: #fff !important;
    }

    :deep(.xgplayer-progress-cache) {
      background: rgba(255, 255, 255, 0.4) !important;
    }

    :deep(.xgplayer-progress .progress-list) {
      background: rgba(255, 255, 255, 0.3) !important;
    }

    :deep(.xgplayer-progress-btn) {
      width: 12px !important;
      height: 12px !important;
      margin-left: -6px !important;
      top: 50% !important;
      transform: translateY(-50%) scale(1) !important;
      opacity: 0 !important;
      transition: opacity 0.15s ease !important;
    }

    &:hover :deep(.xgplayer-progress-btn) {
      opacity: 1 !important;
    }

    // 首卡控制栏常显，不随播放器 inactive 状态置灰
    :deep(.xgplayer.xgplayer-inactive) {
      .xg-left-grid .xgplayer-play,
      .xg-left-grid .xgplayer-time,
      .xg-right-grid xg-icon {
        opacity: 1 !important;
      }
    }

    :deep(.xgplayer-play) {
      width: 32px !important;
      height: 32px !important;
      margin: 0 !important;
      padding: 0 !important;
      opacity: 1 !important;
    }

    :deep(.xgplayer-play .xgplayer-icon) {
      width: 32px;
      height: 32px;
    }

    :deep(.xgplayer-play .xgplayer-icon svg) {
      width: 32px;
      height: 32px;
    }

    :deep(.xgplayer-time) {
      display: flex !important;
      align-items: center;
      margin: 0 0 0 4px !important;
      padding: 0 !important;
      height: 32px !important;
      min-height: 32px !important;
      line-height: 32px !important;
      font-size: 14px !important;
      color: rgba(255, 255, 255, 0.8) !important;
      opacity: 1 !important;
      white-space: nowrap;
    }

    :deep(.xgplayer-time .time-separator) {
      margin: 0 !important;
    }

    :deep(.xgplayer-time span) {
      color: rgba(255, 255, 255, 0.8) !important;
      font-size: 14px !important;
      line-height: 32px !important;
      height: 32px !important;
    }

    :deep(.xgplayer-watch-later),
    :deep(.xgplayer-mini-win),
    :deep(.xgplayer-volume) {
      width: 32px !important;
      height: 32px !important;
      margin: 0 !important;
      padding: 0 !important;
    }

    :deep(.xgplayer-watch-later .xgplayer-icon),
    :deep(.xgplayer-mini-win .xgplayer-player-icon),
    :deep(.xgplayer-mini-win .xgplayer-icon) {
      width: 32px !important;
      height: 32px !important;
    }

    :deep(.xgplayer-watch-later svg),
    :deep(.xgplayer-mini-win svg) {
      width: 32px !important;
      height: 32px !important;
      font-size: 32px !important;
    }

    :deep(.xgplayer-volume .xgplayer-icon) {
      width: 32px !important;
      height: 32px !important;
    }

    :deep(.xgplayer-volume .xgplayer-icon svg) {
      width: 32px !important;
      height: 32px !important;
      font-size: 32px !important;
    }
  }
}
</style>

<style lang="scss">
.mini-video {
  background: transparent;
  .xgplayer-controls {
    background: transparent;
  }

  .xg-left-grid {
    margin-left: 0;
  }

  .xg-right-grid {
    margin-right: 0;
  }

  .xg-left-grid,
  .xg-right-grid {
    bottom: 2px !important;
    /* z-index: -1; */
  }

  .xg-inner-controls {
    height: 32px !important;
  }

  .xgplayer-progress-bottom {
    .xgplayer-progress-btn:before {
      width: 20px;
      height: 20px;
    }
    .xgplayer-progress-outer {
      top: 10px;
    }
  }
  .xgplayer-time {
    font-size: 12px;
  }
}
</style>
