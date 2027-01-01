import { Events, Plugin } from 'xgplayer'
import type { IPluginOptions } from 'xgplayer/es/plugin/plugin'
import apis from '@/api/apis'
import { Toast } from '@/components/ui/toast'
import { userStore } from '@/stores/user'
import './index.scss'
import {
  LiveDanmakuPanelController,
  renderLiveDanmakuPanel
} from './live-setting'

const { POSITIONS } = Plugin

/** 弹幕接口按 32 秒一个分段返回 */
const SEGMENT_MS = 32 * 1000
const PREFETCH_THRESHOLD_MS = 12 * 1000
const MAX_DANMAKU_LENGTH = 50
const LIST_PAGE_SIZE = 20

interface DanmuComment {
  id: string
  txt: string
  start?: number
  duration: number
  mode: 'scroll' | 'top' | 'bottom'
  prior?: boolean
  realTime?: boolean
  elLazyInit?: boolean
  style: Record<string, string>
  userId?: string
  diggCount?: number
  diggType?: number
  showDigg?: boolean
}

interface ActiveDanmaku {
  bullet: any
  el: HTMLElement
  id: string
  text: string
  comment: DanmuComment
  isOwn: boolean
  liking: boolean
  deleting: boolean
  onClick: (e: MouseEvent) => void
}

interface DanmakuOption {
  desc: string
  /** 后端 conf 字段保存的 key */
  key: number
  /** 前端展示/渲染使用的值 */
  value: number
}

interface NormalizedEmoji {
  name: string
  url: string
}

/** 对应抖音网页版弹幕配置项 WK */
const REGION_OPTIONS: DanmakuOption[] = [
  { desc: '一行', key: 1, value: 0.1 },
  { desc: '两行', key: 5, value: 0.2 },
  { desc: '25%', key: 2, value: 0.25 },
  { desc: '50%', key: 3, value: 0.5 },
  { desc: '80%', key: 4, value: 0.8 }
]

/** 对应抖音网页版弹幕配置项 NY（播放器宽度 800~1366 使用；窄屏/宽屏会按同样结构调整字号） */
const FONT_OPTIONS_MID: DanmakuOption[] = [
  { desc: '超小', key: 5, value: 16 },
  { desc: '小号', key: 1, value: 20 },
  { desc: '适中', key: 2, value: 24 },
  { desc: '大号', key: 3, value: 28 },
  { desc: '超大', key: 4, value: 32 }
]
const FONT_OPTIONS_SMALL: DanmakuOption[] = [
  { desc: '超小', key: 5, value: 16 },
  { desc: '小号', key: 1, value: 16 },
  { desc: '适中', key: 2, value: 20 },
  { desc: '大号', key: 3, value: 24 },
  { desc: '超大', key: 4, value: 28 }
]
const FONT_OPTIONS_LARGE: DanmakuOption[] = [
  { desc: '超小', key: 5, value: 20 },
  { desc: '小号', key: 1, value: 24 },
  { desc: '适中', key: 2, value: 28 },
  { desc: '大号', key: 3, value: 32 },
  { desc: '超大', key: 4, value: 32 }
]

/** 对应抖音网页版弹幕配置项 AY */
const SPEED_OPTIONS: DanmakuOption[] = [
  { desc: '较慢', key: 1, value: 18000 },
  { desc: '适中', key: 2, value: 14400 },
  { desc: '较快', key: 3, value: 10800 }
]

const DEFAULT_OPACITY = 80
const DEFAULT_REGION_INDEX = 0
const DEFAULT_FONT_INDEX = 1
const DEFAULT_SPEED_INDEX = 1

const TOGGLE_ON_ICON = `<svg class="douyin-danmaku-toggle-icon is-on" width="24" height="24" fill="none" xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" clip-rule="evenodd" d="M7.44 4.431a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-1.7a.2.2 0 0 0-.2.199v1.666c0 .11.09.2.2.2h1.7a2 2 0 0 1 2 2v.931a3.8 3.8 0 0 1-3.8 3.8h-.9a.8.8 0 0 1 0-1.6h.9a2.2 2.2 0 0 0 2.199-2.2v-.931a.4.4 0 0 0-.4-.4h-1.7a1.8 1.8 0 0 1-1.8-1.8V10.63c.001-.994.807-1.8 1.8-1.8h1.7a.4.4 0 0 0 .4-.4V6.431a.4.4 0 0 0-.4-.4h-2.7a.8.8 0 0 1 0-1.6h2.7zm9.098-.436a.802.802 0 0 1 1.11-.223.801.801 0 0 1 .221 1.11l-.678 1.016h.278a2 2 0 0 1 2 2v3.465a2 2 0 0 1-2 2h-1.665v.442a4.591 4.591 0 0 0-2.575 2.49h-2.624a.8.8 0 0 1 0-1.599h3.6v-1.333h-1.667a2 2 0 0 1-2-2V7.898a2 2 0 0 1 2-2h.277l-.677-1.016a.801.801 0 0 1 .222-1.11.802.802 0 0 1 1.11.223l1.268 1.903h.53l1.27-1.903zm-4.4 7.368c0 .22.18.4.4.4h1.666v-1.332h-2.066v.932zm3.666.4h1.665a.4.4 0 0 0 .4-.4v-.932h-2.065v1.333zm-3.266-4.265c-.22 0-.4.18-.4.4v.933h2.066V7.498h-1.666zm3.266 1.333h2.065v-.933c0-.22-.18-.4-.4-.4h-1.665V8.83z" fill="#fff" fill-opacity=".9"></path><path d="M14.398 18.076a3.05 3.05 0 0 1 3.05-3.05h2.848a3.05 3.05 0 0 1 0 6.101h-2.848a3.05 3.05 0 0 1-3.05-3.05z" fill="#FE2C55"></path><rect x="18" y="16.042" width="4.068" height="4.068" rx="2.034" fill="#fff" fill-opacity=".9"></rect></svg>`

const TOGGLE_OFF_ICON = `<svg class="douyin-danmaku-toggle-icon is-off" width="24" height="24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M7.44 4.432a2 2 0 0 1 2 2V8.43a2 2 0 0 1-2 2h-1.7a.2.2 0 0 0-.2.199v1.666c0 .11.09.2.2.2h1.7a2 2 0 0 1 2 2v.932a3.8 3.8 0 0 1-3.8 3.8h-.9a.8.8 0 0 1 0-1.6h.9a2.2 2.2 0 0 0 2.2-2.2v-.932a.4.4 0 0 0-.4-.4h-1.7a1.8 1.8 0 0 1-1.8-1.8V10.63c0-.993.806-1.8 1.8-1.8h1.7a.4.4 0 0 0 .4-.4V6.433a.4.4 0 0 0-.4-.4h-2.7a.8.8 0 0 1 0-1.6h2.7zm9.099-.437a.8.8 0 0 1 1.331.887l-.678 1.016h.277a2 2 0 0 1 2 2v3.465a2 2 0 0 1-2 2h-1.665v.442a4.59 4.59 0 0 0-2.574 2.49h-2.625a.8.8 0 0 1 0-1.599h3.6v-1.333h-1.666a2 2 0 0 1-2-2V7.898a2 2 0 0 1 2-2h.277l-.678-1.016a.802.802 0 0 1 .223-1.11.802.802 0 0 1 1.11.223l1.268 1.903h.53l1.27-1.903zm-4.4 7.368c0 .221.179.4.4.4h1.666v-1.332h-2.067v.932zm3.665.4h1.665c.221 0 .4-.179.4-.4v-.932h-2.065v1.333zM12.54 7.499c-.221 0-.4.18-.4.4v.933h2.066V7.498h-1.666zm3.265 1.333h2.066v-.933c0-.22-.18-.4-.4-.4h-1.666v1.333z" fill="#fff" fill-opacity=".9"></path><path d="M14.398 18.076a3.05 3.05 0 0 1 3.05-3.05h2.848a3.05 3.05 0 0 1 0 6.101h-2.848a3.05 3.05 0 0 1-3.05-3.05z" fill="#A1A1A1"></path><rect x="15.691" y="16.042" width="4.068" height="4.068" rx="2.034" fill="#fff" fill-opacity=".9"></rect></svg>`

const SETTING_ICON = `<svg width="24" height="24" fill="none" xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" clip-rule="evenodd" d="M18.755 13.874a1 1 0 0 1 .856.478l1.456 2.376a1 1 0 0 1 .02 1.009l-1.309 2.347a1 1 0 0 1-.869.513l-2.787.01a1 1 0 0 1-.856-.478l-1.456-2.376a1 1 0 0 1-.02-1.01l1.31-2.346a1 1 0 0 1 .869-.513l2.786-.01zM6.42 4.207c1.118 0 2.024.908 2.024 2.026v1.965a2.025 2.025 0 0 1-2.024 2.024H4.61a.175.175 0 0 0-.174.175v2c0 .096.078.176.174.176h1.81c1.118 0 2.024.906 2.024 2.024v1a4.326 4.326 0 0 1-4.325 4.325h-.509a.826.826 0 0 1 0-1.65h.51a2.676 2.676 0 0 0 2.675-2.675v-1a.376.376 0 0 0-.375-.375H4.61a1.826 1.826 0 0 1-1.825-1.825v-2c0-1.008.818-1.824 1.825-1.824h1.81a.376.376 0 0 0 .375-.375V6.233a.376.376 0 0 0-.375-.375H3.61a.826.826 0 0 1 0-1.65h2.81zM18.064 16.12a1.286 1.286 0 1 0-1.252 2.247 1.286 1.286 0 0 0 1.252-2.247zm-5.663.289h-2.76a.825.825 0 0 1 0-1.65h3.688l-.928 1.65zm3.336-12.65a.825.825 0 0 1 1.372.916l-.692 1.04h.314c1.118 0 2.025.907 2.025 2.025v3.628c0 .434-.138.835-.37 1.165h-2.987a1.4 1.4 0 0 0-1.22.714l-.842 1.498v-1.351h-1.742a2.026 2.026 0 0 1-2.026-2.026V7.74c0-1.119.907-2.026 2.026-2.026h.313l-.693-1.039a.826.826 0 0 1 1.373-.916l1.303 1.955h.543l1.303-1.955zm-4.517 7.61c0 .207.168.374.375.374h1.742V10.38H11.22v.99zm3.767.374h1.744a.376.376 0 0 0 .375-.375v-.989h-2.119v1.364zm-3.392-4.378a.375.375 0 0 0-.375.375v.989h2.117V7.365h-1.742zm3.392 1.364h2.12v-.99a.376.376 0 0 0-.376-.374h-1.744v1.364z" fill="#fff" fill-opacity=".9"></path></svg>`

/** 抖音网页版弹幕气泡图标（#svg-high-digg-like / report / delete） */
const DANMAKU_LIKE_PATH =
  'M11.9949 21.5575C12.3018 21.5575 12.7621 21.312 13.1714 21.0358C18.5115 17.5575 22 13.4348 22 9.28133C22 5.53708 19.4015 3 16.2506 3C14.4229 3 13.0558 3.93892 12.1823 5.34696C12.0981 5.48267 11.8935 5.48167 11.8103 5.34534C10.952 3.9382 9.57636 3 7.74936 3C4.59847 3 2 5.53708 2 9.28133C2 13.4348 5.48849 17.5575 10.8286 21.0358C11.2379 21.312 11.688 21.5575 11.9949 21.5575Z'
const DANMAKU_REPORT_PATH =
  'M13.7321 4C12.9623 2.66666 11.0378 2.66667 10.268 4L2.25726 17.875C1.48746 19.2083 2.44971 20.875 3.98932 20.875H20.0108C21.5504 20.875 22.5126 19.2083 21.7428 17.875L13.7321 4ZM12.0001 8.49998C12.55 8.49998 12.9936 8.95002 12.9856 9.49988L12.9116 13.6016C12.9043 14.0999 12.4984 14.5 12.0001 14.5C11.5018 14.5 11.0958 14.0999 11.0886 13.6016L11.0146 9.49988C11.0066 8.95002 11.4502 8.49998 12.0001 8.49998ZM13.1001 16.6C13.1001 17.2075 12.6076 17.7 12.0001 17.7C11.3926 17.7 10.9001 17.2075 10.9001 16.6C10.9001 15.9925 11.3926 15.5 12.0001 15.5C12.6076 15.5 13.1001 15.9925 13.1001 16.6Z'
const DANMAKU_DELETE_PATH =
  'M7.60379 3.6568C7.76739 2.8388 8.48561 2.25 9.3198 2.25H14.6802C15.5144 2.25 16.2326 2.8388 16.3962 3.6568L16.6649 5H20.25C20.6642 5 21 5.33579 21 5.75C21 6.16421 20.6642 6.5 20.25 6.5H18.9062L18.1612 18.4215C18.0706 19.8709 16.8687 21 15.4165 21H8.58349C7.13132 21 5.92943 19.8709 5.83885 18.4215L5.09375 6.5H3.75C3.33579 6.5 3 6.16421 3 5.75C3 5.33579 3.33579 5 3.75 5H7.33515L7.60379 3.6568ZM8.86485 5H15.1351L14.9253 3.95097C14.902 3.83412 14.7994 3.75 14.6802 3.75H9.3198C9.20063 3.75 9.09803 3.83412 9.07466 3.95097L8.86485 5ZM10 8.75C9.58579 8.75 9.25 9.08579 9.25 9.5V16.5C9.25 16.9142 9.58579 17.25 10 17.25C10.4142 17.25 10.75 16.9142 10.75 16.5V9.5C10.75 9.08579 10.4142 8.75 10 8.75ZM14.75 9.5C14.75 9.08579 14.4142 8.75 14 8.75C13.5858 8.75 13.25 9.08579 13.25 9.5V16.5C13.25 16.9142 13.5858 17.25 14 17.25C14.4142 17.25 14.75 16.9142 14.75 16.5V9.5Z'

/** 抖音网页版弹幕举报理由 F */
const DANMAKU_REPORT_REASONS = [
  '色情低俗',
  '违法犯罪',
  '造谣传谣',
  '垃圾广告',
  '骚扰',
  '人身攻击',
  '时政不实信息'
]
const DANMAKU_REPORT_MAX_LENGTH = 140

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

const formatListTime = (ms: number) => {
  const totalSeconds = Math.max(0, Math.floor(Number(ms || 0) / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

/**
 * 抖音网页版弹幕栏插件
 *
 * 结构与真实抖音网页版视频底栏一致：
 * [弹幕开关（弹+红点，B 快捷键）] [弹幕设置（弹+齿轮）] [ 😊 输入框  发送 ]
 * 设置面板包含不透明度/显示区域/字体大小/移动速度、恢复默认与弹幕列表入口；
 * 表情面板和弹幕列表均走真实接口数据。
 */
class DouyinDanmaku extends Plugin {
  private awemeId = ''
  private durationMs = 0
  private enabled = true
  private danmuActive = false
  private isDestroyed = false

  private opacity = DEFAULT_OPACITY
  private regionIndex = DEFAULT_REGION_INDEX
  private fontIndex = DEFAULT_FONT_INDEX
  private speedIndex = DEFAULT_SPEED_INDEX
  private simplifiedMode = false

  private confLoaded = false
  private confLoading = false
  private confSaving = false
  private confPendingSave = false
  private saveTimer: ReturnType<typeof setTimeout> | null = null

  private total = 0
  private segmentLoaded = new Set<number>()
  private segmentLoading = new Set<number>()
  private lastTickAt = 0
  private sending = false
  private listFallbackActive = false
  private listFallbackLoading = false
  private listFallbackLoaded = false

  private emojiList: NormalizedEmoji[] = []
  private emojiMap = new Map<string, string>()
  private emojiPattern: RegExp | null = null
  private emojiLoaded = false
  private emojiLoading = false
  private emojiError = false

  private listData: Record<string, any>[] = []
  private listOffset = 0
  private listHasMore = true
  private listLoading = false

  private rootEl: HTMLElement | null = null
  private toggleBtn: HTMLButtonElement | null = null
  private toggleTooltipText: HTMLElement | null = null
  private settingsBtn: HTMLButtonElement | null = null
  private settingsPanel: HTMLElement | null = null
  private inputWrap: HTMLElement | null = null
  private inputEl: HTMLElement | null = null
  private emojiBtn: HTMLButtonElement | null = null
  private emojiPanel: HTMLElement | null = null
  private emojiListEl: HTMLElement | null = null
  private sendBtn: HTMLButtonElement | null = null

  private opacityRange: HTMLInputElement | null = null
  private opacityTrack: HTMLElement | null = null
  private opacityValue: HTMLElement | null = null
  private regionRange: HTMLInputElement | null = null
  private regionTrack: HTMLElement | null = null
  private regionValue: HTMLElement | null = null
  private regionDots: HTMLElement | null = null
  private fontRange: HTMLInputElement | null = null
  private fontTrack: HTMLElement | null = null
  private fontValue: HTMLElement | null = null
  private fontDots: HTMLElement | null = null
  private speedRange: HTMLInputElement | null = null
  private speedTrack: HTMLElement | null = null
  private speedValue: HTMLElement | null = null
  private speedDots: HTMLElement | null = null
  private resetBtn: HTMLButtonElement | null = null
  private listEntryBtn: HTMLButtonElement | null = null
  private settingsHoverTimer: ReturnType<typeof setTimeout> | null = null

  private listOverlay: HTMLElement | null = null
  private listModal: HTMLElement | null = null
  private listRowsEl: HTMLElement | null = null
  private listStatusEl: HTMLElement | null = null

  private commentCache = new Map<string, DanmuComment>()
  private activeBubble: ActiveDanmaku | null = null
  private boundDanmu: any = null

  private reportOverlay: HTMLElement | null = null
  private reportReasonsEl: HTMLElement | null = null
  private reportTextarea: HTMLTextAreaElement | null = null
  private reportCountEl: HTMLElement | null = null
  private reportSubmitBtn: HTMLButtonElement | null = null
  private reportComment: DanmuComment | null = null
  private reportSelectedReason = ''
  private reportOpen = false
  private reportSubmitting = false
  private liveSettingController: LiveDanmakuPanelController | null = null

  static get pluginName() {
    return 'douyinDanmaku'
  }

  static get defaultConfig() {
    return {
      position: POSITIONS.CONTROLS_LEFT,
      index: 3.5,
      className: 'douyin-danmaku-bar',
      awemeId: '',
      duration: 0
    }
  }

  constructor(args: IPluginOptions) {
    super(args)
  }

  afterCreate() {
    this.rootEl = this.root as HTMLElement
    if ((this.config as any).live) {
      if (!this.rootEl) return
      this.liveSettingController = new LiveDanmakuPanelController(
        this.player,
        this.rootEl
      )
      this.liveSettingController.init()
      return
    }
    this.awemeId = String(this.config.awemeId || '')
    this.durationMs = Number(this.config.duration || 0)
    if (!this.rootEl) return
    if (!this.awemeId) {
      this.rootEl.style.display = 'none'
      return
    }

    this.toggleBtn = this.rootEl.querySelector('.douyin-danmaku-toggle')
    this.toggleTooltipText = this.rootEl.querySelector(
      '.douyin-danmaku-toggle .douyin-danmaku-tooltip-text'
    )
    this.settingsBtn = this.rootEl.querySelector('.douyin-danmaku-setting-btn')
    this.settingsPanel = this.rootEl.querySelector('.douyin-danmaku-settings')
    this.inputWrap = this.rootEl.querySelector('.douyin-danmaku-input-wrap')
    this.inputEl = this.rootEl.querySelector('.douyin-danmaku-input')
    this.emojiBtn = this.rootEl.querySelector('.douyin-danmaku-emoji-btn')
    this.emojiPanel = this.rootEl.querySelector('.douyin-danmaku-emoji-panel')
    this.emojiListEl = this.rootEl.querySelector('.douyin-danmaku-emoji-list')
    this.sendBtn = this.rootEl.querySelector('.douyin-danmaku-send')

    this.opacityRange = this.rootEl.querySelector('[data-setting="opacity"]')
    this.opacityTrack = this.rootEl.querySelector('[data-track="opacity"]')
    this.opacityValue = this.rootEl.querySelector('[data-val="opacity"]')
    this.regionRange = this.rootEl.querySelector('[data-setting="region"]')
    this.regionTrack = this.rootEl.querySelector('[data-track="region"]')
    this.regionValue = this.rootEl.querySelector('[data-val="region"]')
    this.regionDots = this.rootEl.querySelector('[data-dots="region"]')
    this.fontRange = this.rootEl.querySelector('[data-setting="fontSize"]')
    this.fontTrack = this.rootEl.querySelector('[data-track="fontSize"]')
    this.fontValue = this.rootEl.querySelector('[data-val="fontSize"]')
    this.fontDots = this.rootEl.querySelector('[data-dots="fontSize"]')
    this.speedRange = this.rootEl.querySelector('[data-setting="speed"]')
    this.speedTrack = this.rootEl.querySelector('[data-track="speed"]')
    this.speedValue = this.rootEl.querySelector('[data-val="speed"]')
    this.speedDots = this.rootEl.querySelector('[data-dots="speed"]')
    this.resetBtn = this.rootEl.querySelector('.douyin-danmaku-settings-reset')
    this.listEntryBtn = this.rootEl.querySelector('.douyin-danmaku-list-entry')

    this.rootEl.addEventListener('click', this.stopPropagation)
    this.rootEl.addEventListener('mousedown', this.stopPropagation)
    this.rootEl.addEventListener('dblclick', this.stopPropagation)
    this.rootEl.addEventListener('pointerdown', this.stopPropagation)
    this.rootEl.addEventListener('touchstart', this.stopPropagation, {
      passive: true
    })
    this.rootEl.addEventListener('touchmove', this.stopPropagation, {
      passive: true
    })
    this.rootEl.addEventListener('touchend', this.stopPropagation, {
      passive: true
    })
    this.rootEl.addEventListener('wheel', this.handleRootWheel, {
      passive: true
    })
    this.rootEl.addEventListener('keydown', this.stopPropagation)

    this.toggleBtn?.addEventListener('click', this.handleToggle)
    this.settingsBtn?.addEventListener('click', this.handleSettingsClick)
    for (const btn of [this.toggleBtn, this.settingsBtn]) {
      if (!btn) continue
      btn.addEventListener('pointerdown', this.handleIconBtnPointerDown)
      btn.addEventListener('pointerup', this.clearIconBtnPressing)
      btn.addEventListener('pointercancel', this.clearIconBtnPressing)
      btn.addEventListener('pointerleave', this.clearIconBtnPressing)
      btn.addEventListener('blur', this.clearIconBtnPressing)
    }
    this.settingsBtn?.addEventListener(
      'mouseenter',
      this.handleSettingsEnter
    )
    this.settingsBtn?.addEventListener(
      'mouseleave',
      this.handleSettingsLeave
    )
    this.settingsPanel?.addEventListener(
      'mouseenter',
      this.handleSettingsEnter
    )
    this.settingsPanel?.addEventListener(
      'mouseleave',
      this.handleSettingsLeave
    )
    this.inputEl?.addEventListener('keydown', this.handleInputKeydown)
    this.inputEl?.addEventListener('paste', this.handleInputPaste)
    this.inputEl?.addEventListener('input', this.handleInputChange)
    this.inputWrap?.addEventListener('click', this.handleInputWrapClick)
    this.emojiBtn?.addEventListener('click', this.handleEmojiBtnClick)
    this.emojiPanel?.addEventListener('click', this.handleEmojiPanelClick)
    this.sendBtn?.addEventListener('click', this.handleSend)
    this.opacityRange?.addEventListener('input', this.handleOpacityInput)
    this.opacityRange?.addEventListener('change', this.handleSettingCommit)
    this.regionRange?.addEventListener('input', this.handleRegionInput)
    this.regionRange?.addEventListener('change', this.handleSettingCommit)
    this.fontRange?.addEventListener('input', this.handleFontInput)
    this.fontRange?.addEventListener('change', this.handleSettingCommit)
    this.speedRange?.addEventListener('input', this.handleSpeedInput)
    this.speedRange?.addEventListener('change', this.handleSettingCommit)
    this.resetBtn?.addEventListener('click', this.handleResetSettings)
    this.listEntryBtn?.addEventListener('click', this.handleOpenList)

    this.renderSettingsDots()
    this.createListModal()

    document.addEventListener('click', this.handleDocumentClick)
    document.addEventListener('pointerdown', this.handleDocumentPointerDown)
    document.addEventListener('pointermove', this.handleDocumentPointerMove)
    document.addEventListener('keydown', this.handleGlobalKeydown)

    this.updateUserUi()
    this.updateToggleUi()
    this.syncSettingsUi()
    this.applyConf()
    this.bindDanmuEvents()
    this.ensureEmojiLoaded()

    this.on(Events.PLAY, this.handlePlay)
    this.on(Events.TIME_UPDATE, this.handleTimeUpdate)
    this.on(Events.SEEKED, this.handleSeeked)
    this.on(Events.LOADED_DATA, this.handleLoadedData)
  }

  render() {
    if ((this.config as any).live) {
      return renderLiveDanmakuPanel()
    }
    return `<div class="douyin-danmaku-bar" data-state="active">
      <button class="douyin-danmaku-icon-btn douyin-danmaku-toggle" type="button" aria-label="关闭弹幕" aria-pressed="true">
        ${TOGGLE_ON_ICON}
        ${TOGGLE_OFF_ICON}
        <span class="douyin-danmaku-tooltip" role="tooltip">
          <span class="douyin-danmaku-tooltip-text">关闭弹幕</span>
          <kbd>B</kbd>
        </span>
      </button>
      <button class="douyin-danmaku-icon-btn douyin-danmaku-setting-btn" type="button" aria-label="弹幕设置">
        ${SETTING_ICON}
        <span class="douyin-danmaku-tooltip" role="tooltip">
          <span class="douyin-danmaku-tooltip-text">弹幕设置</span>
        </span>
      </button>
      <div class="douyin-danmaku-input-wrap">
        <button class="douyin-danmaku-emoji-btn" type="button" aria-label="表情" title="表情">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" xmlns="http://www.w3.org/2000/svg" focusable="false">
            <path d="M10.2 10.2C10.2 11.1941 9.59559 12 8.85 12C8.10442 12 7.5 11.1941 7.5 10.2C7.5 9.20589 8.10442 8.4 8.85 8.4C9.59559 8.4 10.2 9.20589 10.2 10.2Z" fill="currentColor"></path>
            <path d="M15.15 12C15.8956 12 16.5 11.1941 16.5 10.2C16.5 9.20589 15.8956 8.4 15.15 8.4C14.4044 8.4 13.8 9.20589 13.8 10.2C13.8 11.1941 14.4044 12 15.15 12Z" fill="currentColor"></path>
            <path d="M12 16.0772C10.5089 16.0772 9.30004 15.2138 9.30004 14.1487C9.30004 13.0836 14.7 13.0836 14.7 14.1487C14.7 15.2138 13.4912 16.0772 12 16.0772Z" fill="currentColor"></path>
            <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.6"></circle>
          </svg>
        </button>
        <div class="douyin-danmaku-input" contenteditable="false" role="textbox" data-placeholder="登录后可发布弹幕"></div>
        <button class="douyin-danmaku-send" type="button">发送</button>
      </div>
      <div class="douyin-danmaku-settings" hidden>
        <div class="douyin-danmaku-settings-header">
          <span class="douyin-danmaku-settings-title">弹幕设置</span>
          <button class="douyin-danmaku-settings-reset" type="button">
            <svg width="13" height="12" viewBox="0 0 14 13" fill="none" xmlns="http://www.w3.org/2000/svg" focusable="false">
              <path d="M6.75 1.5a5.25 5.25 0 1 1-4.63 2.78" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"></path>
              <path d="M1.6 1.35v3.02h3.02" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"></path>
            </svg>
            <span>恢复默认</span>
          </button>
        </div>
        <div class="douyin-danmaku-settings-divider"></div>
        <div class="douyin-danmaku-settings-list">
          <div class="douyin-danmaku-setting-row">
            <span class="douyin-danmaku-setting-label">不透明度</span>
            <div class="douyin-danmaku-slider-wrap">
              <div class="douyin-danmaku-slider-rail">
                <div class="douyin-danmaku-slider-track" data-track="opacity"></div>
              </div>
              <input class="douyin-danmaku-slider-input" data-setting="opacity" type="range" min="20" max="100" step="1" value="80" aria-label="不透明度" />
            </div>
            <span class="douyin-danmaku-setting-val" data-val="opacity">80%</span>
          </div>
          <div class="douyin-danmaku-setting-row">
            <span class="douyin-danmaku-setting-label">显示区域</span>
            <div class="douyin-danmaku-slider-wrap">
              <div class="douyin-danmaku-slider-rail">
                <div class="douyin-danmaku-slider-track" data-track="region"></div>
                <div class="douyin-danmaku-slider-dots" data-dots="region"></div>
              </div>
              <input class="douyin-danmaku-slider-input" data-setting="region" type="range" min="0" max="4" step="1" value="0" aria-label="显示区域" />
            </div>
            <span class="douyin-danmaku-setting-val" data-val="region">一行</span>
          </div>
          <div class="douyin-danmaku-setting-row">
            <span class="douyin-danmaku-setting-label">字体大小</span>
            <div class="douyin-danmaku-slider-wrap">
              <div class="douyin-danmaku-slider-rail">
                <div class="douyin-danmaku-slider-track" data-track="fontSize"></div>
                <div class="douyin-danmaku-slider-dots" data-dots="fontSize"></div>
              </div>
              <input class="douyin-danmaku-slider-input" data-setting="fontSize" type="range" min="0" max="4" step="1" value="1" aria-label="字体大小" />
            </div>
            <span class="douyin-danmaku-setting-val" data-val="fontSize">小号</span>
          </div>
          <div class="douyin-danmaku-setting-row">
            <span class="douyin-danmaku-setting-label">移动速度</span>
            <div class="douyin-danmaku-slider-wrap">
              <div class="douyin-danmaku-slider-rail">
                <div class="douyin-danmaku-slider-track" data-track="speed"></div>
                <div class="douyin-danmaku-slider-dots" data-dots="speed"></div>
              </div>
              <input class="douyin-danmaku-slider-input" data-setting="speed" type="range" min="0" max="2" step="1" value="1" aria-label="移动速度" />
            </div>
            <span class="douyin-danmaku-setting-val" data-val="speed">适中</span>
          </div>
        </div>
        <div class="douyin-danmaku-settings-divider"></div>
        <button class="douyin-danmaku-list-entry" type="button">
          <span>弹幕列表</span>
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg" focusable="false">
            <path d="M4.5 2.25 8.25 6l-3.75 3.75" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"></path>
          </svg>
        </button>
      </div>
      <div class="douyin-danmaku-emoji-panel" hidden>
        <div class="douyin-danmaku-emoji-scroll" data-scrollable>
          <div class="douyin-danmaku-emoji-list"></div>
          <button class="douyin-danmaku-emoji-status" type="button" hidden>加载失败，点击重试</button>
        </div>
      </div>
    </div>`
  }

  private stopPropagation = (e: Event) => {
    e.stopPropagation()
  }

  private handleRootWheel = (e: WheelEvent) => {
    // 表情栏/设置面板内滚动只滚动面板自身，避免驱动外层 swiper 切换视频
    e.stopPropagation()
  }

  private getDanmuPlugin(): any {
    return (this.player as any)?.getPlugin?.('danmu') || null
  }

  private getDanmuJs(): any {
    return (this.player as any)?.danmu || null
  }

  private getFontOptions(): DanmakuOption[] {
    const player = this.player as any
    const width =
      Number(player?.root?.clientWidth) ||
      Number(player?.video?.clientWidth) ||
      1000
    if (width <= 800) return FONT_OPTIONS_SMALL
    if (width > 1366) return FONT_OPTIONS_LARGE
    return FONT_OPTIONS_MID
  }

  private getFontPx() {
    const options = this.getFontOptions()
    return options[clamp(this.fontIndex, 0, options.length - 1)].value
  }

  private getFontChannelSize() {
    const options = this.getFontOptions()
    const index = clamp(this.fontIndex, 0, options.length - 1)
    const px = options[index].value
    const extra = [4, 6, 8, 9, 11][index] ?? 8
    return px + extra
  }

  private getSpeedMs() {
    return SPEED_OPTIONS[clamp(this.speedIndex, 0, SPEED_OPTIONS.length - 1)]
      .value
  }

  private getCommentStyle(): Record<string, string> {
    return {
      color: '#ffffff',
      fontSize: `${this.getFontPx()}px`,
      textShadow:
        '1px 0 1px rgba(0, 0, 0, 0.45), 0 1px 1px rgba(0, 0, 0, 0.45), 0 -1px 1px rgba(0, 0, 0, 0.45), -1px 0 1px rgba(0, 0, 0, 0.45)'
    }
  }

  private mapComment(
    item: Record<string, any>,
    realTime = false
  ): DanmuComment {
    const id = String(
      item.danmaku_id ||
        item.id ||
        `dm-${item.offset_time || 0}-${Math.random().toString(36).slice(2, 8)}`
    )
    const start = Number(item.offset_time ?? item.start ?? 0)
    const comment: DanmuComment = {
      id,
      txt: String(item.text ?? item.txt ?? ''),
      start: realTime ? undefined : start,
      duration: this.getSpeedMs(),
      mode: 'scroll',
      prior: false,
      realTime,
      elLazyInit: true,
      style: this.getCommentStyle(),
      userId: String(item.user_id ?? item.userId ?? ''),
      diggCount: Number(item.digg_count ?? item.diggCount ?? 0) || 0,
      diggType: Number(item.digg_type ?? item.diggType ?? 0) ? 1 : 0,
      showDigg: Boolean(item.show_digg ?? item.showDigg)
    }
    this.commentCache.set(id, comment)
    return comment
  }

  private updateUserUi() {
    if (!this.inputEl) return
    const loggedIn = Boolean(userStore().isLogin)
    this.inputEl.contentEditable = loggedIn ? 'true' : 'false'
    this.inputEl.dataset.placeholder = loggedIn
      ? '发一条友好的弹幕吧'
      : '登录后可发布弹幕'
  }

  private updateToggleUi() {
    if (!this.rootEl) return
    this.rootEl.dataset.state = this.enabled ? 'active' : 'inactive'
    this.rootEl.classList.toggle('is-off', !this.enabled)
    if (this.toggleBtn) {
      this.toggleBtn.setAttribute('aria-pressed', String(this.enabled))
      this.toggleBtn.setAttribute(
        'aria-label',
        this.enabled ? '关闭弹幕' : '开启弹幕'
      )
    }
    if (this.toggleTooltipText) {
      this.toggleTooltipText.textContent = this.enabled ? '关闭弹幕' : '开启弹幕'
    }
  }

  private renderSettingsDots() {
    const fill = (el: HTMLElement | null, count: number) => {
      if (!el) return
      el.innerHTML = ''
      for (let i = 0; i < count; i++) {
        const dot = document.createElement('i')
        dot.dataset.index = String(i)
        el.appendChild(dot)
      }
    }
    fill(this.regionDots, REGION_OPTIONS.length)
    fill(this.fontDots, FONT_OPTIONS_MID.length)
    fill(this.speedDots, SPEED_OPTIONS.length)
  }

  private updateDots(el: HTMLElement | null, activeIndex: number) {
    if (!el) return
    Array.from(el.children).forEach((child, index) => {
      child.classList.toggle('is-active', index <= activeIndex)
      child.classList.toggle('is-current', index === activeIndex)
    })
  }

  private syncSettingsUi() {
    if (this.opacityRange) this.opacityRange.value = String(this.opacity)
    if (this.opacityValue) this.opacityValue.textContent = `${this.opacity}%`
    if (this.opacityTrack) {
      const percent = ((this.opacity - 20) / (100 - 20)) * 100
      this.opacityTrack.style.width = `${clamp(percent, 0, 100)}%`
    }

    const maxRegion = REGION_OPTIONS.length - 1
    this.regionIndex = clamp(this.regionIndex, 0, maxRegion)
    if (this.regionRange) this.regionRange.value = String(this.regionIndex)
    if (this.regionValue) {
      this.regionValue.textContent = REGION_OPTIONS[this.regionIndex].desc
    }
    if (this.regionTrack) {
      this.regionTrack.style.width = `${(this.regionIndex / maxRegion) * 100}%`
    }
    this.updateDots(this.regionDots, this.regionIndex)

    const maxFont = FONT_OPTIONS_MID.length - 1
    this.fontIndex = clamp(this.fontIndex, 0, maxFont)
    if (this.fontRange) this.fontRange.value = String(this.fontIndex)
    if (this.fontValue) {
      this.fontValue.textContent = FONT_OPTIONS_MID[this.fontIndex].desc
    }
    if (this.fontTrack) {
      this.fontTrack.style.width = `${(this.fontIndex / maxFont) * 100}%`
    }
    this.updateDots(this.fontDots, this.fontIndex)

    const maxSpeed = SPEED_OPTIONS.length - 1
    this.speedIndex = clamp(this.speedIndex, 0, maxSpeed)
    if (this.speedRange) this.speedRange.value = String(this.speedIndex)
    if (this.speedValue) {
      this.speedValue.textContent = SPEED_OPTIONS[this.speedIndex].desc
    }
    if (this.speedTrack) {
      this.speedTrack.style.width = `${(this.speedIndex / maxSpeed) * 100}%`
    }
    this.updateDots(this.speedDots, this.speedIndex)
  }

  private applyOpacityConf() {
    const danmu = this.getDanmuPlugin()
    if (!danmu) return
    danmu.setOpacity(clamp(this.opacity, 20, 100) / 100)
  }

  private applyFontConf() {
    const danmu = this.getDanmuPlugin()
    if (!danmu) return
    danmu.setFontSize(this.getFontPx(), this.getFontChannelSize())
  }

  private applyRegionConf() {
    const danmu = this.getDanmuPlugin()
    if (!danmu) return
    const region = REGION_OPTIONS[this.regionIndex] || REGION_OPTIONS[0]
    const area: Record<string, any> = { start: 0, end: region.value }
    if (this.regionIndex === 0 || this.regionIndex === 1) {
      area.lines = this.regionIndex + 1
    }
    danmu.setArea?.(area)
  }

  private applySpeedConf() {
    const danmu = this.getDanmuPlugin()
    if (!danmu) return
    const player = this.player as any
    const playbackRate =
      Number(player?.playbackRate) > 0 ? Number(player.playbackRate) : 1
    const duration = this.getSpeedMs() / playbackRate
    if (typeof danmu.setAllDuration === 'function') {
      danmu.setAllDuration('scroll', duration)
    } else if (duration && this.getDanmuJs()?.setAllDuration) {
      this.getDanmuJs().setAllDuration('scroll', duration)
    }
  }

  private applyConf() {
    this.applyOpacityConf()
    this.applyFontConf()
    this.applyRegionConf()
    this.applySpeedConf()
  }

  private startDanmu() {
    const danmu = this.getDanmuPlugin()
    if (!danmu || this.danmuActive) return
    this.bindDanmuEvents()
    danmu.start()
    this.danmuActive = true
    this.applyConf()
  }

  private stopDanmu() {
    const danmu = this.getDanmuPlugin()
    if (!danmu || !this.danmuActive) return
    this.hideBubble(false)
    danmu.stop()
    this.danmuActive = false
  }

  private bindDanmuEvents = () => {
    const danmu = this.getDanmuJs()
    if (!danmu || danmu === this.boundDanmu) return
    this.unbindDanmuEvents()
    this.boundDanmu = danmu
    danmu.on?.('bullet_hover', this.handleBulletHover)
    danmu.on?.('bullet_remove', this.handleBulletRemove)
    danmu.hooks?.({
      bulletCreateEl: this.handleBulletCreateEl,
      bulletAttached: this.handleBulletAttached
    })
    const container = danmu.container as HTMLElement | undefined
    if (container) {
      container.addEventListener('click', this.handleDanmuLayerClick)
      container.addEventListener('pointerdown', this.handleDanmuLayerPointerDown)
      container.addEventListener('mousedown', this.handleDanmuLayerPointerDown)
      container.addEventListener('touchstart', this.handleDanmuLayerPointerDown, {
        passive: true
      })
    }
  }

  private unbindDanmuEvents = () => {
    const danmu = this.boundDanmu
    if (!danmu) return
    danmu.off?.('bullet_hover', this.handleBulletHover)
    danmu.off?.('bullet_remove', this.handleBulletRemove)
    const container = danmu.container as HTMLElement | undefined
    if (container) {
      container.removeEventListener('click', this.handleDanmuLayerClick)
      container.removeEventListener('pointerdown', this.handleDanmuLayerPointerDown)
      container.removeEventListener('mousedown', this.handleDanmuLayerPointerDown)
      container.removeEventListener('touchstart', this.handleDanmuLayerPointerDown)
    }
    this.boundDanmu = null
  }

  private handleBulletCreateEl = (options: any) => {
    const el = document.createElement('div')
    el.className = 'douyin-danmaku-bullet'
    if (options?.id !== undefined && options?.id !== null) {
      el.dataset.danmuId = String(options.id)
    }
    el.appendChild(
      this.createRichTextFragment(
        String(options?.txt ?? ''),
        'douyin-danmaku-bullet-emoji'
      )
    )
    return el
  }

  private handleBulletAttached = (options: any, el: any) => {
    if (!(el instanceof HTMLElement)) return
    el.classList.add('douyin-danmaku-bullet')
    if (options?.id !== undefined && options?.id !== null) {
      el.dataset.danmuId = String(options.id)
    }
  }

  private renderDanmakuBulletContent(el: HTMLElement, text: string) {
    el.textContent = ''
    el.appendChild(
      this.createRichTextFragment(text, 'douyin-danmaku-bullet-emoji')
    )
  }

  private refreshDanmakuEmojiRendering() {
    const danmu = this.getDanmuJs()
    const queue = Array.isArray(danmu?.main?.queue) ? danmu.main.queue : []
    queue.forEach((bullet: any) => {
      const el = bullet?.el as HTMLElement | undefined
      if (!el || !el.isConnected) return
      if (this.activeBubble?.el === el) return
      const text = String(bullet?.options?.txt ?? '')
      if (text) this.renderDanmakuBulletContent(el, text)
    })
  }

  private findBulletByEl(el: HTMLElement) {
    const danmu = this.getDanmuJs()
    const queue = Array.isArray(danmu?.main?.queue) ? danmu.main.queue : []
    return queue.find((bullet: any) => bullet?.el === el) || null
  }

  private handleBulletHover = (payload: any) => {
    if (this.isDestroyed || this.reportOpen) return
    const bullet = payload?.bullet
    if (!bullet?.el) return
    const id = String(bullet.id ?? bullet.options?.id ?? '')
    if (!id) return
    if (this.activeBubble) return
    this.showBubble(bullet)
  }

  private handleBulletRemove = (payload: any) => {
    const bullet = payload?.bullet
    if (!bullet) return
    const id = String(bullet.id ?? bullet.options?.id ?? '')
    if (this.activeBubble?.id === id) {
      this.hideBubble(false)
    }
  }

  private handleDanmuLayerPointerDown = (e: Event) => {
    const target = e.target as HTMLElement | null
    if (target?.closest?.('.douyin-danmaku-bullet')) {
      e.stopPropagation()
    }
  }

  private handleDanmuLayerClick = (e: MouseEvent) => {
    const target = e.target as HTMLElement | null
    const el = target?.closest?.('.douyin-danmaku-bullet') as HTMLElement | null
    if (!el) return
    if (this.reportOpen) return
    if (this.activeBubble?.el === el) {
      e.stopPropagation()
      return
    }
    const bullet = this.findBulletByEl(el)
    if (!bullet) return
    e.stopPropagation()
    e.preventDefault()
    this.showBubble(bullet)
  }

  private handleDocumentPointerDown = (e: PointerEvent) => {
    const active = this.activeBubble
    if (!active || this.reportOpen) return
    const target = e.target as Node | null
    if (target && active.el.contains(target)) return
    if (
      this.reportOverlay &&
      !this.reportOverlay.hidden &&
      target &&
      this.reportOverlay.contains(target)
    ) {
      return
    }
    this.hideBubble()
  }

  private handleDocumentPointerMove = (e: PointerEvent) => {
    const active = this.activeBubble
    if (!active || this.reportOpen) return
    const related = e.target as Node | null
    if (related && active.el.contains(related)) return
    const rect = active.el.getBoundingClientRect()
    if (
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom
    ) {
      return
    }
    this.hideBubble()
  }

  private formatDiggCount(count: number) {
    return count > 9999 ? `${(count / 10000).toFixed(1)}万` : String(count)
  }

  private createBubbleAction(
    action: string,
    iconPath: string,
    label: string
  ) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'douyin-danmaku-bubble-action'
    btn.dataset.action = action
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('viewBox', '0 0 24 24')
    svg.setAttribute('width', '24')
    svg.setAttribute('height', '24')
    svg.setAttribute('aria-hidden', 'true')
    svg.setAttribute('focusable', 'false')
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    path.setAttribute('d', iconPath)
    path.setAttribute('fill', 'currentColor')
    path.setAttribute('fill-rule', 'evenodd')
    path.setAttribute('clip-rule', 'evenodd')
    svg.appendChild(path)
    btn.appendChild(svg)
    const text = document.createElement('span')
    text.className = 'douyin-danmaku-bubble-action-text'
    text.textContent = label
    btn.appendChild(text)
    return btn
  }

  private showBubble(bullet: any) {
    const danmu = this.getDanmuJs()
    const el = bullet?.el as HTMLElement | undefined
    if (!danmu || !el) return
    const id = String(bullet.id ?? bullet.options?.id ?? '')
    if (!id) return
    if (this.activeBubble) this.hideBubble()
    const opts = bullet.options || {}
    const cached = this.commentCache.get(id)
    const text = String(opts.txt ?? cached?.txt ?? el.textContent ?? '')
    const comment: DanmuComment = {
      id,
      txt: text,
      start: cached?.start,
      duration: Number(cached?.duration ?? opts.duration ?? 0),
      mode: cached?.mode || 'scroll',
      style: cached?.style || {},
      userId: String(opts.userId ?? opts.user_id ?? cached?.userId ?? ''),
      diggCount:
        Number(opts.diggCount ?? opts.digg_count ?? cached?.diggCount ?? 0) || 0,
      diggType: Number(
        opts.diggType ?? opts.digg_type ?? cached?.diggType ?? 0
      )
        ? 1
        : 0,
      showDigg: Boolean(
        opts.showDigg ?? opts.show_digg ?? cached?.showDigg ?? false
      )
    }
    this.commentCache.set(id, comment)
    const currentUid = String(userStore().userInfo?.user?.uid ?? '')
    const isOwn = Boolean(
      currentUid && comment.userId && currentUid === comment.userId
    )

    try {
      danmu.freezeComment?.(id)
    } catch (error) {
      console.warn('[danmaku] 冻结弹幕失败', error)
    }

    el.textContent = ''
    el.classList.add('douyin-danmaku-bullet', 'is-hovered')
    const textEl = document.createElement('span')
    textEl.className = 'douyin-danmaku-bubble-text'
    textEl.dataset.action = 'like'
    textEl.appendChild(
      this.createRichTextFragment(text, 'douyin-danmaku-bullet-emoji')
    )
    el.appendChild(textEl)

    const likeBtn = this.createBubbleAction(
      'like',
      DANMAKU_LIKE_PATH,
      comment.diggCount && comment.diggCount > 0
        ? this.formatDiggCount(comment.diggCount)
        : '喜欢'
    )
    likeBtn.classList.toggle('is-liked', comment.diggType === 1)
    el.appendChild(likeBtn)

    if (isOwn) {
      el.appendChild(
        this.createBubbleAction('delete', DANMAKU_DELETE_PATH, '删除')
      )
    } else {
      el.appendChild(
        this.createBubbleAction('report', DANMAKU_REPORT_PATH, '举报')
      )
    }

    const active: ActiveDanmaku = {
      bullet,
      el,
      id,
      text,
      comment,
      isOwn,
      liking: false,
      deleting: false,
      onClick: (e: MouseEvent) => {
        e.stopPropagation()
        if (this.activeBubble?.id !== id) return
        const target = e.target as HTMLElement | null
        const actionEl = target?.closest?.('[data-action]') as HTMLElement | null
        const action = actionEl?.dataset.action
        if (action === 'like') this.toggleDanmakuLike(active)
        else if (action === 'report') this.openReportModal(active)
        else if (action === 'delete') this.deleteDanmaku(active)
      }
    }
    this.activeBubble = active
    el.addEventListener('click', active.onClick)
    const container = (el.parentElement || danmu.container) as HTMLElement | undefined
    if (container) this.clampBubblePosition(el, container)
  }

  private clampBubblePosition(el: HTMLElement, container: HTMLElement) {
    const adjust = () => {
      if (!el.isConnected) return
      const containerRect = container.getBoundingClientRect()
      const bubbleRect = el.getBoundingClientRect()
      if (!containerRect.width || !bubbleRect.width) return
      const edgeMargin = 8
      let delta = 0
      if (bubbleRect.right > containerRect.right - edgeMargin) {
        delta = containerRect.right - edgeMargin - bubbleRect.right
      } else if (bubbleRect.left < containerRect.left + edgeMargin) {
        delta = containerRect.left + edgeMargin - bubbleRect.left
      }
      if (delta) {
        const currentLeft = parseFloat(el.style.left) || 0
        el.style.left = `${Math.max(0, currentLeft + delta)}px`
      }
    }
    adjust()
    requestAnimationFrame(() => {
      if (this.activeBubble?.el === el) adjust()
    })
    setTimeout(() => {
      if (this.activeBubble?.el === el) adjust()
    }, 120)
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (this.activeBubble?.el === el) adjust()
      })
    }
  }

  private hideBubble(restart = true) {
    const active = this.activeBubble
    if (!active) return
    this.activeBubble = null
    const el = active.el
    el.removeEventListener('click', active.onClick)
    el.classList.remove('is-hovered')
    if (el.isConnected) {
      this.renderDanmakuBulletContent(el, active.text)
      el.style.removeProperty('z-index')
    }
    if (restart) {
      const danmu = this.getDanmuJs()
      if (danmu && typeof danmu.restartComment === 'function') {
        danmu.restartComment(active.id)
      }
    }
  }

  private updateBubbleLikeUi(active: ActiveDanmaku) {
    const btn = active.el.querySelector(
      '.douyin-danmaku-bubble-action[data-action="like"]'
    ) as HTMLElement | null
    if (!btn) return
    const label = btn.querySelector('.douyin-danmaku-bubble-action-text')
    if (label) {
      label.textContent =
        active.comment.diggCount && active.comment.diggCount > 0
          ? this.formatDiggCount(active.comment.diggCount)
          : '喜欢'
    }
    btn.classList.toggle('is-liked', active.comment.diggType === 1)
  }

  private syncDiggState(id: string, diggType: number, diggCount: number) {
    const cached = this.commentCache.get(id)
    if (cached) {
      cached.diggType = diggType
      cached.diggCount = diggCount
    }
    const danmu = this.getDanmuJs()
    const data = Array.isArray(danmu?.main?.data) ? danmu.main.data : []
    data.forEach((item: any) => {
      if (String(item?.id ?? '') === id) {
        item.diggType = diggType
        item.diggCount = diggCount
      }
    })
    const queue = Array.isArray(danmu?.main?.queue) ? danmu.main.queue : []
    queue.forEach((bullet: any) => {
      const oid = String(bullet?.id ?? bullet?.options?.id ?? '')
      if (oid === id && bullet?.options) {
        bullet.options.diggType = diggType
        bullet.options.diggCount = diggCount
      }
    })
    this.listData.forEach((item) => {
      if (String(item?.danmaku_id ?? item?.id ?? '') === id) {
        item.digg_type = diggType
        item.digg_count = diggCount
      }
    })
  }

  private async toggleDanmakuLike(active: ActiveDanmaku) {
    if (!userStore().isLogin) {
      Toast.warning('请先登录后为弹幕点赞')
      return
    }
    if (active.liking) return
    const prevType = active.comment.diggType === 1 ? 1 : 0
    const prevCount = Number(active.comment.diggCount || 0)
    const nextType = prevType ? 0 : 1
    const nextCount = Math.max(0, prevCount + (nextType ? 1 : -1))
    active.liking = true
    active.comment.diggType = nextType
    active.comment.diggCount = nextCount
    this.syncDiggState(active.id, nextType, nextCount)
    this.updateBubbleLikeUi(active)
    try {
      const res = await apis.diggDanmaku({
        danmaku_id: active.id,
        aweme_id: this.awemeId,
        action_type: nextType as 0 | 1,
        enter_from: 'video_detail',
        previous_page: 'video_detail'
      })
      if (res?.status_code === 0) return
      active.comment.diggType = prevType
      active.comment.diggCount = prevCount
      this.syncDiggState(active.id, prevType, prevCount)
      if (res?.status_code === 8) {
        Toast.warning('请先登录后为弹幕点赞')
      } else {
        Toast.error(res?.status_msg || '操作失败，请稍后重试')
      }
    } catch (error) {
      console.warn('[danmaku] 弹幕点赞失败', error)
      active.comment.diggType = prevType
      active.comment.diggCount = prevCount
      this.syncDiggState(active.id, prevType, prevCount)
      Toast.error('操作失败，请稍后重试')
    } finally {
      active.liking = false
      if (this.activeBubble?.id === active.id) this.updateBubbleLikeUi(active)
    }
  }

  private async deleteDanmaku(active: ActiveDanmaku) {
    if (!userStore().isLogin) {
      Toast.warning('请先登录')
      return
    }
    if (active.deleting) return
    active.deleting = true
    try {
      const res = await apis.deleteDanmaku({
        danmaku_id: active.id,
        user_type: active.isOwn ? 1 : 2
      })
      if (res?.status_code === 0) {
        const danmu = this.getDanmuJs()
        this.hideBubble(false)
        danmu?.removeComment?.(active.id)
        this.commentCache.delete(active.id)
        this.listData = this.listData.filter(
          (item) => String(item?.danmaku_id ?? item?.id ?? '') !== active.id
        )
        Toast.success('已删除弹幕')
      } else if (res?.status_code === 8) {
        Toast.warning('请先登录')
      } else {
        Toast.error(res?.status_msg || '删除失败，请稍后重试')
      }
    } catch (error) {
      console.warn('[danmaku] 删除弹幕失败', error)
      Toast.error('删除失败，请稍后重试')
    } finally {
      active.deleting = false
    }
  }

  private openReportModal(active: ActiveDanmaku) {
    if (!userStore().isLogin) {
      Toast.warning('请先登录后举报弹幕')
      return
    }
    this.createReportModal()
    this.reportComment = active.comment
    this.reportOpen = true
    this.reportSelectedReason = ''
    if (this.reportTextarea) this.reportTextarea.value = ''
    this.updateReportForm()
    if (this.reportOverlay) this.reportOverlay.hidden = false
  }

  private createReportModal() {
    if (this.reportOverlay) return
    const cols: string[][] = [[], [], []]
    DANMAKU_REPORT_REASONS.forEach((reason, index) => {
      cols[index % 3].push(reason)
    })
    const reasonsHtml = cols
      .map(
        (col) =>
          `<div class="douyin-danmaku-report-col">${col
            .map(
              (reason) =>
                `<button type="button" class="douyin-danmaku-report-reason" data-reason="${reason}" role="radio" aria-checked="false">
                  <span class="douyin-danmaku-report-radio"></span>
                  <span class="douyin-danmaku-report-reason-text">${reason}</span>
                </button>`
            )
            .join('')}</div>`
      )
      .join('')
    const overlay = document.createElement('div')
    overlay.className = 'douyin-danmaku-report-overlay'
    overlay.hidden = true
    overlay.innerHTML = `<div class="douyin-danmaku-report-modal" role="dialog" aria-modal="true" aria-label="举报弹幕">
      <div class="douyin-danmaku-report-header">
        <span class="douyin-danmaku-report-title">举报弹幕</span>
        <button class="douyin-danmaku-report-close" type="button" aria-label="关闭">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" focusable="false">
            <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"></path>
          </svg>
        </button>
      </div>
      <div class="douyin-danmaku-report-reasons" role="radiogroup">${reasonsHtml}</div>
      <div class="douyin-danmaku-report-textarea-wrap">
        <textarea class="douyin-danmaku-report-textarea" maxlength="${DANMAKU_REPORT_MAX_LENGTH}" placeholder="请详细描述举报原因，便于平台判断违规情况"></textarea>
        <span class="douyin-danmaku-report-count">0/${DANMAKU_REPORT_MAX_LENGTH}</span>
      </div>
      <button class="douyin-danmaku-report-submit" type="button" disabled>提交</button>
    </div>`
    document.body.appendChild(overlay)
    this.reportOverlay = overlay
    this.reportReasonsEl = overlay.querySelector('.douyin-danmaku-report-reasons')
    this.reportTextarea = overlay.querySelector('.douyin-danmaku-report-textarea')
    this.reportCountEl = overlay.querySelector('.douyin-danmaku-report-count')
    this.reportSubmitBtn = overlay.querySelector('.douyin-danmaku-report-submit')

    const modal = overlay.querySelector('.douyin-danmaku-report-modal') as HTMLElement | null
    const stop = (e: Event) => e.stopPropagation()
    modal?.addEventListener('click', stop)
    modal?.addEventListener('mousedown', stop)
    modal?.addEventListener('pointerdown', stop)
    modal?.addEventListener('touchstart', stop, { passive: true })
    modal?.addEventListener('wheel', stop, { passive: true })
    modal?.addEventListener('keydown', stop)
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) this.closeReportModal()
    })
    overlay.querySelector('.douyin-danmaku-report-close')?.addEventListener(
      'click',
      this.closeReportModal
    )
    this.reportReasonsEl?.addEventListener('click', (e) => {
      const target = e.target as HTMLElement | null
      const btn = target?.closest?.('.douyin-danmaku-report-reason') as HTMLElement | null
      if (!btn) return
      this.reportSelectedReason = btn.dataset.reason || ''
      this.updateReportForm()
    })
    this.reportTextarea?.addEventListener('input', () => {
      this.updateReportForm()
    })
    this.reportSubmitBtn?.addEventListener('click', this.handleReportSubmit)
  }

  private updateReportForm() {
    if (this.reportReasonsEl) {
      this.reportReasonsEl
        .querySelectorAll<HTMLElement>('.douyin-danmaku-report-reason')
        .forEach((btn) => {
          const selected = btn.dataset.reason === this.reportSelectedReason
          btn.classList.toggle('is-selected', selected)
          btn.setAttribute('aria-checked', String(selected))
        })
    }
    if (this.reportCountEl && this.reportTextarea) {
      this.reportCountEl.textContent = `${this.reportTextarea.value.length}/${DANMAKU_REPORT_MAX_LENGTH}`
    }
    if (this.reportSubmitBtn) {
      this.reportSubmitBtn.disabled =
        !this.reportSelectedReason || this.reportSubmitting
      this.reportSubmitBtn.classList.toggle('is-loading', this.reportSubmitting)
    }
  }

  private handleReportSubmit = async () => {
    if (this.reportSubmitting) return
    const reason = this.reportSelectedReason
    const comment = this.reportComment
    if (!reason || !comment) return
    this.reportSubmitting = true
    this.updateReportForm()
    try {
      const res = await apis.reportDanmaku({
        danmaku_id: comment.id,
        aweme_id: this.awemeId,
        reason,
        content: this.reportTextarea?.value.trim() || '',
        danmaku_user_id: comment.userId || ''
      })
      if (res?.status_code === 0) {
        Toast.success('提交成功，我们将尽快受理')
        this.closeReportModal()
      } else if (res?.status_code === 2159) {
        Toast.info('你已举报过该内容，请稍后再试')
      } else if (res?.status_code === 8) {
        Toast.warning('请先登录后举报弹幕')
      } else {
        Toast.error(res?.status_msg || '提交失败，请稍后再试')
      }
    } catch (error) {
      console.warn('[danmaku] 举报弹幕失败', error)
      Toast.error('提交失败，请稍后再试')
    } finally {
      this.reportSubmitting = false
      this.updateReportForm()
    }
  }

  private closeReportModal = () => {
    if (!this.reportOverlay || this.reportOverlay.hidden) {
      this.reportOpen = false
      return
    }
    this.reportOverlay.hidden = true
    this.reportOpen = false
    this.reportComment = null
    this.reportSelectedReason = ''
    this.reportSubmitting = false
    if (this.reportTextarea) this.reportTextarea.value = ''
    this.updateReportForm()
    this.hideBubble()
  }

  private setEnabled(enabled: boolean, persist = true) {
    this.enabled = enabled
    this.updateToggleUi()
    if (enabled) {
      if (this.isDestroyed) return
      this.startDanmu()
      this.ensureConfLoaded()
      this.tick(true)
    } else {
      this.stopDanmu()
    }
    if (persist && this.confLoaded) {
      this.saveConfDebounced()
    }
  }

  private getDurationMs() {
    if (this.durationMs > 0) return this.durationMs
    const player = this.player as any
    const duration = Number(player?.duration)
    if (Number.isFinite(duration) && duration > 0) {
      this.durationMs = Math.round(duration * 1000)
    }
    return this.durationMs
  }

  private handleLoadedData = () => {
    this.getDurationMs()
  }

  private handlePlay = () => {
    this.updateUserUi()
    if (!this.enabled) return
    this.bindDanmuEvents()
    this.startDanmu()
    this.ensureConfLoaded()
    this.tick(true)
  }

  private handleTimeUpdate = () => {
    if (!this.enabled) return
    this.tick()
  }

  private handleSeeked = () => {
    if (!this.enabled) return
    this.tick(true)
  }

  private async ensureConfLoaded() {
    if (this.confLoaded || this.confLoading || !this.awemeId) return
    this.confLoading = true
    try {
      const res = await apis.getDanmakuConf(this.awemeId, {
        conf_end_type: 4,
        hardware_concurrency: 8
      })
      const conf = res?.conf_list?.[0]
      if (conf) {
        if (typeof conf.opacity === 'number') {
          this.opacity = clamp(Math.round(conf.opacity), 20, 100)
        }
        if (typeof conf.font_size === 'number') {
          const idx = FONT_OPTIONS_MID.findIndex(
            (item) => item.key === conf.font_size
          )
          if (idx >= 0) this.fontIndex = idx
        }
        if (typeof conf.speed === 'number') {
          const idx = SPEED_OPTIONS.findIndex(
            (item) => item.key === conf.speed
          )
          if (idx >= 0) this.speedIndex = idx
        }
        if (typeof conf.region === 'number') {
          const idx = REGION_OPTIONS.findIndex(
            (item) => item.key === conf.region
          )
          if (idx >= 0) this.regionIndex = idx
        }
        if (typeof conf.simplified_mode_switch === 'boolean') {
          this.simplifiedMode = conf.simplified_mode_switch
        }
        this.syncSettingsUi()
        this.applyConf()
        if (conf.switch === false || conf.switch === 0) {
          this.setEnabled(false, false)
        }
      }
    } catch (error) {
      console.warn('[danmaku] 获取弹幕配置失败', error)
    } finally {
      this.confLoading = false
      this.confLoaded = true
    }
  }

  private tick(force = false) {
    if (
      this.isDestroyed ||
      !this.enabled ||
      !this.awemeId ||
      this.listFallbackActive
    ) {
      return
    }
    const player = this.player as any
    const duration = this.getDurationMs()
    if (!duration) return
    const now = Date.now()
    if (!force && now - this.lastTickAt < 400) return
    this.lastTickAt = now

    const currentMs = Math.max(
      0,
      Math.min(duration, Math.round((Number(player?.currentTime) || 0) * 1000))
    )
    const segStart = Math.floor(currentMs / SEGMENT_MS) * SEGMENT_MS
    if (!this.segmentLoaded.has(segStart)) {
      this.loadSegment(segStart, duration)
      return
    }
    const segEnd = Math.min(segStart + SEGMENT_MS, duration)
    if (segEnd - currentMs < PREFETCH_THRESHOLD_MS) {
      const nextStart = segStart + SEGMENT_MS
      if (nextStart < duration) {
        this.loadSegment(nextStart, duration)
      }
    }
  }

  private async loadSegment(startMs: number, duration: number) {
    if (
      this.segmentLoaded.has(startMs) ||
      this.segmentLoading.has(startMs) ||
      this.isDestroyed ||
      this.listFallbackActive
    ) {
      return
    }
    this.segmentLoading.add(startMs)
    try {
      const endMs = Math.min(startMs + SEGMENT_MS, duration)
      const res = await apis.getDanmakuV2({
        item_id: this.awemeId,
        group_id: this.awemeId,
        duration,
        start_time: startMs,
        end_time: endMs,
        has_total: startMs === 0 ? 1 : 0,
        total: this.total || 0
      })
      if (this.isDestroyed) return
      if (res?.status_code !== 0 && !Array.isArray(res?.danmaku_list)) {
        return
      }
      if (typeof res.total === 'number' && res.total > 0) {
        this.total = res.total
      }
      const list = Array.isArray(res.danmaku_list) ? res.danmaku_list : []
      if (!list.length && startMs === 0) {
        // get_v2 返回空时（部分视频/接口风控会返回 total=0），降级用弹幕列表接口取全量弹幕
        await this.loadDanmakuListFallback()
        this.segmentLoaded.add(startMs)
        return
      }
      const comments = list
        .filter((item) => item && item.text)
        .map((item) => this.mapComment(item))
      if (comments.length) {
        this.getDanmuPlugin()?.updateComments(comments, false)
      }
      this.segmentLoaded.add(startMs)
    } catch (error) {
      console.warn('[danmaku] 获取弹幕数据失败', error)
    } finally {
      this.segmentLoading.delete(startMs)
    }
  }

  private async loadDanmakuListFallback() {
    if (this.listFallbackLoading || this.listFallbackLoaded) return
    this.listFallbackLoading = true
    this.listFallbackActive = true
    this.segmentLoaded.add(0)
    try {
      const seen = new Set<string>()
      const pageSize = 20
      for (let page = 0; page < 30; page++) {
        const res = await apis.getDanmakuList({
          item_id: this.awemeId,
          offset: page * pageSize,
          count: pageSize
        })
        if (this.isDestroyed) return
        const items = Array.isArray(res?.danmaku_list) ? res.danmaku_list : []
        const fresh: Record<string, any>[] = []
        items.forEach((item: Record<string, any>) => {
          if (!item || !item.text) return
          const id = String(item.danmaku_id || item.id || '')
          if (id && seen.has(id)) return
          if (id) seen.add(id)
          fresh.push(item)
        })
        // 逐页渲染，首屏数据到达后立即展示，避免等待全部翻页完成
        if (fresh.length) {
          const comments = fresh.map((item) => this.mapComment(item))
          this.getDanmuPlugin()?.updateComments(comments, false)
        }
        const hasMore = res?.has_more
        const more =
          typeof hasMore === 'boolean'
            ? hasMore
            : typeof hasMore === 'number'
              ? hasMore !== 0
              : items.length >= pageSize
        if (!more || !items.length) break
      }
      if (this.isDestroyed) return
      this.listFallbackLoaded = true
    } catch (error) {
      console.warn('[danmaku] 弹幕列表降级加载失败', error)
    } finally {
      this.listFallbackLoading = false
    }
  }

  private handleIconBtnPointerDown = (e: Event) => {
    ;(e.currentTarget as HTMLElement | null)?.classList.add('is-pressing')
  }

  private clearIconBtnPressing = (e: Event) => {
    ;(e.currentTarget as HTMLElement | null)?.classList.remove('is-pressing')
  }

  private handleToggle = (e: Event) => {
    e.stopPropagation()
    this.setEnabled(!this.enabled)
  }

  private handleSettingsClick = (e: Event) => {
    e.stopPropagation()
    this.openSettingsPanel()
  }

  private handleSettingsEnter = () => {
    if (this.settingsHoverTimer) {
      clearTimeout(this.settingsHoverTimer)
      this.settingsHoverTimer = null
    }
    this.openSettingsPanel()
  }

  private handleSettingsLeave = () => {
    if (this.settingsHoverTimer) clearTimeout(this.settingsHoverTimer)
    this.settingsHoverTimer = setTimeout(() => {
      this.settingsHoverTimer = null
      this.closeSettingsPanel()
    }, 160)
  }

  private openSettingsPanel() {
    if (!this.settingsPanel) return
    this.closeEmojiPanel()
    if (this.settingsPanel.hidden) {
      this.settingsPanel.hidden = false
      this.settingsBtn?.classList.add('is-active')
      this.ensureConfLoaded()
      if (this.settingsBtn && this.rootEl) {
        const btnRect = this.settingsBtn.getBoundingClientRect()
        const barRect = this.rootEl.getBoundingClientRect()
        this.settingsPanel.style.left = `${btnRect.left - barRect.left - 118}px`
      }
      this.syncSettingsUi()
    }
  }

  private closeSettingsPanel() {
    if (!this.settingsPanel || this.settingsPanel.hidden) return
    this.settingsPanel.hidden = true
    this.settingsBtn?.classList.remove('is-active')
  }

  private handleDocumentClick = (e: MouseEvent) => {
    const target = e.target as Node | null
    if (this.settingsPanel && !this.settingsPanel.hidden) {
      if (!this.settingsPanel.contains(target)) {
        this.settingsPanel.hidden = true
        this.settingsBtn?.classList.remove('is-active')
      }
    }
    if (this.emojiPanel && !this.emojiPanel.hidden) {
      if (
        !this.emojiPanel.contains(target) &&
        !(target instanceof Element && target.closest('.douyin-danmaku-emoji-btn'))
      ) {
        this.closeEmojiPanel()
      }
    }
  }

  private handleGlobalKeydown = (e: KeyboardEvent) => {
    if (
      e.defaultPrevented ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.isComposing
    ) {
      return
    }
    if (e.key === 'Escape') {
      if (this.reportOpen) {
        e.preventDefault()
        this.closeReportModal()
        return
      }
      if (this.activeBubble) {
        e.preventDefault()
        this.hideBubble()
        return
      }
      return
    }
    if (e.key.toLowerCase() !== 'b') return
    const target = e.target as HTMLElement | null
    if (
      target &&
      (target.isContentEditable ||
        /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
    ) {
      return
    }
    if (this.listOverlay && !this.listOverlay.hidden) return
    if (!this.rootEl || this.isDestroyed) return
    const rect = this.rootEl.getBoundingClientRect()
    if (
      rect.width <= 0 ||
      rect.height <= 0 ||
      rect.bottom < 0 ||
      rect.top > window.innerHeight ||
      rect.right < 0 ||
      rect.left > window.innerWidth
    ) {
      return
    }
    e.preventDefault()
    this.setEnabled(!this.enabled)
  }

  private handleInputWrapClick = (e: MouseEvent) => {
    this.updateUserUi()
    const target = e.target as HTMLElement
    if (target.closest('button')) return
    if (!userStore().isLogin) {
      Toast.warning('请先登录后发布弹幕')
      return
    }
    this.inputEl?.focus()
  }

  private handleInputChange = () => {
    this.inputEl?.classList.remove('is-error')
  }

  private handleInputPaste = (e: ClipboardEvent) => {
    e.preventDefault()
    const text = e.clipboardData?.getData('text/plain')?.replace(/\s+/g, ' ') || ''
    if (!text) return
    const sel = window.getSelection()
    if (!sel || !sel.rangeCount) return
    const range = sel.getRangeAt(0)
    range.deleteContents()
    const node = document.createTextNode(text)
    range.insertNode(node)
    range.setStartAfter(node)
    range.collapse(true)
    sel.removeAllRanges()
    sel.addRange(range)
    this.handleInputChange()
  }

  private handleInputKeydown = (e: KeyboardEvent) => {
    e.stopPropagation()
    if (e.key === 'Enter') {
      e.preventDefault()
      this.handleSend()
    } else if (e.key === 'Escape') {
      this.closeEmojiPanel()
      this.inputEl?.blur()
    }
  }

  private handleOpacityInput = () => {
    if (!this.opacityRange) return
    this.opacity = Number(this.opacityRange.value) || DEFAULT_OPACITY
    this.syncSettingsUi()
    this.applyOpacityConf()
  }

  private handleRegionInput = () => {
    if (!this.regionRange) return
    this.regionIndex = Number(this.regionRange.value)
    this.syncSettingsUi()
    this.applyRegionConf()
  }

  private handleFontInput = () => {
    if (!this.fontRange) return
    this.fontIndex = Number(this.fontRange.value)
    this.syncSettingsUi()
    this.applyFontConf()
  }

  private handleSpeedInput = () => {
    if (!this.speedRange) return
    this.speedIndex = Number(this.speedRange.value)
    this.syncSettingsUi()
    this.applySpeedConf()
  }

  private handleSettingCommit = () => {
    this.syncSettingsUi()
    this.applyConf()
    this.saveConfDebounced()
  }

  private handleResetSettings = (e: Event) => {
    e.stopPropagation()
    this.opacity = DEFAULT_OPACITY
    this.regionIndex = DEFAULT_REGION_INDEX
    this.fontIndex = DEFAULT_FONT_INDEX
    this.speedIndex = DEFAULT_SPEED_INDEX
    this.syncSettingsUi()
    this.applyConf()
    this.saveConfDebounced()
  }

  private saveConfDebounced() {
    if (this.saveTimer) clearTimeout(this.saveTimer)
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null
      this.saveConf()
    }, 300)
  }

  private async saveConf() {
    if (!this.awemeId || this.isDestroyed) return
    if (this.confSaving) {
      this.confPendingSave = true
      return
    }
    this.confSaving = true
    try {
      await apis.setDanmakuConf({
        item_id: this.awemeId,
        opacity: this.opacity,
        font_size: FONT_OPTIONS_MID[this.fontIndex].key,
        speed: SPEED_OPTIONS[this.speedIndex].key,
        region: REGION_OPTIONS[this.regionIndex].key,
        simplified_mode_switch: this.simplifiedMode ? 1 : 0,
        switch: this.enabled
      })
    } catch (error) {
      console.warn('[danmaku] 保存弹幕配置失败', error)
    } finally {
      this.confSaving = false
      if (this.confPendingSave) {
        this.confPendingSave = false
        this.saveConf()
      }
    }
  }

  private async ensureEmojiLoaded() {
    if (this.emojiLoaded || this.emojiLoading) return
    this.emojiLoading = true
    this.emojiError = false
    this.updateEmojiStatus()
    try {
      const res: any = await apis.getEmojiList()
      if (this.isDestroyed) return
      const list = Array.isArray(res?.emoji_list) ? res.emoji_list : []
      this.emojiList = list
        .filter((item: any) => item && item.hide !== 1)
        .map((item: any) => {
          const url = item?.emoji_url?.url_list?.[0]
          if (!url) return null
          const rawName = String(item.display_name || item.origin_uri || '').trim()
          if (!rawName) return null
          const name = rawName.startsWith('[') ? rawName : `[${rawName}]`
          return { name, url } as NormalizedEmoji
        })
        .filter((item: NormalizedEmoji | null): item is NormalizedEmoji => !!item)
      this.emojiLoaded = true
      this.emojiError = false
      this.emojiMap = new Map(
        this.emojiList.map((item) => [item.name, item.url])
      )
      const names = Array.from(this.emojiMap.keys()).sort(
        (a, b) => b.length - a.length
      )
      const escaped = names.map((name) =>
        name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      )
      this.emojiPattern = escaped.length
        ? new RegExp(`(${escaped.join('|')})`, 'g')
        : null
      this.renderEmojiList()
      this.refreshDanmakuEmojiRendering()
    } catch (error) {
      console.warn('[danmaku] 获取表情列表失败', error)
      this.emojiError = true
    } finally {
      this.emojiLoading = false
      this.updateEmojiStatus()
    }
  }

  private updateEmojiStatus() {
    if (!this.emojiListEl) return
    const status = this.emojiPanel?.querySelector(
      '.douyin-danmaku-emoji-status'
    ) as HTMLButtonElement | null
    if (status) {
      status.hidden = !this.emojiError
      status.textContent = this.emojiError ? '加载失败，点击重试' : ''
    }
    this.emojiListEl.classList.toggle('is-empty', !this.emojiList.length)
    this.emojiListEl.dataset.emptyText = this.emojiLoading ? '加载中...' : ''
  }

  private renderEmojiList() {
    if (!this.emojiListEl) return
    this.emojiListEl.innerHTML = ''
    this.emojiList.forEach((emoji, index) => {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'douyin-danmaku-emoji-item'
      btn.dataset.emojiIndex = String(index)
      const label = emoji.name.replace(/^\[|\]$/g, '')
      btn.title = label
      btn.setAttribute('aria-label', label)
      const img = document.createElement('img')
      img.src = emoji.url
      img.alt = emoji.name
      img.loading = 'lazy'
      img.draggable = false
      btn.appendChild(img)
      this.emojiListEl!.appendChild(btn)
    })
  }

  private handleEmojiBtnClick = (e: Event) => {
    e.stopPropagation()
    this.updateUserUi()
    if (!userStore().isLogin) {
      Toast.warning('请先登录后发布弹幕')
      return
    }
    if (!this.emojiPanel) return
    if (!this.settingsPanel?.hidden) {
      this.settingsPanel!.hidden = true
      this.settingsBtn?.classList.remove('is-active')
    }
    const willShow = Boolean(this.emojiPanel.hidden)
    this.emojiPanel.hidden = !willShow
    this.emojiBtn?.classList.toggle('is-active', willShow)
    if (willShow) {
      this.ensureEmojiLoaded().then(() => {
        if (
          this.emojiError &&
          this.emojiPanel &&
          !this.emojiPanel.hidden
        ) {
          this.updateEmojiStatus()
        }
      })
    }
  }

  private handleEmojiPanelClick = (e: Event) => {
    const target = e.target as HTMLElement
    const status = target.closest('.douyin-danmaku-emoji-status')
    if (status) {
      this.emojiLoaded = false
      this.emojiError = false
      this.ensureEmojiLoaded()
      return
    }
    const btn = target.closest(
      '.douyin-danmaku-emoji-item'
    ) as HTMLElement | null
    if (!btn) return
    const index = Number(btn.dataset.emojiIndex)
    const emoji = this.emojiList[index]
    if (emoji) this.insertEmoji(emoji)
  }

  private closeEmojiPanel() {
    if (this.emojiPanel) this.emojiPanel.hidden = true
    this.emojiBtn?.classList.remove('is-active')
  }

  private insertEmoji(emoji: NormalizedEmoji) {
    if (!this.inputEl) return
    if (!userStore().isLogin) {
      Toast.warning('请先登录后发布弹幕')
      return
    }
    this.inputEl.focus()
    const sel = window.getSelection()
    let range: Range | null = null
    if (
      sel &&
      sel.rangeCount > 0 &&
      this.inputEl.contains(sel.anchorNode)
    ) {
      range = sel.getRangeAt(0)
      range.deleteContents()
    } else {
      range = document.createRange()
      range.selectNodeContents(this.inputEl)
      range.collapse(false)
    }
    const img = document.createElement('img')
    img.src = emoji.url
    img.alt = emoji.name
    img.className = 'douyin-danmaku-emoji-inline'
    img.draggable = false
    range.insertNode(img)
    const after = document.createTextNode('\u200b')
    img.after(after)
    range.setStart(after, 1)
    range.collapse(true)
    sel?.removeAllRanges()
    sel?.addRange(range)
    this.inputEl.classList.remove('is-error')
  }

  private getInputText() {
    if (!this.inputEl) return ''
    const walk = (node: Node): string => {
      if (node.nodeType === Node.TEXT_NODE) {
        return (node.textContent || '').replace(/\u200b/g, '')
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return ''
      const el = node as HTMLElement
      if (el.tagName === 'IMG') {
        const alt = el.getAttribute('alt') || ''
        if (!alt) return ''
        return alt.startsWith('[') ? alt : `[${alt}]`
      }
      if (el.tagName === 'BR') return ''
      return Array.from(el.childNodes).map(walk).join('')
    }
    return walk(this.inputEl).replace(/\s+/g, ' ').trim()
  }

  private handleSend = async (e?: Event) => {
    e?.preventDefault()
    e?.stopPropagation()
    if (!this.inputEl || !this.awemeId) return
    this.updateUserUi()
    const text = this.getInputText()
    if (!text) {
      Toast.info('请输入弹幕内容')
      this.inputEl.focus()
      return
    }
    if (text.length > MAX_DANMAKU_LENGTH) {
      Toast.warning(`弹幕最多输入 ${MAX_DANMAKU_LENGTH} 个字`)
      return
    }
    const user = userStore()
    if (!user.isLogin) {
      Toast.warning('请先登录后发布弹幕')
      return
    }
    if (this.sending) return
    this.sending = true
    this.sendBtn?.classList.add('is-loading')
    this.inputEl.classList.remove('is-error')
    try {
      const player = this.player as any
      const offset = Math.max(
        0,
        Math.round((Number(player?.currentTime) || 0) * 1000)
      )
      const res = await apis.postDanmaku({
        item_id: this.awemeId,
        offset_time: offset,
        text,
        user_id: String(user.userInfo?.user?.uid ?? ''),
        enter_from: 'video_detail',
        previous_page: 'video_detail'
      })
      if (res?.status_code === 0) {
        if (!this.enabled) {
          this.setEnabled(true, false)
        } else {
          this.startDanmu()
        }
        const id = String(res.danmaku_id || `local-${Date.now()}`)
        const comment = this.mapComment(
          { danmaku_id: id, offset_time: offset, text },
          true
        )
        this.getDanmuPlugin()?.sendComment(comment)
        this.inputEl.innerHTML = ''
        this.closeEmojiPanel()
        Toast.success('弹幕已发送')
      } else if (res?.status_code === 8) {
        Toast.warning('请先登录后发布弹幕')
      } else {
        Toast.error(res?.status_msg || '弹幕发送失败，请稍后重试')
      }
    } catch (error) {
      console.warn('[danmaku] 发送弹幕失败', error)
      Toast.error('弹幕发送失败，请稍后重试')
    } finally {
      this.sending = false
      this.sendBtn?.classList.remove('is-loading')
    }
  }

  private createListModal() {
    if (this.listOverlay) return
    const overlay = document.createElement('div')
    overlay.className = 'douyin-danmaku-list-overlay'
    overlay.hidden = true
    overlay.innerHTML = `<div class="douyin-danmaku-list-modal" role="dialog" aria-modal="true" aria-label="弹幕列表">
      <div class="douyin-danmaku-list-header">
        <span>弹幕列表</span>
        <button class="douyin-danmaku-list-close" type="button" aria-label="关闭">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" focusable="false">
            <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"></path>
          </svg>
        </button>
      </div>
      <div class="douyin-danmaku-list-divider"></div>
      <div class="douyin-danmaku-list-content">
        <div class="douyin-danmaku-list-col-header">
          <span class="douyin-danmaku-list-time">时间</span>
          <span class="douyin-danmaku-list-text">弹幕内容</span>
        </div>
        <ul class="douyin-danmaku-list-rows"></ul>
        <div class="douyin-danmaku-list-status" hidden></div>
      </div>
    </div>`
    document.body.appendChild(overlay)
    this.listOverlay = overlay
    this.listModal = overlay.querySelector('.douyin-danmaku-list-modal')
    this.listRowsEl = overlay.querySelector('.douyin-danmaku-list-rows')
    this.listStatusEl = overlay.querySelector('.douyin-danmaku-list-status')

    const stop = (e: Event) => e.stopPropagation()
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) this.closeListModal()
    })
    this.listModal?.addEventListener('click', stop)
    this.listModal?.addEventListener('mousedown', stop)
    this.listModal?.addEventListener('pointerdown', stop)
    this.listModal?.addEventListener('wheel', stop, { passive: true })
    this.listModal?.addEventListener('keydown', stop)
    overlay.querySelector('.douyin-danmaku-list-close')?.addEventListener(
      'click',
      this.closeListModal
    )
    this.listRowsEl?.addEventListener('scroll', this.handleListScroll)
  }

  private handleOpenList = (e: Event) => {
    e.stopPropagation()
    if (this.settingsPanel) {
      this.settingsPanel.hidden = true
      this.settingsBtn?.classList.remove('is-active')
    }
    this.closeEmojiPanel()
    if (!this.listOverlay) this.createListModal()
    if (!this.listOverlay || !this.listRowsEl || !this.listStatusEl) return
    this.listOverlay.hidden = false
    this.listRowsEl.innerHTML = ''
    this.listData = []
    this.listOffset = 0
    this.listHasMore = true
    this.listLoading = false
    this.listStatusEl.hidden = true
    this.listStatusEl.textContent = ''
    this.ensureEmojiLoaded().then(() => {
      if (this.listOverlay && !this.listOverlay.hidden) {
        this.renderListRows()
      }
    })
    this.loadMoreList()
  }

  private closeListModal = () => {
    if (this.listOverlay) this.listOverlay.hidden = true
  }

  private updateListStatus() {
    if (!this.listStatusEl) return
    if (this.listLoading) {
      this.listStatusEl.hidden = false
      this.listStatusEl.textContent = '加载中...'
    } else if (!this.listHasMore) {
      this.listStatusEl.hidden = false
      this.listStatusEl.textContent = '暂时没有更多了'
    } else {
      this.listStatusEl.hidden = true
      this.listStatusEl.textContent = ''
    }
  }

  private async loadMoreList() {
    if (
      this.listLoading ||
      !this.listHasMore ||
      !this.awemeId ||
      this.isDestroyed
    ) {
      return
    }
    this.listLoading = true
    this.updateListStatus()
    try {
      const res = await apis.getDanmakuList({
        item_id: this.awemeId,
        offset: this.listOffset,
        count: LIST_PAGE_SIZE
      })
      if (this.isDestroyed) return
      const list = Array.isArray(res?.danmaku_list) ? res.danmaku_list : []
      this.listData = this.listData.concat(list)
      this.listOffset += LIST_PAGE_SIZE
      const hasMore = res?.has_more
      if (typeof hasMore === 'boolean') {
        this.listHasMore = hasMore
      } else if (typeof hasMore === 'number') {
        this.listHasMore = hasMore !== 0
      } else {
        this.listHasMore = list.length >= LIST_PAGE_SIZE
      }
      if (!list.length) this.listHasMore = false
      this.renderListRows()
    } catch (error) {
      console.warn('[danmaku] 获取弹幕列表失败', error)
      this.listHasMore = false
      this.updateListStatus()
    } finally {
      this.listLoading = false
      this.updateListStatus()
    }
  }

  private handleListScroll = (e: Event) => {
    const el = e.target as HTMLElement
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 120) {
      this.loadMoreList()
    }
  }

  private createRichTextFragment(
    text: string,
    emojiClassName = 'douyin-danmaku-list-emoji'
  ) {
    const fragment = document.createDocumentFragment()
    if (!text) return fragment
    const reg = this.emojiPattern
    if (!reg || !this.emojiMap.size) {
      fragment.appendChild(document.createTextNode(text))
      return fragment
    }
    reg.lastIndex = 0
    let lastIndex = 0
    let match: RegExpExecArray | null
    while ((match = reg.exec(text)) !== null) {
      if (match.index > lastIndex) {
        fragment.appendChild(
          document.createTextNode(text.slice(lastIndex, match.index))
        )
      }
      const url = this.emojiMap.get(match[1])
      if (url) {
        const img = document.createElement('img')
        img.src = url
        img.alt = match[1]
        img.className = emojiClassName
        img.draggable = false
        fragment.appendChild(img)
      } else {
        fragment.appendChild(document.createTextNode(match[0]))
      }
      lastIndex = match.index + match[0].length
    }
    if (lastIndex < text.length) {
      fragment.appendChild(document.createTextNode(text.slice(lastIndex)))
    }
    return fragment
  }

  private renderListRows() {
    if (!this.listRowsEl) return
    const scrollTop = this.listRowsEl.scrollTop
    this.listRowsEl.innerHTML = ''
    this.listData.forEach((item) => {
      const li = document.createElement('li')
      li.className = 'douyin-danmaku-list-row'
      const time = document.createElement('span')
      time.className = 'douyin-danmaku-list-row-time'
      time.textContent = formatListTime(Number(item.offset_time || 0))
      const text = document.createElement('span')
      text.className = 'douyin-danmaku-list-row-text'
      text.appendChild(this.createRichTextFragment(String(item.text || '')))
      li.appendChild(time)
      li.appendChild(text)
      this.listRowsEl!.appendChild(li)
    })
    this.listRowsEl.scrollTop = scrollTop
    this.updateListStatus()
  }

  destroy() {
    this.isDestroyed = true
    if (this.liveSettingController) {
      this.liveSettingController.destroy()
      this.liveSettingController = null
    }
    if (this.saveTimer) {
      clearTimeout(this.saveTimer)
      this.saveTimer = null
    }
    if (this.settingsHoverTimer) {
      clearTimeout(this.settingsHoverTimer)
      this.settingsHoverTimer = null
    }
    this.hideBubble(false)
    this.unbindDanmuEvents()
    this.commentCache.clear()
    document.removeEventListener('click', this.handleDocumentClick)
    document.removeEventListener('pointerdown', this.handleDocumentPointerDown)
    document.removeEventListener('pointermove', this.handleDocumentPointerMove)
    document.removeEventListener('keydown', this.handleGlobalKeydown)
    if (this.rootEl) {
      this.rootEl.removeEventListener('click', this.stopPropagation)
      this.rootEl.removeEventListener('mousedown', this.stopPropagation)
      this.rootEl.removeEventListener('dblclick', this.stopPropagation)
      this.rootEl.removeEventListener('pointerdown', this.stopPropagation)
      this.rootEl.removeEventListener('touchstart', this.stopPropagation)
      this.rootEl.removeEventListener('touchmove', this.stopPropagation)
      this.rootEl.removeEventListener('touchend', this.stopPropagation)
      this.rootEl.removeEventListener('wheel', this.handleRootWheel)
      this.rootEl.removeEventListener('keydown', this.stopPropagation)
    }
    this.toggleBtn?.removeEventListener('click', this.handleToggle)
    this.settingsBtn?.removeEventListener('click', this.handleSettingsClick)
    for (const btn of [this.toggleBtn, this.settingsBtn]) {
      if (!btn) continue
      btn.removeEventListener('pointerdown', this.handleIconBtnPointerDown)
      btn.removeEventListener('pointerup', this.clearIconBtnPressing)
      btn.removeEventListener('pointercancel', this.clearIconBtnPressing)
      btn.removeEventListener('pointerleave', this.clearIconBtnPressing)
      btn.removeEventListener('blur', this.clearIconBtnPressing)
      btn.classList.remove('is-pressing')
    }
    this.settingsBtn?.removeEventListener('mouseenter', this.handleSettingsEnter)
    this.settingsBtn?.removeEventListener('mouseleave', this.handleSettingsLeave)
    this.settingsPanel?.removeEventListener('mouseenter', this.handleSettingsEnter)
    this.settingsPanel?.removeEventListener('mouseleave', this.handleSettingsLeave)
    this.inputEl?.removeEventListener('keydown', this.handleInputKeydown)
    this.inputEl?.removeEventListener('paste', this.handleInputPaste)
    this.inputEl?.removeEventListener('input', this.handleInputChange)
    this.inputWrap?.removeEventListener('click', this.handleInputWrapClick)
    this.emojiBtn?.removeEventListener('click', this.handleEmojiBtnClick)
    this.emojiPanel?.removeEventListener('click', this.handleEmojiPanelClick)
    this.sendBtn?.removeEventListener('click', this.handleSend)
    this.opacityRange?.removeEventListener('input', this.handleOpacityInput)
    this.opacityRange?.removeEventListener('change', this.handleSettingCommit)
    this.regionRange?.removeEventListener('input', this.handleRegionInput)
    this.regionRange?.removeEventListener('change', this.handleSettingCommit)
    this.fontRange?.removeEventListener('input', this.handleFontInput)
    this.fontRange?.removeEventListener('change', this.handleSettingCommit)
    this.speedRange?.removeEventListener('input', this.handleSpeedInput)
    this.speedRange?.removeEventListener('change', this.handleSettingCommit)
    this.resetBtn?.removeEventListener('click', this.handleResetSettings)
    this.listEntryBtn?.removeEventListener('click', this.handleOpenList)
    this.listRowsEl?.removeEventListener('scroll', this.handleListScroll)

    if (this.listOverlay) {
      this.listOverlay.remove()
      this.listOverlay = null
    }
    if (this.reportOverlay) {
      this.reportSubmitBtn?.removeEventListener('click', this.handleReportSubmit)
      this.reportOverlay.remove()
      this.reportOverlay = null
    }
    this.reportReasonsEl = null
    this.reportTextarea = null
    this.reportCountEl = null
    this.reportSubmitBtn = null
    this.reportComment = null
    this.listModal = null
    this.listRowsEl = null
    this.listStatusEl = null
    this.rootEl = null
    this.toggleBtn = null
    this.toggleTooltipText = null
    this.settingsBtn = null
    this.settingsPanel = null
    this.inputWrap = null
    this.inputEl = null
    this.emojiBtn = null
    this.emojiPanel = null
    this.emojiListEl = null
    this.sendBtn = null
    this.opacityRange = null
    this.opacityTrack = null
    this.opacityValue = null
    this.regionRange = null
    this.regionTrack = null
    this.regionValue = null
    this.regionDots = null
    this.fontRange = null
    this.fontTrack = null
    this.fontValue = null
    this.fontDots = null
    this.speedRange = null
    this.speedTrack = null
    this.speedValue = null
    this.speedDots = null
    this.resetBtn = null
    this.listEntryBtn = null
  }
}

export default DouyinDanmaku