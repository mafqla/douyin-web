import {
  LIVE_DANMAKU_AREA_OPTIONS,
  LIVE_DANMAKU_FONT_OPTIONS,
  LIVE_DANMAKU_SPEED_OPTIONS,
  liveDanmakuStore,
  resetLiveDanmakuSettings
} from '@/stores/live-danmaku'
import './live-setting.scss'

/** 抖音网页版直播间控制栏弹幕设置图标（32x32 原始 SVG） */
const DANMAKU_SETTING_ICON = `<svg width="32" height="32" fill="none" xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" clip-rule="evenodd" d="M7.867 10.29a2 2 0 0 1 2-2H20.44a2 2 0 0 1 2 2v5.25l-1.644-.959a1 1 0 0 0-.801-.09v-2.218a.6.6 0 0 0-.6-.6h-.76l.32-.48a.6.6 0 0 0-.999-.666l-.764 1.146h-.305l-.764-1.146a.6.6 0 0 0-.998.666l.32.48h-.765a.6.6 0 0 0-.6.6v3.772a.6.6 0 0 0 .6.6h1.57l-.605.353a1 1 0 0 0-.346.337h-1.091a.6.6 0 1 0 0 1.2h.94v4.178c0 .05.005.1.012.147H9.867a2 2 0 0 1-2-2V10.29zm1.97 1.042a.6.6 0 0 1 .6-.6h2.357a.6.6 0 0 1 .6.6v2.83a.6.6 0 0 1-.6.6h-1.758v1.157h1.758a.6.6 0 0 1 .6.6v3.3a.6.6 0 0 1-.6.6h-2.358a.6.6 0 0 1 0-1.2h1.758v-2.1h-1.758a.6.6 0 0 1-.6-.6V14.16a.6.6 0 0 1 .6-.6h1.758v-1.629h-1.758a.6.6 0 0 1-.6-.6z" fill="#fff" fill-opacity=".9"></path><path d="M18.794 15.16l-.488.285h-.67v-.684h1.158v.4zM15.279 15.445v-.684h1.157v.684h-1.157zM15.279 13.561h1.157v-.688h-1.157v.688zM17.636 13.561h1.158v-.688h-1.158v.688z" fill="#fff" fill-opacity=".9"></path><path fill-rule="evenodd" clip-rule="evenodd" d="M20.78 16.703a1 1 0 0 0-.981 0l-2.429 1.366a1 1 0 0 0-.51.872v2.687a1 1 0 0 0 .51.872l2.429 1.366a1 1 0 0 0 .98 0l2.429-1.366a1 1 0 0 0 .51-.872v-2.687a1 1 0 0 0-.51-.872l-2.429-1.366zm-.49 2.299a1.286 1.286 0 1 0-.001 2.572 1.286 1.286 0 0 0 0-2.572z" fill="#fff" fill-opacity=".9"></path></svg>`

/** 面板「恢复默认」20x20 图标，直接取自真实抖音直播间 DOM 内嵌 PNG */
const RESET_ICON = `<img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAoCAYAAACM/rhtAAAB+ElEQVRYhe2XzXEiMRCFv97aoycACIANwAEsAZgASAAHAPfdAOy9GwfAfeFuNgASIAAcwPj+fJAEWgqYngHf9FVNMT+t0ZsndUtAoVAoFArXYNe+QNI9MALugTugAmpgG4+lmW2/VGAU0Tez5dG930DP8Yo18MfMdjcXKKkC3uLlzMzWkqbAOAurgQ3BMQguDgiu5jyb2aKNwO+OmLvsvDoSVwMLYGFm9XFDST3C8E/irakk2oj0ONgD0tBuCc6k85ln2CQNgGcO0+HRzDYegd88QRlJ3C524ppTMUmmBMcBfnk7bCswsQKGkobeBlFkGtq+t23bIT7FzMzWns5iwv0lJNHGzB6b2jQ6aGbvwPuZx6neuYiJtIqXg0uxCU8WY2YjSf0Tj+pT2dvAvhRJ6jfNY5dAgC5F9gytPqhrklxD1SbYLVDSWNLLmaFuw37ueUaljYMTwtI1aQpsIJWXmxfqVEoeurooacRhNVldik20EZi/8KlFO2BfT5P7u3xndAm3wLh2ppVgIOkpFl6vuDkH917d/XoDs85eOGyjdsDrOTfiB4zjkT5mbmbzrxRYERb7fC3dAf/i7wdhi/YD+Mn/ZaWVuE4CM6Fpn+fZUW8Jm1VX5uZc9Z8kujkEHgj1LXerJri67CLsJgKPiYIruq3RhUKhUDjBJzn9siF+6y9KAAAAAElFTkSuQmCC" width="20" height="20" alt="" />`

const SLIDER_TRACK_WIDTH = 120

const renderSlider = (
  key: string,
  label: string,
  min: number,
  max: number,
  value: number,
  text: string,
  dotCount: number
) => {
  const dots = dotCount
    ? `<span class="live-dm-dots">${'<i></i>'.repeat(dotCount)}</span>`
    : ''
  return `<div class="live-dm-row">
      <span class="live-dm-label">${label}</span>
      <div class="live-dm-slider">
        <div class="live-dm-track-area">
          <div class="live-dm-rail"></div>
          <div class="live-dm-fill" data-fill="${key}"></div>
          ${dots}
          <div class="live-dm-thumb" data-thumb="${key}"></div>
          <input type="range" min="${min}" max="${max}" step="1" value="${value}" data-setting="${key}" aria-label="${label}" />
        </div>
        <span class="live-dm-val" data-val="${key}">${text}</span>
      </div>
    </div>`
}

/** 直播间控制栏弹幕设置结构，由已有 douyinDanmaku 插件在直播模式下复用 */
export const renderLiveDanmakuPanel = () => {
  return `<xg-icon class="xgplayer-live-danmaku-setting" data-e2e="danmaku-setting-icon">
      <div class="live-dm-btn" role="button" aria-label="弹幕设置" title="弹幕设置">${DANMAKU_SETTING_ICON}</div>
      <div class="live-dm-panel" hidden>
        <div class="live-dm-switch-line top">
          <span class="live-dm-top-label">弹幕开关<span class="live-dm-kbd">B</span></span>
          <button class="live-dm-switch" type="button" role="switch" aria-checked="true" data-switch="enabled"><i></i></button>
        </div>
        <div class="live-dm-divider"></div>
        <div class="live-dm-head">
          <span class="live-dm-title">弹幕设置</span>
          <button class="live-dm-reset" type="button">${RESET_ICON}<span>恢复默认</span></button>
        </div>
        <div class="live-dm-divider"></div>
        <div class="live-dm-list">
          ${renderSlider('opacity', '不透明度', 20, 100, 80, '80%', 0)}
          ${renderSlider('area', '显示区域', 0, 4, 3, '50%', 5)}
          ${renderSlider('fontSize', '字体大小', 0, 4, 1, '小号', 5)}
          ${renderSlider('speed', '移动速度', 0, 2, 1, '适中', 3)}
        </div>
        <div class="live-dm-divider"></div>
        <div class="live-dm-foot">
          <div class="live-dm-foot-row">
            <span class="live-dm-label">送礼信息</span>
            <button class="live-dm-switch" type="button" role="switch" aria-checked="true" data-switch="gift"><i></i></button>
          </div>
          <div class="live-dm-foot-row">
            <span class="live-dm-label">福袋口令</span>
            <button class="live-dm-switch" type="button" role="switch" aria-checked="true" data-switch="fudai"><i></i></button>
          </div>
        </div>
      </div>
    </xg-icon>`
}

/** 复用已有弹幕插件时的直播间设置面板交互控制器（非独立 xgplayer 插件） */
export class LiveDanmakuPanelController {
  private root: HTMLElement
  private player: any
  private panel: HTMLElement | null = null
  private button: HTMLElement | null = null
  private outsideHandler: ((e: Event) => void) | null = null
  private closeTimer: number | null = null

  constructor(player: any, root: HTMLElement) {
    this.player = player
    this.root = root
  }

  init() {
    this.panel = this.root.querySelector('.live-dm-panel')
    this.button = this.root.querySelector('.live-dm-btn')
    this.syncUI()
    this.root.addEventListener('click', this.onRootClick)
    this.root.addEventListener('input', this.onInput)
    this.root.addEventListener('pointerdown', this.onPointerDown)
    // 真实抖音直播间：鼠标触碰（hover）弹幕设置即显示面板，移出后关闭；点击仅用于触摸/触屏兜底
    this.root.addEventListener('mouseenter', this.onRootEnter)
    this.root.addEventListener('mouseleave', this.onRootLeave)
    this.outsideHandler = (e: Event) => {
      if (!this.root.contains(e.target as Node)) this.closePanel()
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
    const root = this.root
    const setSwitch = (key: string, on: boolean) => {
      const el = root.querySelector(`[data-switch="${key}"]`) as HTMLElement | null
      if (!el) return
      el.classList.toggle('is-on', on)
      el.setAttribute('aria-checked', String(on))
    }
    setSwitch('enabled', liveDanmakuStore.enabled)
    setSwitch('gift', liveDanmakuStore.showGiftNotice)
    setSwitch('fudai', liveDanmakuStore.showFudaiNotice)
    const setRange = (key: string, value: number, text: string) => {
      const input = root.querySelector(`[data-setting="${key}"]`) as HTMLInputElement | null
      if (!input) return
      if (Number(input.value) !== value) input.value = String(value)
      const min = Number(input.min || 0)
      const max = Number(input.max || 100)
      const ratio = max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0
      const fill = root.querySelector(`[data-fill="${key}"]`) as HTMLElement | null
      if (fill) fill.style.width = `${ratio * SLIDER_TRACK_WIDTH}px`
      const thumb = root.querySelector(`[data-thumb="${key}"]`) as HTMLElement | null
      if (thumb) thumb.style.left = `${ratio * SLIDER_TRACK_WIDTH - 6}px`
      const val = root.querySelector(`[data-val="${key}"]`) as HTMLElement | null
      if (val) val.textContent = text
    }
    setRange('opacity', liveDanmakuStore.opacity, `${liveDanmakuStore.opacity}%`)
    setRange('area', liveDanmakuStore.area, LIVE_DANMAKU_AREA_OPTIONS[liveDanmakuStore.area] || '50%')
    setRange(
      'fontSize',
      liveDanmakuStore.fontSize,
      (LIVE_DANMAKU_FONT_OPTIONS[liveDanmakuStore.fontSize] || LIVE_DANMAKU_FONT_OPTIONS[1]).label
    )
    setRange(
      'speed',
      liveDanmakuStore.speed,
      (LIVE_DANMAKU_SPEED_OPTIONS[liveDanmakuStore.speed] || LIVE_DANMAKU_SPEED_OPTIONS[1]).label
    )
  }

  private onRootClick = (e: Event) => {
    e.stopPropagation()
    const target = e.target as HTMLElement
    if (target.closest('.live-dm-btn')) {
      this.openPanel()
      return
    }
    if (target.closest('.live-dm-reset')) {
      resetLiveDanmakuSettings()
      this.syncUI()
      return
    }
    const sw = target.closest('[data-switch]') as HTMLElement | null
    if (sw) {
      const key = sw.dataset.switch
      if (key === 'enabled') liveDanmakuStore.enabled = !liveDanmakuStore.enabled
      if (key === 'gift') liveDanmakuStore.showGiftNotice = !liveDanmakuStore.showGiftNotice
      if (key === 'fudai') liveDanmakuStore.showFudaiNotice = !liveDanmakuStore.showFudaiNotice
      this.syncUI()
    }
  }

  private onPointerDown = (e: Event) => {
    const pe = e as PointerEvent
    const target = e.target as HTMLElement
    const area = target.closest('.live-dm-track-area') as HTMLElement | null
    if (!area) return
    const input = area.querySelector('input') as HTMLInputElement | null
    if (!input) return
    pe.preventDefault()
    pe.stopPropagation()
    const min = Number(input.min || 0)
    const max = Number(input.max || 100)
    const update = (clientX: number) => {
      const rect = area.getBoundingClientRect()
      if (!rect.width) return
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
      const value = Math.round(min + ratio * (max - min))
      if (Number(input.value) !== value) {
        input.value = String(value)
        input.dispatchEvent(new Event('input', { bubbles: true }))
      }
    }
    update(pe.clientX)
    try {
      area.setPointerCapture(pe.pointerId)
    } catch {
      // ignore
    }
    const move = (ev: PointerEvent) => update(ev.clientX)
    const up = () => {
      area.removeEventListener('pointermove', move)
      area.removeEventListener('pointerup', up)
      area.removeEventListener('pointercancel', up)
    }
    area.addEventListener('pointermove', move)
    area.addEventListener('pointerup', up)
    area.addEventListener('pointercancel', up)
  }

  private onInput = (e: Event) => {
    const target = e.target as HTMLInputElement
    const key = target?.dataset?.setting
    if (!key) return
    const value = Number(target.value)
    if (key === 'opacity') liveDanmakuStore.opacity = value
    if (key === 'area') liveDanmakuStore.area = value
    if (key === 'fontSize') liveDanmakuStore.fontSize = value
    if (key === 'speed') liveDanmakuStore.speed = value
    this.syncUI()
  }

  private openPanel() {
    if (!this.panel) return
    if (!this.panel.hasAttribute('hidden')) return
    this.panel.removeAttribute('hidden')
    this.button?.classList.add('is-active')
    this.syncUI()
    // 面板打开期间不让控制栏自动隐藏
    this.player?.controls?.focus?.()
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
    this.root.removeEventListener('click', this.onRootClick)
    this.root.removeEventListener('input', this.onInput)
    this.root.removeEventListener('pointerdown', this.onPointerDown)
    this.root.removeEventListener('mouseenter', this.onRootEnter)
    this.root.removeEventListener('mouseleave', this.onRootLeave)
    if (this.closeTimer) {
      window.clearTimeout(this.closeTimer)
      this.closeTimer = null
    }
    if (this.outsideHandler) {
      document.removeEventListener('mousedown', this.outsideHandler, true)
      this.outsideHandler = null
    }
  }
}
