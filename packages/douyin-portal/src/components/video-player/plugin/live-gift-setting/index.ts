import { Plugin, type IPluginOptions } from 'xgplayer'
import { liveGiftSettingStore } from '@/stores/live-gift-setting'
import './index.scss'

const { POSITIONS } = Plugin

/** 抖音网页版直播间控制栏礼物设置图标（24x24 原始 SVG） */
const GIFT_SETTING_ICON = `<svg width="24" height="24" fill="none" xmlns="http://www.w3.org/2000/svg"><g clip-path="url(#gift_setting_svg__clip0_766_5855)" fill="#fff" fill-opacity=".9"><path d="M16.983 4.29a2 2 0 0 1 2 2v5.151l-1.158-.651a1.484 1.484 0 0 0-1.454 0l-1.628.915V7a.75.75 0 0 0-1.5 0v5.549l-.473.266a1.483 1.483 0 0 0-.755 1.292v3.985c0 .193-.016.475-.015.768H6.29a2 2 0 0 1-2-2V6.29a2 2 0 0 1 2-2h10.693zM9.141 6.25a.75.75 0 0 0-.75.75v.6h-.963a.75.75 0 0 0 0 1.5H9.54l-.908.95a.755.755 0 0 0-.053.056l-2.122 2.226a.75.75 0 0 0 1.086 1.035l.85-.892L8.4 16a.75.75 0 0 0 1.5-.002l-.01-5.095 1.578-1.652c.537-.564.23-1.652-.695-1.652h-.882V7a.75.75 0 0 0-.75-.75zm1.936 4.95a.75.75 0 0 0-.75.75v1.8a.75.75 0 0 0 1.5 0v-1.8a.75.75 0 0 0-.75-.75z"></path><path fill-rule="evenodd" clip-rule="evenodd" d="M17.619 12.628a1 1 0 0 0-.98 0l-2.43 1.367a1 1 0 0 0-.509.871v2.688a1 1 0 0 0 .51.871l2.428 1.366a1 1 0 0 0 .98 0l2.43-1.366a1 1 0 0 0 .51-.872v-2.687a1 1 0 0 0-.51-.871l-2.43-1.367zm-.49 2.3a1.286 1.286 0 1 0 0 2.57 1.286 1.286 0 0 0 0-2.57z"></path></g><defs><clipPath id="gift_setting_svg__clip0_766_5855"><path fill="#fff" d="M0 0h24v24H0z"></path></clipPath></defs></svg>`

/**
 * 直播间控制栏礼物设置插件
 * 结构、尺寸与颜色按真实抖音直播间 DOM/计算样式还原：
 * 面板 254x125、圆角 12、底色 #252632，含“屏蔽礼物特效”“快捷键送礼”两个开关
 */
class LiveGiftSetting extends Plugin {
  private panel: HTMLElement | null = null
  private button: HTMLElement | null = null
  private outsideHandler: ((e: Event) => void) | null = null
  private closeTimer: number | null = null

  static get pluginName() {
    return 'liveGiftSetting'
  }

  static get defaultConfig() {
    return {
      position: POSITIONS.CONTROLS_RIGHT,
      index: 5,
      className: 'xgplayer-live-gift-setting'
    }
  }

  constructor(args: IPluginOptions) {
    super(args)
  }

  private getRootEl(): HTMLElement | null {
    return (this.root as HTMLElement | undefined) || null
  }

  afterCreate() {
    const root = this.getRootEl()
    if (!root) return
    this.panel = root.querySelector('.live-gift-panel')
    this.button = root.querySelector('.live-gift-btn')
    this.syncUI()
    root.addEventListener('click', this.onRootClick)
    // 真实抖音直播间：鼠标触碰（hover）礼物设置即显示面板，移出后关闭；点击仅用于触摸/触屏兜底
    root.addEventListener('mouseenter', this.onRootEnter)
    root.addEventListener('mouseleave', this.onRootLeave)
    this.outsideHandler = (e: Event) => {
      if (!root.contains(e.target as Node)) this.closePanel()
    }
    document.addEventListener('mousedown', this.outsideHandler, true)
  }

  private onRootEnter = () => {
    if (this.closeTimer) {
      window.clearTimeout(this.closeTimer)
      this.closeTimer = null
    }
    this.openPanel()
  }

  private onRootLeave = () => {
    if (this.closeTimer) window.clearTimeout(this.closeTimer)
    this.closeTimer = window.setTimeout(() => {
      this.closeTimer = null
      this.closePanel()
    }, 120)
  }

  private syncUI() {
    const root = this.getRootEl()
    if (!root) return
    const setSwitch = (key: keyof typeof liveGiftSettingStore, on: boolean) => {
      const el = root.querySelector(`[data-gift-switch="${key}"]`) as HTMLElement | null
      if (!el) return
      el.classList.toggle('is-on', on)
      el.setAttribute('aria-checked', String(on))
    }
    setSwitch('blockGiftEffect', liveGiftSettingStore.blockGiftEffect)
    setSwitch('shortcutSendGift', liveGiftSettingStore.shortcutSendGift)
  }

  private onRootClick = (e: Event) => {
    e.stopPropagation()
    const target = e.target as HTMLElement
    if (target.closest('.live-gift-btn')) {
      this.openPanel()
      return
    }
    const sw = target.closest('[data-gift-switch]') as HTMLElement | null
    if (sw) {
      const key = sw.dataset.giftSwitch
      if (key === 'blockGiftEffect') {
        liveGiftSettingStore.blockGiftEffect = !liveGiftSettingStore.blockGiftEffect
      }
      if (key === 'shortcutSendGift') {
        liveGiftSettingStore.shortcutSendGift = !liveGiftSettingStore.shortcutSendGift
      }
      this.syncUI()
    }
  }

  private openPanel() {
    if (!this.panel) return
    if (!this.panel.hasAttribute('hidden')) return
    this.panel.removeAttribute('hidden')
    this.button?.classList.add('is-active')
    this.syncUI()
    ;(this.player as any)?.controls?.focus?.()
  }

  private closePanel() {
    if (!this.panel) return
    if (this.closeTimer) {
      window.clearTimeout(this.closeTimer)
      this.closeTimer = null
    }
    this.panel.setAttribute('hidden', '')
    this.button?.classList.remove('is-active')
  }

  destroy() {
    const root = this.getRootEl()
    root?.removeEventListener('click', this.onRootClick)
    root?.removeEventListener('mouseenter', this.onRootEnter)
    root?.removeEventListener('mouseleave', this.onRootLeave)
    if (this.closeTimer) {
      window.clearTimeout(this.closeTimer)
      this.closeTimer = null
    }
    if (this.outsideHandler) {
      document.removeEventListener('mousedown', this.outsideHandler, true)
      this.outsideHandler = null
    }
  }

  render() {
    return `<xg-icon class="xgplayer-live-gift-setting">
      <div class="live-gift-btn" data-e2e="gift-setting" role="button" aria-label="礼物设置">${GIFT_SETTING_ICON}</div>
      <div class="live-gift-panel" hidden>
        <div class="live-gift-head">
          <div class="live-gift-title">礼物设置</div>
        </div>
        <div class="live-gift-divider"></div>
        <div class="live-gift-list">
          <div class="live-gift-row first">
            <span class="live-gift-label">屏蔽礼物特效</span>
            <button class="live-gift-switch" type="button" role="switch" aria-checked="false" data-gift-switch="blockGiftEffect"><i></i></button>
          </div>
          <div class="live-gift-row last">
            <span class="live-gift-label">快捷键送礼</span>
            <button class="live-gift-switch" type="button" role="switch" aria-checked="false" data-gift-switch="shortcutSendGift"><i></i></button>
          </div>
        </div>
      </div>
    </xg-icon>`
  }
}

export default LiveGiftSetting
