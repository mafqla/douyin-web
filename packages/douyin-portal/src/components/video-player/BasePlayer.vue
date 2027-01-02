<script setup lang="ts">
import startPlayIcon from '@/assets/videos-player-icon/all-play.svg'
import cssFullScreenIcon from '@/assets/videos-player-icon/xg-pagefull.svg'
import exitCssFullScreenIcon from '@/assets/videos-player-icon/xg-exit-pagefull.svg'
import fullscreenExitIcon from '@/assets/videos-player-icon/xg-exit-fullscreen.svg'
import fullscreenIcon from '@/assets/videos-player-icon/xg-get-fullscreen.svg'
import pauseIcon from '@/assets/videos-player-icon/pause.svg'
import playIcon from '@/assets/videos-player-icon/play.svg'
import volumeMuteIcon from '@/assets/videos-player-icon/xg-volume-mute.svg'
import volumeSmallIcon from '@/assets/videos-player-icon/xg-volume-small.svg'
import volumeIcon from '@/assets/videos-player-icon/xg-volume.svg'
import { playerSettingStore } from '@/stores/playerSetting'
import { settingStore } from '@/stores/setting'
import { v4 as uuidv4 } from 'uuid'
import { onBeforeUnmount, onMounted, ref, toRef, watch } from 'vue'
import Player, { Danmu, Events, type IPlayerOptions } from 'xgplayer'
import 'xgplayer/dist/index.min.css'
import 'xgplayer/es/plugins/playNext/index.css'
import automaticContinuous from './plugin/automatic-continuous/automaticContinuous'
import ChapterVideo from './plugin/chapter-video/chapterVideo'
import ClaritySwitch from './plugin/clarity-switch/claritySwitch'
import DouyinDanmaku from './plugin/danmaku'
import immersiveSwitch from './plugin/immersive-switch/immersiveSwitch'
import loopPlayback from './plugin/loop-playback/loopPlayback'
import LiveGiftSetting from './plugin/live-gift-setting'
import LiveRecord from './plugin/live-record/liveRecord'
import LiveRotate from './plugin/live-rotate'
import miniWin from './plugin/mini-win/miniWin'
import PlaybackPlugin from './plugin/playback-setting/playbackPlugin'
import VideoSetting from './plugin/video-setting/videoSetting'
import watchLater from './plugin/watch-later/watchLater'

import type { BitRate } from '@/api/types/common/video'
import type { IVideoChapterInfo } from '@/utils/videoChapter'
import { buildVideoSources } from '@/utils/videoSource'
import { ClearKeyMseDriver, type ClearKeyDrmConfig } from '@/utils/clearKeyMse'
import { Toast } from '@/components/ui/toast'
import {
  registerActivePlayer,
  unregisterActivePlayer,
  type ActivePlayerController
} from '@/utils/activePlayer'
import {
  isCssFullscreen,
  applyCssFullscreenLayout,
  applyFullscreenLayout
} from '@/utils/cssFullscreen'

interface PlayerProps {
  url: string | string[]
  thumbnail?: {
    img_urls?: string[] // 雪碧图url列表
    pic_num?: number // 预览图总帧数
    row?: number // 每张雪碧图包含的预览图行数
    col?: number // 每张雪碧图包含的预览图列数
    height?: number // 预览图每一帧的高度（单位：px）
    width?: number // 预览图每一帧的宽度（单位：px）
  }
  bitRates?: BitRate[] // 视频清晰度列表
  options?: IPlayerOptions
  isPlay?: boolean
  autoHide?: boolean
  mode?: string
  marginControls?: boolean
  loop?: boolean
  loopControl?: boolean
  loopMode?: 'order' | 'reverse' | 'loop'
  awemeId?: string
  duration?: number
  previewTitle?: string
  authorName?: string
  coverUrl?: string
  audioUrl?: string
  roomMode?: boolean
  hasNext?: boolean
  clearKey?: ClearKeyDrmConfig | null
  chapterInfo?: IVideoChapterInfo | null
  // 指定初始化时的静音状态（true 静音 / false 非静音）；不传则沿用已保存的全局设置
  presetMuted?: boolean | null
}
const props = withDefaults(defineProps<PlayerProps>(), {
  url: '',
  isPlay: false,
  autoHide: false,
  mode: 'normal',
  marginControls: true,
  loop: false,
  loopControl: false,
  awemeId: '',
  duration: 0,
  previewTitle: '',
  authorName: '',
  coverUrl: '',
  audioUrl: '',
  roomMode: false,
  hasNext: false,
  clearKey: null,
  chapterInfo: null,
  presetMuted: null
})
// const player = ref<any>(null)
const uniqueId = uuidv4()
const playerId = ref(`xgplayer-${uniqueId}`)
const isShowSwitchControl = toRef(settingStore(), 'isShowSwitchControl')
/**
 * 按优先级整理后的播放地址列表：
 * aweme/v1/play 地址 -> 它的备用线路/域名 -> 签名 CDN 地址
 * 播放器先使用第一个，出错后依次切换到后面的地址
 */
const sources = computed<string[]>(() =>
  buildVideoSources(
    Array.isArray(props.url) ? props.url : [props.url as string]
  )
)

const isPlay = computed(() => {
  return props.isPlay
})
const loop = computed(() => {
  return props.loop
})
const previewTitle = computed(() =>
  String(props.previewTitle || '')
    .replace(/\s+/g, ' ')
    .trim()
)
const playerSetting = playerSettingStore()
// 滑块容器（推荐流 / 弹窗播放器才有；注意 setup 阶段 DOM 可能还没挂载，需在事件触发时再查询）
const getSlideList = () => document.getElementById('slidelist')
const playerIgnores = [
  ...(((props.options?.ignores as string[] | undefined) ?? []) as string[]),
  ...(props.loopControl ? ['automaticContinuous'] : [])
]
const isPluginIgnored = (name: string) => playerIgnores.includes(name)
// 加密长视频（CENC）使用 ClearKey + MSE 播放，避免原生 <video> 报解码错误
const isClearKeyMode = Boolean(props.clearKey?.kidHex && props.clearKey?.keyHex)
let drmMediaSource: MediaSource | null = null
let drmBlobUrl = ''
let drmDriver: ClearKeyMseDriver | null = null
if (
  isClearKeyMode &&
  typeof window !== 'undefined' &&
  typeof MediaSource !== 'undefined'
) {
  drmMediaSource = new MediaSource()
  drmBlobUrl = URL.createObjectURL(drmMediaSource)
}
const playerOptions = ref<IPlayerOptions>({
  ...props.options,
  ignores: playerIgnores,
  id: `xgplayer-${uniqueId}`,
  url: drmBlobUrl || sources.value[0] || '',
  width: '100%',
  height: '100%',
  playsinline: true,
  autoplay: isPlay.value,
  loop: loop.value,

  lang: 'zh-cn',
  enter: {
    innerHtml: `
      <div class="xg-douyin-loading"></div>`
  },
  volume: {
    default: playerSetting.volume,
    showValueLabel: true
  },
  // autoplayMuted: true,
  inactive: 2000,
  closeFocusVideoFocus: false,
  closePauseVideoFocus: true,
  closePlayerVideoBlur: true,
  closeVideoDblclick: true,
  // @ts-expect-error xgplayer 运行时支持 seekStep 配置，但类型声明仅包含 boolean
  keyShortcut: {
    seekStep: 0 // 禁用左右方向键快进/后退
  },
  allowSeekPlayed: true,
  allowPlayAfterEnded: true,
  allowSeekAfterEnded: true,
  enableContextmenu: false,
  marginControls: props.marginControls,
  controls: {
    // 直播间控制栏仅在鼠标触碰/移动时显示，静止后自动隐藏
    autoHide: props.roomMode ? true : props.autoHide,
    initShow: props.roomMode ? false : true,
    mode: props.mode
  },
  dynamicBg: {
    disable: false,
    mode: 'firstframe',
    filter: 'blur(60px)'
  },
  MiniScreen: {
    disableDrag: true
  },
  miniWin: {
    width: 480,
    height: 270,
    authorName: props.authorName,
    desc: previewTitle.value,
    coverUrl: props.coverUrl
  },
  immersiveState: false,
  automatic: false,
  thumbnail: {
    urls: props.thumbnail?.img_urls ?? [], // 雪碧图url列表
    pic_num: props.thumbnail?.pic_num ?? 120, // 预览图总帧数
    row: props.thumbnail?.row ?? 5, // 每张雪碧图包含的预览图行数
    col: props.thumbnail?.col ?? 5, // 每张雪碧图包含的预览图列数
    height: props.thumbnail?.height, // 预览图每一帧的高度（单位：px）
    width: props.thumbnail?.width // 预览图每一帧的宽度（单位：px）
  },
  progresspreview: {
    width: 240,
    height: 136,
    defaultText: previewTitle.value
  },
  icons: {
    startPlay: startPlayIcon,
    // startPause: startPause,
    startPause: startPlayIcon,
    play: playIcon,
    pause: pauseIcon,
    fullscreen: fullscreenIcon,
    exitFullscreen: fullscreenExitIcon,
    volumeLarge: volumeIcon,
    volumeMuted: volumeMuteIcon,
    volumeSmall: volumeSmallIcon,
    fullscreenExit: fullscreenExitIcon,
    cssFullscreen: cssFullScreenIcon,
    exitCssFullscreen: exitCssFullScreenIcon,
    loadingIcon: `<div class="loading-content">
      <div class="loading-content-img"></div>
    </div>`
  },
  cssfullscreen: document.querySelector('.slide-list') as HTMLElement,
  fullscreenTarget: document.querySelector('.slide-list') as HTMLElement,
  // 清晰度切换插件配置（直播场景透传直播清晰度列表，不读写普通视频清晰度设置）
  claritySwitch: {
    ...(((props.options as any)?.claritySwitch || {}) as Record<string, any>),
    ...(props.bitRates?.length ? { bitRates: props.bitRates } : {})
  },
  // 播放模式插件配置（短剧弹框等可指定初始模式）
  loopPlayback: {
    ...(((props.options as any)?.loopPlayback || {}) as Record<string, any>),
    ...(props.loopMode ? { initialMode: props.loopMode } : {})
  },
  // 视频章节要点插件配置（仅有章节数据时注册插件）
  chapterVideo: {
    chapters: props.chapterInfo?.chapters ?? [],
    abstract: props.chapterInfo?.abstract ?? '',
    durationMs: props.duration || 0
  },
  // 内置弹幕引擎只负责渲染滚动弹幕，开关/输入/设置界面由 douyinDanmaku 插件接管
  danmu: {
    closeDefaultBtn: true,
    panel: false,
    defaultOff: true,
    defaultOpen: false,
    fontSize: 22,
    opacity: 1,
    area: { start: 0, end: 1 },
    mouseControl: true,
    mouseControlPause: false
  },
  douyinDanmaku: props.roomMode
    ? {
        live: true,
        position: 'controlsRight',
        index: 5,
        className: 'xgplayer-live-danmaku-setting'
      }
    : {
        awemeId: props.awemeId,
        duration: props.duration
      },
  // 使用 xgplayer 内置 PlayNext 图标，位置/尺寸与播放键保持一致
  playNext: {
    urlList: props.hasNext ? ['next'] : []
  },
  plugins: [
    ...(props.roomMode
      ? [DouyinDanmaku, LiveGiftSetting, LiveRotate, LiveRecord, miniWin, ClaritySwitch]
      : [
          Danmu,
          DouyinDanmaku,
          PlaybackPlugin,
          miniWin,
          watchLater,
          ...(isPluginIgnored('videoSetting') ? [] : [VideoSetting]),
          ...(props.chapterInfo?.chapters?.length &&
          !isPluginIgnored('chapterVideo')
            ? [ChapterVideo]
            : []),
          ...(props.loopControl ? [loopPlayback] : [automaticContinuous]),
          immersiveSwitch,
          ClaritySwitch
        ]),
    // 合并传入的额外插件
    ...(props.options?.plugins || [])
  ]
})

let xgPlayer: Player | null = null
let isDestroyed = false
let isUpdatingFromPlayer = false // 防止音量循环更新
let retryCount = 0 // 连续切换备用地址的次数，用于延长重试间隔
let isSwitchingSource = false // 正在切换备用地址，忽略期间的错误事件
let retryTimer: ReturnType<typeof setTimeout> | null = null
// 部分长视频接口把视频轨和音频轨分开返回，音频由独立 Audio 元素跟随播放器同步
let audioPlayer: HTMLAudioElement | null = null
let fullscreenTipRoot: HTMLElement | null = null
let fullscreenTipPressHandler: ((event: Event) => void) | null = null
let fullscreenTipTimer: number | null = null

const syncFullscreenTipText = () => {
  if (!xgPlayer) return
  const root =
    ((xgPlayer as any).root as HTMLElement | undefined) ||
    document.getElementById(playerId.value)
  if (!root) return
  const cssTip = root.querySelector(
    '.xgplayer-cssfullscreen .xg-tips span'
  ) as HTMLElement | null
  if (cssTip) {
    cssTip.textContent = (xgPlayer as any).isCssfullScreen
      ? '退出网页全屏'
      : '网页全屏'
  }
  const fsTip = root.querySelector(
    '.xgplayer-fullscreen .xg-tips span'
  ) as HTMLElement | null
  if (fsTip) {
    fsTip.textContent = (xgPlayer as any).isFullscreen ? '退出全屏' : '全屏'
  }
}

const setupFullscreenTips = () => {
  if (!xgPlayer) return
  const i18nKeys = (xgPlayer as any).i18nKeys
  if (i18nKeys) {
    i18nKeys.CSSFULLSCREEN_TIPS = '网页全屏'
    i18nKeys.EXITCSSFULLSCREEN_TIPS = '退出网页全屏'
    i18nKeys.FULLSCREEN_TIPS = '全屏'
    i18nKeys.EXITFULLSCREEN_TIPS = '退出全屏'
  }
  const cssPlugin = xgPlayer.getPlugin('cssFullscreen') as any
  if (cssPlugin?.i18nKeys) {
    cssPlugin.i18nKeys.CSSFULLSCREEN_TIPS = '网页全屏'
    cssPlugin.i18nKeys.EXITCSSFULLSCREEN_TIPS = '退出网页全屏'
  }
  const fsPlugin = xgPlayer.getPlugin('fullscreen') as any
  if (fsPlugin?.i18nKeys) {
    fsPlugin.i18nKeys.FULLSCREEN_TIPS = '全屏'
    fsPlugin.i18nKeys.EXITFULLSCREEN_TIPS = '退出全屏'
  }
  const root =
    ((xgPlayer as any).root as HTMLElement | undefined) ||
    document.getElementById(playerId.value)
  if (!root) return
  syncFullscreenTipText()
  fullscreenTipRoot = root
  fullscreenTipPressHandler = (event: Event) => {
    const target = event.target as HTMLElement | null
    const icon = target?.closest(
      '.xgplayer-fullscreen, .xgplayer-cssfullscreen'
    ) as HTMLElement | null
    if (!icon) return
    root
      .querySelectorAll('xg-icon.douyin-tip-show')
      .forEach((el) => el.classList.remove('douyin-tip-show'))
    icon.classList.add('douyin-tip-show')
    if (fullscreenTipTimer) window.clearTimeout(fullscreenTipTimer)
    fullscreenTipTimer = window.setTimeout(() => {
      icon.classList.remove('douyin-tip-show')
      fullscreenTipTimer = null
    }, 1500)
    window.setTimeout(syncFullscreenTipText, 0)
  }
  root.addEventListener('pointerdown', fullscreenTipPressHandler, true)
}

const clearRetryTimer = () => {
  if (retryTimer) {
    clearTimeout(retryTimer)
    retryTimer = null
  }
}

/**
 * 可尝试的播放地址：当前清晰度的地址优先，其次是默认清晰度的地址
 */
const getCandidateSources = (): string[] => {
  const clarityPlugin = xgPlayer?.getPlugin('claritySwitch') as
    | { getSourceList?: () => string[] }
    | undefined
  const claritySources = clarityPlugin?.getSourceList?.() ?? []
  return Array.from(new Set([...claritySources, ...sources.value]))
}

/**
 * 播放出错时切换到下一个备用地址
 * 抖音播放接口有频率限制，403 多为临时限流，因此越往后等待越久再重试
 */
const switchToNextSource = () => {
  if (isDestroyed || !xgPlayer) return
  const candidates = getCandidateSources()
  const currentSource = (xgPlayer as any).src as string
  const currentIndex = candidates.indexOf(currentSource)
  const nextSource =
    currentIndex >= 0 ? candidates[currentIndex + 1] : candidates[0]
  if (!nextSource || nextSource === currentSource) {
    emit('error')
    return
  }

  retryCount += 1
  const lastTime = xgPlayer.currentTime || 0
  const shouldPlay = props.isPlay || !xgPlayer.paused
  isSwitchingSource = true

  // 新地址的数据加载出来后，恢复到之前的播放位置
  const restorePlayback = () => {
    xgPlayer?.off(Events.LOADED_DATA, restorePlayback)
    if (isDestroyed || !xgPlayer) return
    if (lastTime > 0) {
      xgPlayer.currentTime = Math.min(
        lastTime,
        Number.isFinite(xgPlayer.duration) ? xgPlayer.duration : lastTime
      )
    }
    isSwitchingSource = false
    retryCount = 0
    if (shouldPlay) {
      xgPlayer.play().catch(() => {})
    }
  }
  xgPlayer.on(Events.LOADED_DATA, restorePlayback)
  ;(xgPlayer as any).src = nextSource
}

const handleSourceError = () => {
  if (isDestroyed || isSwitchingSource) return
  if (isClearKeyMode) {
    emit('error')
    return
  }
  clearRetryTimer()
  retryTimer = setTimeout(switchToNextSource, 600 * (retryCount + 1))
}
const initPlayer = () => {
  xgPlayer = new Player(playerOptions.value)
  if (xgPlayer) {
    setupFullscreenTips()
    if (props.presetMuted === true) {
      xgPlayer.muted = true
    } else if (props.presetMuted === false) {
      // 精选页非首卡预览独立设置默认非静音，不沿用全局静音状态
      xgPlayer.muted = false
    } else if (playerSetting.muted) {
      // 恢复保存的静音状态
      xgPlayer.muted = true
    }
  }
  if (isClearKeyMode && drmMediaSource && xgPlayer && props.clearKey) {
    const videoElement = (xgPlayer as any).media as HTMLVideoElement
    const drmAudioUrls = (
      props.clearKey.audioUrls?.length
        ? props.clearKey.audioUrls
        : props.clearKey.audioUrl
          ? [props.clearKey.audioUrl]
          : props.audioUrl
            ? [props.audioUrl]
            : []
    ).filter(Boolean)
    drmDriver = new ClearKeyMseDriver({
      mediaSource: drmMediaSource,
      video: videoElement,
      videoUrls: sources.value.length ? sources.value : [],
      audioUrls: drmAudioUrls,
      kidHex: props.clearKey.kidHex,
      keyHex: props.clearKey.keyHex,
      duration: props.clearKey.duration,
      onError: (error) => {
        console.warn('[BasePlayer] ClearKey MSE 播放失败:', error)
        if (!isDestroyed) emit('error')
      }
    })
    drmDriver.start().catch((error) => {
      console.warn('[BasePlayer] ClearKey MSE 启动失败:', error)
      if (!isDestroyed) emit('error')
    })
  }
}

const syncAudioVolume = () => {
  if (!audioPlayer || !xgPlayer) return
  audioPlayer.volume = xgPlayer.volume
  audioPlayer.muted = xgPlayer.muted
}

const setupAudioSync = () => {
  if (!xgPlayer || !props.audioUrl || isClearKeyMode) return
  audioPlayer = new Audio(props.audioUrl)
  audioPlayer.preload = 'auto'
  const player = xgPlayer
  const audio = audioPlayer

  player.on(Events.PLAY, () => {
    syncAudioVolume()
    audio.playbackRate = player.playbackRate || 1
    if (Number.isFinite(player.currentTime) && Math.abs(audio.currentTime - player.currentTime) > 0.3) {
      audio.currentTime = player.currentTime
    }
    audio.play().catch(() => {})
  })
  player.on(Events.PAUSE, () => {
    audio.pause()
  })
  player.on(Events.ENDED, () => {
    audio.pause()
  })
  player.on(Events.SEEKING, () => {
    audio.pause()
  })
  player.on(Events.SEEKED, () => {
    if (Number.isFinite(player.currentTime)) audio.currentTime = player.currentTime
    if (!player.paused) {
      audio.playbackRate = player.playbackRate || 1
      audio.play().catch(() => {})
    }
  })
  player.on(Events.TIME_UPDATE, () => {
    if (audio.paused || !Number.isFinite(player.currentTime)) return
    if (Math.abs(audio.currentTime - player.currentTime) > 0.35) {
      audio.currentTime = player.currentTime
    }
  })
  player.on(Events.VOLUME_CHANGE, syncAudioVolume)
}

const play = () => {
  xgPlayer?.play()
}

const pause = () => {
  xgPlayer?.pause()
}

const seek = (seconds: number) => {
  if (!xgPlayer || isDestroyed) return
  const duration = Number.isFinite(xgPlayer.duration) ? xgPlayer.duration : 0
  const target = Math.max(0, Number(seconds) || 0)
  const nextTime = duration > 0 ? Math.min(target, duration) : target
  xgPlayer.currentTime = nextTime
  emit('timeupdate', Number(xgPlayer.currentTime) || nextTime)
}

const getCurrentTime = () => {
  if (!xgPlayer || isDestroyed) return 0
  return Number(xgPlayer.currentTime) || 0
}

defineExpose({
  play,
  pause,
  seek,
  getCurrentTime
})

/**
 * 当前播放器控制器：供全局快捷键（空格暂停、Y 网页内全屏、H 全屏、
 * ←→ 快进快退、Shift± 音量、L 稍后再看）操作正在播放的视频
 */
const activeToken = {}
const activePlayerController: ActivePlayerController = {
  togglePlay: () => {
    if (!xgPlayer || isDestroyed) return
    if (xgPlayer.paused) {
      xgPlayer.play().catch(() => {})
    } else {
      xgPlayer.pause()
    }
  },
  pause: () => {
    if (!xgPlayer || isDestroyed) return
    if (!xgPlayer.paused) {
      xgPlayer.pause()
    }
  },
  seekBy: (seconds: number) => {
    if (!xgPlayer || isDestroyed) return
    const duration = Number.isFinite(xgPlayer.duration) ? xgPlayer.duration : 0
    const target = Math.max(0, xgPlayer.currentTime + seconds)
    xgPlayer.currentTime = duration > 0 ? Math.min(target, duration) : target
  },
  adjustVolume: (delta: number) => {
    if (!xgPlayer || isDestroyed) return
    if (xgPlayer.muted && delta > 0) {
      xgPlayer.muted = false
    }
    const next = Math.max(0, Math.min(1, xgPlayer.volume + delta))
    xgPlayer.volume = next
    playerSetting.setVolume(next)
  },
  toggleCssFullscreen: () => {
    if (!xgPlayer || isDestroyed) return
    const player = xgPlayer as any
    if (player.isCssfullScreen) {
      player.exitCssFullscreen()
    } else {
      player.getCssFullscreen()
    }
  },
  toggleFullscreen: () => {
    if (!xgPlayer || isDestroyed) return
    const player = xgPlayer as any
    if (player.isFullscreen) {
      player.exitFullscreen()
    } else {
      Promise.resolve(player.getFullscreen()).catch(() => {})
    }
  },
  exitFullscreen: () => {
    if (!xgPlayer || isDestroyed) return false
    const player = xgPlayer as any
    if (player.isCssfullScreen) {
      player.exitCssFullscreen()
      return true
    }
    if (player.isFullscreen) {
      player.exitFullscreen()
      return true
    }
    return false
  },
  triggerWatchLater: () => {
    if (!xgPlayer || isDestroyed) return
    const plugin = xgPlayer.getPlugin('watchLater') as any
    plugin?.onClick?.()
  },
  toggleMiniWin: () => {
    if (!xgPlayer || isDestroyed) return
    const plugin = xgPlayer.getPlugin('miniWin') as any
    plugin?.toggleMiniWin?.()
  },
  toggleDanmaku: () => {
    if (!xgPlayer || isDestroyed) return
    const root = (xgPlayer as any).root as HTMLElement | undefined
    const toggle = root?.querySelector(
      '.douyin-danmaku-bar .douyin-danmaku-toggle'
    ) as HTMLButtonElement | null
    toggle?.click()
  }
}

onMounted(() => {
  initPlayer()
  if (!xgPlayer) return
  setupAudioSync()
  // 当前视频激活时注册为"当前播放器"，供全局快捷键操作
  if (props.isPlay) {
    ;(xgPlayer.getPlugin('miniWin') as any)?.adoptSharedMiniSession?.()
    registerActivePlayer(activeToken, activePlayerController)
    // 挂载时如果正处于网页内全屏，同样继承该状态
    if (getSlideList() && isCssFullscreen.value) {
      ;(xgPlayer as any).getCssFullscreen()
    }
  }
  // 稍后再看插件（点击按钮或 L 快捷键）触发的提示文案
  ;(xgPlayer as any).on('watch-later', (text: string) => {
    if (text) Toast.info(text)
  })
  ;(xgPlayer as any).on('openChapter', () => {
    emit('openChapter')
  })
  xgPlayer.on(Events.CSS_FULLSCREEN_CHANGE, (isCssFs: boolean) => {
    syncFullscreenTipText()
    // 只有滑块容器里的当前激活播放器才同步全局网页内全屏状态，
    // 切换视频时旧播放器退出的事件不影响全局状态（由新激活的播放器继承）；
    // 详情页等单播放器没有滑块容器，不参与全局同步
    if (!props.isPlay || !getSlideList()) return
    isCssFullscreen.value = isCssFs
    if (isCssFs) {
      // 新激活的播放器进入网页内全屏时重新应用一次页面布局（幂等）
      applyCssFullscreenLayout(true)
    }
  })
  xgPlayer.on(Events.FULLSCREEN_CHANGE, (isFullscreen: any) => {
    syncFullscreenTipText()
    applyFullscreenLayout(Boolean(isFullscreen))
  })

  xgPlayer.on(Events.MINI_STATE_CHANGE, (isMini: any) => {
    if (isMini) {
      console.log('enter miniScreen')
      isShowSwitchControl.value = false
    } else {
      console.log('exit miniScreen')
      isShowSwitchControl.value = true
    }
  })
  xgPlayer.on(Events.PLAY, () => {
    emit('play')
  })
  xgPlayer.on(Events.PAUSE, () => {
    emit('pause')
  })
  xgPlayer.on(Events.ENDED, () => {
    emit('ended')
  })
  xgPlayer.on(Events.TIME_UPDATE, () => {
    emit('timeupdate', Number(xgPlayer?.currentTime) || 0)
  })
  xgPlayer.on(Events.SEEKED, () => {
    emit('timeupdate', Number(xgPlayer?.currentTime) || 0)
  })
  xgPlayer.on(Events.SEEKING, () => {
    emit('timeupdate', Number(xgPlayer?.currentTime) || 0)
  })
  // 播放地址失效或被限流时，自动切换备用地址
  xgPlayer.on(Events.ERROR, handleSourceError)
  xgPlayer.on(Events.VOLUME_CHANGE, () => {
    emit('volumechange')
    // 保存音量设置到 store
    if (xgPlayer) {
      isUpdatingFromPlayer = true
      playerSetting.setVolume(xgPlayer.volume)
      // presetMuted 为 true/false 的预览类播放器（精选首卡/列表 hover 预览）不把静音状态写回全局设置
      if (props.presetMuted === null) {
        playerSetting.setMuted(xgPlayer.muted)
      }
      // 下一个 tick 后重置标志位
      setTimeout(() => {
        isUpdatingFromPlayer = false
      }, 0)
    }
  })
  // 浏览器禁止有声自动播放时，预览卡片回退为静音继续播放，避免 hover 后画面不播放
  xgPlayer.on(Events.AUTOPLAY_PREVENTED, () => {
    if (isDestroyed || !xgPlayer || props.presetMuted !== false) return
    xgPlayer.muted = true
    // xgplayer 在 emit 之后还会执行 pause/setState，延后一帧重新播放
    setTimeout(() => {
      if (isDestroyed || !xgPlayer) return
      xgPlayer.play().catch(() => {})
    }, 0)
  })
  xgPlayer.usePluginHooks('progresspreview', 'previewClick', (plugin, time) => {
    console.log('...args', time)
    return true
  })
  xgPlayer.usePluginHooks('playNext', 'nextClick', () => {
    if (!props.hasNext) return true
    emit('next')
    // 返回 false 阻止内置插件默认把 src 改成 urlList 的占位地址
    return false
  })
})

watch(
  () => props.isPlay,
  (newVal) => {
    if (isDestroyed || !xgPlayer) return
    const player = xgPlayer as any
    if (newVal) {
      ;(xgPlayer.getPlugin('miniWin') as any)?.adoptSharedMiniSession?.()
      registerActivePlayer(activeToken, activePlayerController)
      xgPlayer.play()
      // 切换视频时继承全局的网页内全屏状态（保持在网页内全屏里上下滑动）
      if (getSlideList() && isCssFullscreen.value && !player.isCssfullScreen) {
        player.getCssFullscreen()
      }
    } else {
      unregisterActivePlayer(activeToken)
      xgPlayer.pause()
      // 离开当前视频时退出本播放器的网页内全屏；
      // 全局状态不改，由新激活的播放器继承
      if (getSlideList() && player.isCssfullScreen) {
        player.exitCssFullscreen()
        // 旧播放器退出时会清掉共享的父容器全屏 class，全局仍是网页全屏则补回
        if (isCssFullscreen.value) {
          applyCssFullscreenLayout(true)
        }
      }
    }
  }
)

// 小窗播放时同步作者、文案与封面信息（切换作品后保持小窗内信息最新）
watch(
  () => [props.authorName, previewTitle.value, props.coverUrl] as const,
  ([authorName, desc, coverUrl]) => {
    if (isDestroyed || !xgPlayer) return
    const plugin = xgPlayer.getPlugin('miniWin') as any
    plugin?.updateMiniInfo?.({ authorName, desc, coverUrl })
  }
)

// 监听 store 中的音量变化，实时同步到播放器
watch(
  () => playerSetting.volume,
  (newVolume) => {
    if (isDestroyed || !xgPlayer || isUpdatingFromPlayer) return
    xgPlayer.volume = newVolume
  }
)

watch(
  () => playerSetting.muted,
  (newMuted) => {
    if (isDestroyed || !xgPlayer || isUpdatingFromPlayer) return
    xgPlayer.muted = newMuted
  }
)

// 监听倍率变化，实时同步到播放器
watch(
  () => playerSetting.playbackRate,
  (newRate) => {
    if (isDestroyed || !xgPlayer) return
    xgPlayer.playbackRate = newRate
    if (audioPlayer) audioPlayer.playbackRate = newRate
    // 更新插件 UI - 使用 getPlugin 方法
    const playbackPlugin = xgPlayer.getPlugin('playbackPlugin')
    if (playbackPlugin) {
      playbackPlugin.curValue = newRate
      playbackPlugin.renderItemList()
      playbackPlugin.changeCurrentText()
    }
  }
)

// 监听连播状态变化，更新插件 UI
watch(
  () => playerSetting.isAutoContinuous,
  (newValue) => {
    if (isDestroyed || !xgPlayer) return
    // xgplayer 使用 getPlugin 方法获取插件
    const plugin = xgPlayer.getPlugin('automaticContinuous')
    if (plugin) {
      plugin.updateBtn()
    }
  }
)

// 监听清屏状态变化，更新插件 UI
watch(
  () => playerSetting.isImmersive,
  (newValue) => {
    if (isDestroyed || !xgPlayer) return
    const plugin = xgPlayer.getPlugin('immersiveSwitch')
    if (plugin) {
      plugin.updateButtonClass()
    }
  }
)

// 监听清晰度变化，更新插件 UI
watch(
  () => playerSetting.clarity,
  (newClarity) => {
    if (isDestroyed || !xgPlayer) return
    // 使用 getPlugin 方法
    const plugin = xgPlayer.getPlugin('claritySwitch')
    if (plugin) {
      plugin.currentValue = newClarity
      plugin.currentClarity =
        newClarity === 'auto'
          ? '智能'
          : newClarity === '1080p'
          ? '高清 1080P'
          : newClarity === '720p'
          ? '高清 720P'
          : '标清 540P'
      plugin.updateBtnText(plugin.currentClarity)
      plugin.renderClarityList()
    }
  }
)

onBeforeUnmount(() => {
  // 销毁前如果当前播放器还在网页内全屏，先退出，避免把全局/页面状态带残留
  if (xgPlayer && (xgPlayer as any).isCssfullScreen) {
    ;(xgPlayer as any).exitCssFullscreen()
  }
  if (fullscreenTipRoot && fullscreenTipPressHandler) {
    fullscreenTipRoot.removeEventListener(
      'pointerdown',
      fullscreenTipPressHandler,
      true
    )
  }
  fullscreenTipRoot = null
  fullscreenTipPressHandler = null
  if (fullscreenTipTimer) {
    window.clearTimeout(fullscreenTipTimer)
    fullscreenTipTimer = null
  }
  isDestroyed = true
  clearRetryTimer()
  if (drmDriver) {
    drmDriver.destroy()
    drmDriver = null
  }
  if (audioPlayer) {
    audioPlayer.pause()
    audioPlayer.removeAttribute('src')
    audioPlayer = null
  }
  unregisterActivePlayer(activeToken)
  if (xgPlayer) {
    try {
      const playerAny = xgPlayer as any
      const videoEl: HTMLVideoElement | null =
        playerAny.video ||
        playerAny.media ||
        playerAny.root?.querySelector?.('video') ||
        null
      if (videoEl) {
        videoEl.pause()
        videoEl.srcObject = null
        videoEl.removeAttribute('src')
        videoEl.load()
      }
      playerAny.pause?.()
    } catch {
      // ignore cleanup errors
    }
    xgPlayer.off(Events.ERROR, handleSourceError)
    xgPlayer.destroy()
    xgPlayer = null
  }
  if (drmBlobUrl) {
    URL.revokeObjectURL(drmBlobUrl)
    drmBlobUrl = ''
  }
  drmMediaSource = null
})

// 传入的地址变化时，从第一个地址重新开始播放
watch(
  () => sources.value[0],
  (newSource) => {
    if (isDestroyed || !xgPlayer || !newSource || isClearKeyMode) return
    clearRetryTimer()
    retryCount = 0
    isSwitchingSource = false
    if ((xgPlayer as any).src !== newSource) {
      ;(xgPlayer as any).src = newSource
    }
  }
)

//把播放器的事件导出给父组件
const emit = defineEmits<{
  play: []
  pause: []
  ended: []
  timeupdate: [currentTime: number]
  volumechange: []
  openChapter: []
  fullscreenchange: []
  cssfullscreenchange: []
  clarityChange: [data: { value: string; label: string; clarityOption?: any }]
  error: []
  destroy: []
  next: []
}>()
</script>
<template>
  <div class="base-player" ref="player" :id="playerId">
    <slot name="switch" />
    <slot />
  </div>
</template>

<style lang="scss" scoped>
.base-player {
  // position: relative;
  background: transparent;
  font-family: 'PingFang SC', 'DFPKingGothicGB-Regular', sans-serif;
}
</style>

<style lang="scss">
.loading-content {
  align-items: center;
  display: flex;
  flex-direction: column;
  justify-content: center;
  position: relative;
  width: 100%;
}

.loading-content-img {
  animation: loading 1s steps(60, start) infinite;
  background-image: url(@/assets/loading.png);
  background-size: 48px;
  display: inline-block;
  font-size: 0;
  height: 48px;
  transform: scale(0.7);
  width: 48px;
  overflow: hidden;
}

@keyframes loading {
  to {
    background-position-y: -2880px;
  }
}

//加载样式

xg-loading-inner {
  animation: unset;
}

xg-start-inner {
  border-radius: unset !important;
  background: unset !important;
}

.xgplayer-pause.xgplayer .xgplayer-start.hide {
  z-index: 10;
  pointer-events: auto;
  display: block;
}

.xgplayer-is-cssfullscreen {
  position: fixed !important;
}

// 推荐流的滑块 .carousel-inner 带 transform（切换视频时 translateY 平移），
// position: fixed 会相对该 transform 祖先定位，切到下一个视频后播放器会跑到视口外。
// 滑块里的网页内全屏改为相对 .carousel-item 绝对定位铺满（外层 #slidelist 已经 fixed 铺满视口）
.carousel .xgplayer.xgplayer-is-cssfullscreen {
  position: absolute !important;
}

.xgplayer,
.xgplayer.xgplayer,
.xgplayer.xgplayer * {
  font-family: 'PingFang SC', 'DFPKingGothicGB-Regular', sans-serif !important;
}

.xgplayer {
  .xgplayer-time {
    margin: unset;
    min-height: 40px;
  }

  .xg-tips {
    background-color: #41424c;
    border-radius: 4px;
    // bottom: 36px;
    bottom: 53px;
    color: #fff;
    // height: 38px;
    height: 27px;
    font-size: 12px;
    white-space: nowrap;
  }

  // 抖音网页全屏/全屏按钮提示：对齐连播等自定义插件的 xgTips 触碰提示样式
  .xgplayer-fullscreen,
  .xgplayer-cssfullscreen {
    .xg-tips {
      top: auto;
      right: auto;
      bottom: 37px;
      left: 50%;
      transform: translateX(-50%);
      height: auto;
      min-height: 0;
      padding: 8px 10px;
      background-color: #252632;
      border-radius: 12px;
      color: #fff;
      font-size: 12px;
      font-weight: 400;
      line-height: 20px;
      white-space: nowrap;
      opacity: 1;
      pointer-events: none;
    }
  }

  // 触屏/鼠标按压时短暂保持提示可见（触屏没有 hover）
  xg-icon.douyin-tip-show .xg-tips,
  &.xgplayer-mobile xg-icon.douyin-tip-show .xg-tips {
    display: block;
  }

  .xg-options-list {
    width: 57px;
    background-color: #41424c;
    border-radius: 4px;
    // bottom: 40px;
    // bottom: 53px;
    color: #fff;
    font-size: 14px;
    opacity: 1;
    /* padding: 20px 0 0; */
    top: auto;

    li {
      cursor: pointer;
      line-height: 18px;
      margin-bottom: 16px;
      opacity: 0.7;
      text-align: center;
      width: 100%;
    }
  }
  &.xgplayer-inactive .xgplayer-controls {
    pointer-events: auto;
    visibility: visible;
    opacity: 1;
  }
  .xgplayer-controls {
    height: 48px;
    // background-image: linear-gradient(transparent 0%, rgba(0, 0, 0, 0.6) 100%);
    background-image: linear-gradient(
      rgba(0, 0, 0, 0.7) 0%,
      rgba(0, 0, 0, 0.85) 100%
    );
    z-index: 13;
  }

  .xgplayer-replay {
    display: none !important;
  }
  .xgplayer-start {
    width: 98px;
    height: 98px;
    opacity: 0.7;
    z-index: 10;

    .xg-icon-play,
    .xg-icon-pause {
      width: 100%;
    }
  }

  .xg-inner-controls {
    left: 0 !important;
    right: 0 !important;
    height: 46px !important;
  }

  xg-icon {
    margin-left: 0;
    margin-right: 0;
    height: 32px;
  }

  .xgplayer-playnext {
    width: 32px;
    height: 32px;
    margin-right: 8px;

    .xgplayer-icon {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 32px;
      height: 32px;

      svg {
        width: 18px;
        height: 30px;
      }
    }
  }

  .xg-center-grid {
    z-index: 2;
    top: -1px;
    transform: translateY(-50%);
  }

  // 进度条悬浮预览卡片：缩略图 + 底部时间 + 白色标题栏
  .xg-spot-info {
    bottom: calc(100% - 5px);
    width: 240px;
  }

  .xg-spot-content {
    bottom: 0;
    width: 240px;
    border-radius: 12px;
    overflow: hidden;
    background: #fff;
  }

  .xg-spot-thumbnail {
    position: relative;
    width: 240px;
    height: 136px;
    line-height: 0;
    background: #000;
    border-radius: 12px 12px 0 0;
    overflow: hidden;
  }

  .progress-thumbnail {
    position: absolute;
    left: 50%;
    top: 50%;
    z-index: 1;
    display: block;
    transform: translate(-50%, -50%);
    border-radius: 0;
  }

  .xg-spot-time {
    position: absolute;
    left: 50%;
    bottom: 7px;
    z-index: 2;
    transform: translateX(-50%);
    font-size: 16px;
    line-height: 20px;
    font-weight: 600;
    color: #fff;
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.55);
    letter-spacing: 0.2px;
    pointer-events: none;
  }

  .xg-spot-text {
    display: block;
    width: 240px;
    height: 42px;
    line-height: 42px;
    padding: 0 12px;
    box-sizing: border-box;
    background: #fff;
    color: #161823;
    font-size: 14px;
    font-weight: 400;
    text-align: center;
    border-radius: 0 0 12px 12px;
    pointer-events: none;
  }

  .xg-spot-text .spot-inner-text {
    display: block;
    width: 100%;
    height: 42px;
    line-height: 42px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .xg-spot-line {
    position: relative;
    bottom: 0;
    margin-left: 50%;
    width: 1px;
    height: 8px;
    background: #fff;
  }

  .xgplayer-progress {
    height: 12px;

    &.active {
      .xgplayer-progress-outer {
        height: 12px !important;
        margin: 0 !important;
        transition: none !important;
      }

      .xgplayer-progress-inner {
        background: linear-gradient(
          transparent,
          transparent 3px,
          rgba(255, 255, 255, 0.4) 3px,
          rgba(255, 255, 255, 0.4) 9px,
          transparent 9px,
          transparent
        ) !important;

        .xgplayer-progress-cache {
          background: linear-gradient(
            transparent,
            transparent 3px,
            rgba(255, 255, 255, 0.6) 3px,
            rgba(255, 255, 255, 0.6) 9px,
            transparent 9px,
            transparent
          ) !important;
        }

        .xgplayer-progress-played {
          background: linear-gradient(
            transparent,
            transparent 3px,
            #fff 3px,
            #fff 9px,
            transparent 9px,
            transparent
          ) !important;
        }
      }

      .xgplayer-progress-btn {
        transform: translate(-50%, -50%) scale(1) !important;

        &:before {
          background-clip: content-box !important;
          border: 5px solid rgba(255, 255, 255, 0.2) !important;
        }
      }
    }
  }

  .xgplayer-progress-outer {
    height: 2px !important;
    border-radius: 0;
  }

  .xgplayer-progress-btn {
    box-shadow: none !important;
    background: transparent !important;
    border: 0.5px solid rgba(255, 94, 94, 0.055) !important;

    &:before {
      content: ' ';
      // width: 12px;
      // height: 12px;
      width: 20px;
      height: 20px;
      background: #fff !important;
      border-radius: 30px;
      position: relative;
      left: 50%;
    }
  }

  .xgplayer-progress-inner {
    background: rgba(255, 255, 255, 0.2) !important;

    .xgplayer-progress-cache {
      background: transparent !important;
    }

    .xgplayer-progress-played {
      background: rgba(255, 255, 255, 0.4);
    }
  }

  .xg-left-grid {
    margin-left: 8px;
    height: 40px;
    align-items: center;
    display: flex;
    flex: 1 1 0%;

    .time-duration {
      // font-size: 15px;
      font-weight: 400;
      line-height: 18px;
      color: #fff !important;
    }
  }

  .xg-right-grid {
    height: 40px;
    align-items: center;
    margin-right: 16px;
    display: flex;
    z-index: 2;
  }

  .xgplayer-volume {
    .xgplayer-value-label {
      padding-top: 2px;
      position: static;

      opacity: 1;
      letter-spacing: 0.6px;
      color: rgba(255, 255, 255, 0.7);
      background-color: #252632;
      border-top-left-radius: 12px;
      border-top-right-radius: 12px;
      font-size: 12px;
      line-height: 20px;
    }

    .xgplayer-bar {
      height: 137px;
      position: relative;
      top: 8px;
      left: 10px;

      .xgplayer-drag {
        max-height: 137px;
      }
    }

    .xgplayer-slider {
      width: 56px;
      height: 196px;
      left: -10px;
    }
  }

  .xgplayer-slider {
    color: #fff;
    opacity: 1;
    background-color: #252632;
    padding: 10px 16px;
    font-size: 14px;
    top: auto;
    bottom: 32px;
    border-radius: 12px !important;
  }
  &.xgplayer-mini {
    box-shadow: rgba(0, 0, 0, 0.1) 0px 0px 24px;
    z-index: 501 !important;
    position: fixed !important;
    top: auto !important;
    bottom: 52px !important;
    left: auto !important;
    right: 8px !important;
    border-radius: 12px;

    &:hover {
      cursor: pointer !important;
    }

    .xg-video-container {
      bottom: 0px;
    }

    .xgplayer-start.hide,
    .xgplayer-start.interact,
    .xgplayer-pause {
      display: none;
    }
  }

  .xg-mini-layer {
    background: transparent;

    .mini-cancel-btn {
      // width: 36px;
      // height: 36px;
      justify-content: center;
      align-items: center;
      line-height: 0;
      display: flex;
      position: absolute;
      // top: 6px;
      // bottom: auto;
      left: auto;
      // right: 6px;
      width: 17px;
      height: 17px;
      top: auto;
      bottom: 13px;
      right: 11px;
    }

    .play-icon {
      position: relative;
      background: transparent;
    }

    .xg-icon-play,
    .xg-icon-pause {
      width: 50px;
      height: 50px;
      // opacity: 0.7;
      position: relative;
      // top: -16px;
      // left: -16px;
    }
  }

  .xg-mini-layer,
  .xg-mini-layer .mask {
    width: 100%;
    height: 100%;
    position: absolute;
    top: 0px;
    left: 0px;
  }

  &.xgplayer-is-fullscreen {
    position: absolute !important;
    z-index: auto !important;
  }
}

// 播放器非活跃状态下的控件透明度
.xgplayer.xgplayer-pc.xgplayer-inactive {
  // 左侧控件
  .xg-left-grid {
    .xgplayer-play,
    .xgplayer-playnext,
    .xgplayer-time,
    .xgplayer-chapter-container,
    .xgplayer-live-refresh {
      opacity: 0.3;
    }
  }

  // 右侧控件
  .xg-right-grid {
    xg-icon:not(.xgplayer-inner-autoplay):not(.xgplayer-setting-list):not(
        .immersion-switch
      ):not(.immersive-switch):not(.xgplayer-picture-in-picture-setting),
    xg-icon .inner-autoplay-item,
    xg-icon .setting-icon,
    xg-icon.immersive-switch .xgplayer-setting-label,
    xg-icon.xgplayer-picture-in-picture-setting
      .xgplayer-icon-picture-in-picture,
    xg-icon .xgplayer-playback-setting, xg-icon.xgplayer-clarity-switch {
      opacity: 0.3;
    }
  }
}
</style>
