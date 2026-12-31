import { Plugin, type IPluginOptions } from 'xgplayer'
import './index.scss'

const { POSITIONS } = Plugin

/** 抖音网页版直播间控制栏屏幕旋转图标（32x32 原始 SVG） */
const ROTATE_ICON = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" fill="none" viewBox="0 0 32 32"><path fill="#fff" fill-opacity="0.9" fill-rule="evenodd" d="m20.588 7.702-.512.52C22.936 9.12 25 11.823 25 15h-2c0-2.829-2.253-5.095-5-5.095a1 1 0 0 1-.713-1.702l1.875-1.905 1.426 1.404ZM9 12a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2H9Zm0 2h10v8H9v-8Z" clip-rule="evenodd"></path></svg>`

/**
 * 直播间控制栏屏幕旋转插件
 * 点击或按快捷键 D：视频旋转 -90° 并按容器宽高比放大铺满，与真实抖音直播间一致
 */
class LiveRotate extends Plugin {
  private rotated = false
  private video: HTMLVideoElement | null = null
  private keydownHandler: ((e: KeyboardEvent) => void) | null = null
  private resizeHandler: (() => void) | null = null

  static get pluginName() {
    return 'liveRotate'
  }

  static get defaultConfig() {
    return {
      position: POSITIONS.CONTROLS_RIGHT,
      index: 8,
      className: 'xgplayer-live-rotate'
    }
  }

  constructor(args: IPluginOptions) {
    super(args)
  }

  private getRootEl(): HTMLElement | null {
    return (this.root as HTMLElement | undefined) || null
  }

  afterCreate() {
    const eventName = 'click'
    this.bind(eventName, this.handleToggle)
    this.keydownHandler = this.onKeydown.bind(this)
    document.addEventListener('keydown', this.keydownHandler)
    this.resizeHandler = () => {
      if (this.rotated) this.applyRotation()
    }
    window.addEventListener('resize', this.resizeHandler)
  }

  private onKeydown(e: KeyboardEvent) {
    if (e.key.toLowerCase() !== 'd' || e.ctrlKey || e.metaKey || e.altKey) return
    const target = e.target as HTMLElement | null
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable)
    ) {
      return
    }
    e.preventDefault()
    this.toggle()
  }

  handleToggle = (e: Event) => {
    e.preventDefault()
    e.stopPropagation()
    this.toggle()
  }

  private toggle() {
    this.rotated = !this.rotated
    const root = this.getRootEl()
    root?.classList.toggle('is-active', this.rotated)
    const wrap = root?.closest('.stage-player-wrap') as HTMLElement | null
    wrap?.classList.toggle('is-rotated', this.rotated)
    if (this.rotated) this.applyRotation()
    else this.resetRotation()
  }

  private getVideo(): HTMLVideoElement | null {
    const root = this.getRootEl()
    const video =
      ((this.player as any)?.media as HTMLVideoElement | undefined) ||
      (root?.closest('.stage-player-wrap')?.querySelector('video') as HTMLVideoElement | null)
    return video || null
  }

  private applyRotation() {
    const video = this.getVideo()
    if (!video) return
    this.video = video
    const root = this.getRootEl()
    const playerRoot = root?.closest('.stage-player-wrap')?.querySelector('.xgplayer') as HTMLElement | null
    const width = playerRoot?.clientWidth || video.clientWidth || 1
    const height = playerRoot?.clientHeight || video.clientHeight || 1
    const scale = height > 0 ? width / height : 1
    video.style.transformOrigin = 'center center'
    video.style.transform = `translate(0px, 0px) rotate(-90deg) scale(${scale.toFixed(5)})`
  }

  private resetRotation() {
    const video = this.video || this.getVideo()
    if (!video) return
    video.style.transformOrigin = 'center center'
    video.style.transform = 'translate(0px, 0px) rotate(0deg) scale(1)'
  }

  destroy() {
    this.unbind('click', this.handleToggle)
    if (this.keydownHandler) {
      document.removeEventListener('keydown', this.keydownHandler)
      this.keydownHandler = null
    }
    if (this.resizeHandler) {
      window.removeEventListener('resize', this.resizeHandler)
      this.resizeHandler = null
    }
    this.resetRotation()
    this.getRootEl()?.closest('.stage-player-wrap')?.classList.remove('is-rotated')
  }

  render() {
    return `<xg-icon class="xgplayer-live-rotate">
      <div class="live-rotate-btn" role="button" aria-label="屏幕旋转">
        <div class="xgplayer-icon">${ROTATE_ICON}</div>
      </div>
      <div class="xgTips"><span>屏幕旋转</span><span class="shortcutKey">D</span></div>
    </xg-icon>`
  }
}

export default LiveRotate
