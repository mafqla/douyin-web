import { playerSettingStore } from '@/stores/player-setting'
import { videosCtrolStore } from '@/stores/videos-control'
import { Events, Plugin, Util, type IPluginOptions } from 'xgplayer'
import { Toast } from '@/components/ui/toast'
import './index.scss'

const { POSITIONS } = Plugin

// 同一时间只允许一个小窗会话；切换作品时由新激活的播放器接管同一个 PiP 窗口
let activeMiniOwner: miniWin | null = null
let handoverCleanupTimer: ReturnType<typeof setTimeout> | null = null

const MINI_GESTURE_COOLDOWN = 500
const MINI_CHROME_IDLE_DELAY = 2600

/**
 * 当前列表要切换作品（如弹框内切换视频）时，Vue 会以旧播放器节点的
 * 实时父节点作为替换容器。若旧节点仍挂在 PiP 文档里，新播放器会被
 * 错误地插入 PiP body 并导致 xgplayer 找不到 DOM。
 * 在触发列表重渲染前，先把旧播放器节点同步移回原父容器。
 */
export function prepareMiniRootForReplacement() {
  const owner = activeMiniOwner
  if (!owner) return
  owner.restoreRootPosition()
}

interface PipWindowLike extends Window {
  document: Document
  close: () => void
}

interface SavedBodyStyle {
  position: string
  width: string
  top: string
}

/**
 * 小窗模式插件
 * 对齐抖音网页版：使用 Document Picture-in-Picture 打开独立悬浮窗，
 * 主页面展示“正在「小窗模式」下播放”的占位层，点击或关闭小窗即可退出。
 * 浏览器不支持 Document PiP 时退回页面内右下角悬浮小窗。
 */
class miniWin extends Plugin {
  tipText: string
  isMini: boolean
  isDestroyed: boolean
  pipWindow: PipWindowLike | null = null
  overlayEl: HTMLDivElement | null = null
  miniBgEl: HTMLDivElement | null = null
  miniUiEl: HTMLDivElement | null = null
  originalParent: Node | null = null
  originalNextSibling: Node | null = null
  savedRootStyle: Record<string, string> = {}
  savedBodyStyle: SavedBodyStyle = { position: '', width: '', top: '' }
  private pipPageHideHandler: (() => void) | null = null
  private pipResizeHandler: (() => void) | null = null
  private gestureBound = false
  private gestureDoc: Document | null = null
  private gestureActive = false
  private gestureDragged = false
  private gesturePointerId: number | null = null
  private gestureStartX = 0
  private gestureStartY = 0
  private gestureLastY = 0
  private wheelDelta = 0
  private wheelResetTimer: ReturnType<typeof setTimeout> | null = null
  private lastSwitchTime = 0
  private suppressClickUntil = 0
  private chromeIdleTimer: ReturnType<typeof setTimeout> | null = null

  static get pluginName() {
    return 'miniWin'
  }

  static get defaultConfig() {
    return {
      position: POSITIONS.CONTROLS_RIGHT,
      index: 5,
      className: 'xgplayer-playback-setting',
      width: 480,
      height: 270
    }
  }

  constructor(args: IPluginOptions) {
    super(args)
    this.isMini = false
    this.isDestroyed = false
    this.tipText = '小窗模式'
  }

  afterCreate() {
    this.updateTipText()
    const setting = playerSettingStore()
    // 图标状态只跟随当前播放器实例，避免多个缓存播放器互相影响
    this.isMini = false
    if (setting.isMini && !activeMiniOwner) setting.isMini = false
    this.updateIconState()

    const eventName = Util.checkTouchSupport() ? 'touchend' : 'click'
    this.bind(eventName, this.toggleMiniWin)
  }

  toggleMiniWin = async () => {
    if (this.isDestroyed) return
    if (this.isMini) {
      this.exitMini()
    } else {
      await this.enterMini()
    }
  }

  updateIconState() {
    const iconElement = this.find('.xgplayer-mini-win .xgplayer-icon')
    if (iconElement) {
      iconElement.classList.toggle('select', this.isMini)
    }
    const root = this.find('.xgplayer-mini-win')
    root?.setAttribute('data-state', this.isMini ? 'active' : 'normal')
  }

  updateTipText() {
    const tipElement = this.find('.douyin-tip-label')
    if (tipElement) {
      tipElement.textContent = this.tipText
    }
  }

  private syncMiniState(active: boolean) {
    if (this.isDestroyed && active) return
    this.isMini = active
    this.updateIconState()
    const setting = playerSettingStore()
    setting.isMini = active
    this.emit(Events.MINI_STATE_CHANGE, active)
    // xgplayer Controls 插件会把 MINI_STATE_CHANGE 当成内置迷你播放器模式，
    // 给控制栏挂上 mini-controls 并隐藏左右控制栏；这里只同步业务状态，保留完整控件。
    const playerRoot = this.player?.root as HTMLElement | undefined
    playerRoot?.classList.remove('mini-controls')
    playerRoot?.querySelector('.xgplayer-controls')?.classList.remove('mini-controls')
  }

  /**
   * 小窗内部自绘信息层：模糊背景、左上角退出按钮、底部作者与文案。
   * 跟随 player.root 一起进入 Document PiP 或页面内 fallback 小窗。
   */
  private applyMiniMeta() {
    const playerRoot = this.player?.root as HTMLElement | undefined
    if (!playerRoot || !this.miniUiEl) return
    const config = this.config as any
    const coverUrl = String(config.coverUrl || '')
    if (this.miniBgEl) {
      this.miniBgEl.style.backgroundImage = coverUrl
        ? `url("${coverUrl.replace(/"/g, '\\"')}")`
        : ''
    }
    const authorEl = this.miniUiEl.querySelector(
      '.douyin-mini-author'
    ) as HTMLElement | null
    const descEl = this.miniUiEl.querySelector(
      '.douyin-mini-desc'
    ) as HTMLElement | null
    if (authorEl) {
      const authorName = String(config.authorName || '').trim()
      if (authorName) {
        authorEl.textContent = authorName.startsWith('@')
          ? authorName
          : `@${authorName}`
        authorEl.style.display = ''
      } else {
        authorEl.textContent = ''
        authorEl.style.display = 'none'
      }
    }
    if (descEl) {
      const desc = String(config.desc || '').trim()
      if (desc) {
        descEl.textContent = desc
        descEl.style.display = ''
      } else {
        descEl.textContent = ''
        descEl.style.display = 'none'
      }
    }
  }

  updateMiniInfo(info: {
    authorName?: string
    desc?: string
    coverUrl?: string
  }) {
    const config = this.config as any
    if (info.authorName !== undefined) config.authorName = info.authorName
    if (info.desc !== undefined) config.desc = info.desc
    if (info.coverUrl !== undefined) config.coverUrl = info.coverUrl
    if (this.isMini) this.applyMiniMeta()
  }

  private createMiniUi() {
    this.removeMiniUi()
    const playerRoot = this.player?.root as HTMLElement | undefined
    if (!playerRoot) return

    const bg = document.createElement('div')
    bg.className = 'douyin-mini-bg'
    playerRoot.insertBefore(bg, playerRoot.firstChild)
    this.miniBgEl = bg

    const ui = document.createElement('div')
    ui.className = 'douyin-mini-ui'
    ui.innerHTML = `
      <div class="douyin-mini-gradient"></div>
      <button type="button" class="douyin-mini-exit" aria-label="返回大窗观看">
        <svg class="douyin-mini-exit-icon" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" width="26" height="26">
          <path fill-rule="evenodd" clip-rule="evenodd" d="M14.373 9.83142C16.2869 9.83142 17.6218 9.83355 18.6289 9.96895C19.6073 10.1005 20.1254 10.3411 20.4944 10.7101C20.8634 11.0791 21.104 11.5972 21.2355 12.5756C21.3129 13.1512 21.3468 13.8337 21.3616 14.6703H21.8778C22.4697 14.6703 22.9541 14.6703 23.3622 14.6815C23.3467 13.7768 23.3091 12.9887 23.2177 12.3091C23.0563 11.1089 22.7111 10.0984 21.9086 9.29589C21.106 8.49334 20.0955 8.14814 18.8954 7.98679C17.7394 7.83138 16.2697 7.8314 14.4463 7.83142H14.4463H14.4462L14.373 7.83142H13.123L13.0738 7.83142C11.8299 7.83141 10.8268 7.8314 10.0186 7.9069C9.18538 7.98473 8.45861 8.14955 7.80253 8.54278C7.09726 8.96551 6.50713 9.55564 6.08441 10.2609C5.69117 10.917 5.52636 11.6438 5.44852 12.477C5.37303 13.2852 5.37303 14.2883 5.37305 15.5321V15.5321V15.5322V15.5814V15.6307V15.6307V15.6307C5.37303 16.8745 5.37303 17.8777 5.44852 18.6858C5.52636 19.5191 5.69117 20.2459 6.08441 20.9019C6.50713 21.6072 7.09726 22.1973 7.80253 22.6201C8.45861 23.0133 9.18539 23.1781 10.0186 23.256C10.8268 23.3314 11.8299 23.3314 13.0738 23.3314H13.1231H15.3051C15.1699 22.8486 15.1391 22.2571 15.1321 21.3314H13.1231C11.8184 21.3314 10.9089 21.3304 10.2047 21.2646C9.51491 21.2002 9.12413 21.0805 8.83074 20.9046C8.40758 20.651 8.0535 20.2969 7.79986 19.8737C7.62401 19.5803 7.50428 19.1896 7.43985 18.4998C7.37407 17.7956 7.37305 16.8861 7.37305 15.5814C7.37305 14.2768 7.37407 13.3672 7.43985 12.663C7.50428 11.9733 7.62401 11.5825 7.79986 11.2891C8.0535 10.866 8.40758 10.5119 8.83074 10.2582C9.12413 10.0824 9.51491 9.96266 10.2047 9.89823C10.9089 9.83244 11.8184 9.83142 13.123 9.83142H14.373ZM20.0756 16.6703L20.13 16.6703H22.627L22.6814 16.6703C23.1054 16.6702 23.5176 16.6701 23.8575 16.7158C24.2407 16.7673 24.678 16.8929 25.0412 17.2561C25.4044 17.6193 25.5299 18.0566 25.5814 18.4398C25.6271 18.7797 25.627 19.1918 25.627 19.6159L25.627 19.6703V21.1687L25.627 21.2231C25.627 21.6471 25.6271 22.0593 25.5814 22.3992C25.5299 22.7824 25.4044 23.2197 25.0412 23.5829C24.678 23.9461 24.2407 24.0716 23.8575 24.1231C23.5176 24.1688 23.1055 24.1688 22.6814 24.1687H22.6814L22.627 24.1687H20.13L20.0756 24.1687H20.0755C19.6515 24.1688 19.2394 24.1688 18.8995 24.1231C18.5163 24.0716 18.079 23.9461 17.7158 23.5829C17.3526 23.2197 17.2271 22.7824 17.1755 22.3992C17.1298 22.0593 17.1299 21.6472 17.13 21.2231V21.2231V21.2231L17.13 21.1687V19.6703L17.13 19.6159V19.6159V19.6159C17.1299 19.1918 17.1298 18.7797 17.1755 18.4398C17.2271 18.0566 17.3526 17.6193 17.7158 17.2561C18.079 16.8929 18.5163 16.7673 18.8995 16.7158C19.2394 16.6701 19.6515 16.6702 20.0756 16.6703H20.0756H20.0756ZM19.1587 18.699L19.1577 18.7063C19.1321 18.8965 19.13 19.1706 19.13 19.6703V21.1687C19.13 21.6683 19.1321 21.9425 19.1577 22.1327L19.1587 22.14L19.166 22.141C19.3562 22.1665 19.6303 22.1687 20.13 22.1687H22.627C23.1266 22.1687 23.4008 22.1665 23.591 22.141L23.5983 22.14L23.5993 22.1327C23.6248 21.9425 23.627 21.6683 23.627 21.1687V19.6703C23.627 19.1706 23.6248 18.8965 23.5993 18.7063L23.5983 18.699L23.591 18.698C23.4008 18.6724 23.1266 18.6703 22.627 18.6703H20.13C19.6303 18.6703 19.3562 18.6724 19.166 18.698L19.1587 18.699Z" fill="currentColor"></path>
          <path fill-rule="evenodd" clip-rule="evenodd" d="M15.288 16.048L14.086 17.25L11.375 14.539V15.785V16.635H9.675V15.785V14.485L9.675 14.437C9.675 14.007 9.675 13.605 9.719 13.275C9.769 12.908 9.886 12.508 10.217 12.177C10.548 11.847 10.948 11.729 11.315 11.68C11.644 11.635 12.047 11.635 12.476 11.635L12.525 11.635H13.825H14.675V13.335H13.825H12.576L15.288 16.048Z" fill="currentColor"></path>
        </svg>
        <span class="douyin-mini-exit-tip">返回大窗观看</span>
      </button>
      <div class="douyin-mini-meta">
        <div class="douyin-mini-author"></div>
        <div class="douyin-mini-desc"></div>
      </div>
    `
    const exitBtn = ui.querySelector('.douyin-mini-exit') as HTMLElement | null
    exitBtn?.addEventListener('click', this.handleMiniExitClick)
    playerRoot.appendChild(ui)
    this.miniUiEl = ui
    this.applyMiniMeta()
  }

  private handleMiniExitClick = (e: Event) => {
    e.preventDefault()
    e.stopPropagation()
    this.exitMini()
  }

  private removeMiniUi() {
    this.clearChromeIdleTimer()
    const playerRoot = this.player?.root as HTMLElement | undefined
    playerRoot?.classList.remove('douyin-mini-idle')
    const exitBtn = this.miniUiEl?.querySelector('.douyin-mini-exit')
    exitBtn?.removeEventListener('click', this.handleMiniExitClick)
    this.miniUiEl?.remove()
    this.miniBgEl?.remove()
    this.miniUiEl = null
    this.miniBgEl = null
  }

  private clearChromeIdleTimer() {
    if (this.chromeIdleTimer) {
      clearTimeout(this.chromeIdleTimer)
      this.chromeIdleTimer = null
    }
  }

  /** 小窗控制栏与标题默认自动隐藏，鼠标移动/触摸/操作时显示 */
  private showMiniChrome() {
    const playerRoot = this.player?.root as HTMLElement | undefined
    if (!playerRoot || !this.isMini) return
    playerRoot.classList.remove('douyin-mini-idle')
    this.clearChromeIdleTimer()
    this.chromeIdleTimer = setTimeout(() => {
      this.chromeIdleTimer = null
      const root = this.player?.root as HTMLElement | undefined
      if (!root || !this.isMini) return
      const menuOpen = root.querySelector(
        '.xgplayer-playback-setting.slide-show, .xgplayer-volume.slide-show, .xgplayer-loop-playback.slide-show, .xgplayer-slider.slide-show'
      )
      if (menuOpen) {
        this.showMiniChrome()
        return
      }
      root.classList.add('douyin-mini-idle')
    }, MINI_CHROME_IDLE_DELAY)
  }

  private handleMiniActivity = () => {
    if (!this.isMini) return
    this.showMiniChrome()
  }

  private resolveOverlayHost() {
    const playerRoot = this.player?.root as HTMLElement | undefined
    const candidates: Array<HTMLElement | null | undefined> = [
      this.originalParent as HTMLElement | null,
      playerRoot?.closest('.slide-list') as HTMLElement | null,
      playerRoot?.closest('.sidebar-modal-player') as HTMLElement | null,
      playerRoot?.closest('.video-detail-container') as HTMLElement | null
    ]
    for (const candidate of candidates) {
      if (!candidate || !candidate.isConnected || candidate === document.body) continue
      let host: HTMLElement | null = candidate
      while (
        host &&
        host !== document.body &&
        host !== document.documentElement &&
        window.getComputedStyle(host).position === 'static'
      ) {
        host = host.parentElement
      }
      if (host && host !== document.body && host !== document.documentElement) {
        return host
      }
      return candidate
    }
    return document.body
  }

  private createOverlay() {
    this.removeOverlay()
    // 抖音网页版进入小窗后只把播放区替换为黑色占位，页面侧边栏与顶栏保持可见
    const host = this.resolveOverlayHost()
    const overlay = document.createElement('div')
    overlay.className = `douyin-mini-overlay${host === document.body ? ' douyin-mini-overlay-fixed' : ''}`
    overlay.innerHTML = `
      <div class="douyin-mini-overlay-inner">
        <div class="douyin-mini-overlay-title">正在「小窗模式」下播放</div>
        <button type="button" class="douyin-mini-overlay-exit">点击可退出小窗播放</button>
      </div>
    `
    const exitBtn = overlay.querySelector('.douyin-mini-overlay-exit')
    const onExit = (e: Event) => {
      e.stopPropagation()
      this.exitMini()
    }
    overlay.addEventListener('click', onExit)
    exitBtn?.addEventListener('click', onExit)
    host.appendChild(overlay)
    this.overlayEl = overlay
  }

  private removeOverlay() {
    if (this.overlayEl) {
      this.overlayEl.remove()
      this.overlayEl = null
    }
  }

  private bindPipWindowListeners(pipWindow: PipWindowLike) {
    this.unbindPipWindowListeners()
    const pageHideHandler = () => {
      this.cleanupMiniPip()
    }
    this.pipPageHideHandler = pageHideHandler
    this.pipResizeHandler = this.handlePipResize
    pipWindow.addEventListener('pagehide', pageHideHandler)
    pipWindow.addEventListener('resize', this.pipResizeHandler)
  }

  private unbindPipWindowListeners() {
    const win = this.pipWindow
    if (!win) return
    if (this.pipPageHideHandler) {
      win.removeEventListener('pagehide', this.pipPageHideHandler)
      this.pipPageHideHandler = null
    }
    if (this.pipResizeHandler) {
      win.removeEventListener('resize', this.pipResizeHandler)
      this.pipResizeHandler = null
    }
  }

  private triggerMiniSwitch(direction: 'next' | 'prev') {
    const now = Date.now()
    if (now - this.lastSwitchTime < MINI_GESTURE_COOLDOWN) return
    this.lastSwitchTime = now
    this.wheelDelta = 0
    const control = videosCtrolStore()
    if (direction === 'next') {
      control.handleNext()
    } else {
      control.handlePrev()
    }
  }

  private handleMiniWheel = (event: WheelEvent) => {
    if (!this.isMini) return
    const target = event.target as HTMLElement | null
    // 悬浮菜单区域内滚动不触发切换作品
    if (target?.closest('.xgplayer-slider')) return
    event.preventDefault()
    event.stopPropagation()
    const now = Date.now()
    if (now - this.lastSwitchTime < MINI_GESTURE_COOLDOWN) return
    this.wheelDelta += event.deltaY
    if (this.wheelResetTimer) clearTimeout(this.wheelResetTimer)
    this.wheelResetTimer = setTimeout(() => {
      this.wheelDelta = 0
      this.wheelResetTimer = null
    }, 260)
    if (this.wheelDelta >= 80) {
      this.triggerMiniSwitch('next')
    } else if (this.wheelDelta <= -80) {
      this.triggerMiniSwitch('prev')
    }
  }

  private handleMiniPointerDown = (event: PointerEvent) => {
    if (!this.isMini) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    const target = event.target as HTMLElement | null
    if (
      target?.closest(
        '.xgplayer-controls, .douyin-mini-exit, button, input, textarea, [data-no-drag], .xgplayer-slider, .xgplayer-start'
      )
    ) {
      return
    }
    const doc = this.pipWindow?.document ?? document
    this.gestureActive = true
    this.gestureDragged = false
    this.gesturePointerId = event.pointerId
    this.gestureStartX = event.clientX
    this.gestureStartY = event.clientY
    this.gestureLastY = event.clientY
    doc.addEventListener('pointermove', this.handleMiniPointerMove, {
      passive: false
    })
    doc.addEventListener('pointerup', this.handleMiniPointerUp)
    doc.addEventListener('pointercancel', this.handleMiniPointerUp)
  }

  private handleMiniPointerMove = (event: PointerEvent) => {
    if (!this.gestureActive || event.pointerId !== this.gesturePointerId) return
    const dy = event.clientY - this.gestureStartY
    const dx = event.clientX - this.gestureStartX
    this.gestureLastY = event.clientY
    if (!this.gestureDragged && Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) {
      this.gestureDragged = true
    }
    if (this.gestureDragged) {
      event.preventDefault()
    }
  }

  private handleMiniPointerUp = (event: PointerEvent) => {
    if (!this.gestureActive || event.pointerId !== this.gesturePointerId) return
    const doc = this.pipWindow?.document ?? document
    doc.removeEventListener('pointermove', this.handleMiniPointerMove)
    doc.removeEventListener('pointerup', this.handleMiniPointerUp)
    doc.removeEventListener('pointercancel', this.handleMiniPointerUp)
    this.gestureActive = false
    this.gesturePointerId = null
    if (!this.gestureDragged) return
    this.gestureDragged = false
    this.suppressClickUntil = Date.now() + 300
    const dy = this.gestureLastY - this.gestureStartY
    const rootHeight = (this.player?.root as HTMLElement | undefined)?.clientHeight || 270
    const threshold = Math.max(36, rootHeight * 0.16)
    if (dy <= -threshold) {
      this.triggerMiniSwitch('next')
    } else if (dy >= threshold) {
      this.triggerMiniSwitch('prev')
    }
  }

  private handleMiniClickCapture = (event: Event) => {
    if (Date.now() < this.suppressClickUntil) {
      event.preventDefault()
      event.stopPropagation()
      this.suppressClickUntil = 0
    }
  }

  private bindGestureListeners() {
    if (this.gestureBound) return
    const playerRoot = this.player?.root as HTMLElement | undefined
    if (!playerRoot) return
    const doc = this.pipWindow?.document ?? document
    this.gestureDoc = doc
    playerRoot.addEventListener('wheel', this.handleMiniWheel, { passive: false })
    playerRoot.addEventListener('pointerdown', this.handleMiniPointerDown)
    playerRoot.addEventListener('click', this.handleMiniClickCapture, true)
    playerRoot.addEventListener('pointermove', this.handleMiniActivity, { passive: true })
    playerRoot.addEventListener('pointerdown', this.handleMiniActivity, { passive: true })
    playerRoot.addEventListener('mouseenter', this.handleMiniActivity)
    doc.addEventListener('pointermove', this.handleMiniActivity, { passive: true })
    doc.addEventListener('pointerdown', this.handleMiniActivity, { passive: true })
    doc.addEventListener('touchstart', this.handleMiniActivity, { passive: true })
    doc.addEventListener('touchmove', this.handleMiniActivity, { passive: true })
    doc.addEventListener('wheel', this.handleMiniActivity, { passive: true })
    this.gestureBound = true
  }

  private unbindGestureListeners() {
    const playerRoot = this.player?.root as HTMLElement | undefined
    if (this.gestureDoc) {
      this.gestureDoc.removeEventListener('pointermove', this.handleMiniPointerMove)
      this.gestureDoc.removeEventListener('pointerup', this.handleMiniPointerUp)
      this.gestureDoc.removeEventListener('pointercancel', this.handleMiniPointerUp)
      this.gestureDoc.removeEventListener('pointermove', this.handleMiniActivity)
      this.gestureDoc.removeEventListener('pointerdown', this.handleMiniActivity)
      this.gestureDoc.removeEventListener('touchstart', this.handleMiniActivity)
      this.gestureDoc.removeEventListener('touchmove', this.handleMiniActivity)
      this.gestureDoc.removeEventListener('wheel', this.handleMiniActivity)
      this.gestureDoc = null
    }
    if (playerRoot) {
      playerRoot.removeEventListener('wheel', this.handleMiniWheel)
      playerRoot.removeEventListener('pointerdown', this.handleMiniPointerDown)
      playerRoot.removeEventListener('click', this.handleMiniClickCapture, true)
      playerRoot.removeEventListener('pointermove', this.handleMiniActivity)
      playerRoot.removeEventListener('pointerdown', this.handleMiniActivity)
      playerRoot.removeEventListener('mouseenter', this.handleMiniActivity)
    }
    this.clearChromeIdleTimer()
    if (this.wheelResetTimer) {
      clearTimeout(this.wheelResetTimer)
      this.wheelResetTimer = null
    }
    this.gestureActive = false
    this.gestureDragged = false
    this.gesturePointerId = null
    this.gestureBound = false
  }

  /**
   * 新激活的播放器接管当前小窗会话（切换作品时 PiP 窗口不关闭、不闪烁）
   */
  adoptSharedMiniSession() {
    if (this.isDestroyed || this.isMini) return
    const old = activeMiniOwner
    if (!old || old === this) return
    if (!old.pipWindow && !old.overlayEl) return
    if (handoverCleanupTimer) {
      clearTimeout(handoverCleanupTimer)
      handoverCleanupTimer = null
    }

    const pipWindow = old.pipWindow
    const wasPip = Boolean(pipWindow && !pipWindow.closed)

    // 旧播放器安静地从小窗退出（不关闭共享窗口，不重建浮层）
    old.unbindPipWindowListeners()
    old.unbindGestureListeners()
    old.removeMiniUi()
    old.removeOverlay()
    old.restoreRootPosition()
    old.isMini = false
    old.pipWindow = null
    old.overlayEl = null

    const playerRoot = this.player?.root as HTMLElement | undefined
    if (!playerRoot) return
    this.saveRootPosition()
    if (wasPip && pipWindow) {
      this.pipWindow = pipWindow
      pipWindow.document.documentElement.className =
        document.documentElement.className
      pipWindow.document.documentElement.style.cssText =
        document.documentElement.style.cssText
      pipWindow.document.documentElement.lang =
        document.documentElement.lang || 'zh-CN'
      playerRoot.classList.add('douyin-mini-pip')
      pipWindow.document.body.appendChild(playerRoot)
      this.createMiniUi()
      this.createOverlay()
      activeMiniOwner = this
      this.bindPipWindowListeners(pipWindow)
      this.syncMiniState(true)
      this.bindGestureListeners()
      this.showMiniChrome()
      requestAnimationFrame(() => {
        const player = this.player as any
        player?.resize?.()
        player?.play?.()?.catch?.(() => {})
      })
    } else {
      activeMiniOwner = this
      this.enterFallbackMini(true)
    }
  }

  private saveRootPosition() {
    const playerRoot = this.player.root as HTMLElement
    this.originalParent = playerRoot.parentNode
    this.originalNextSibling = playerRoot.nextSibling
    this.savedRootStyle = {
      position: playerRoot.style.position,
      width: playerRoot.style.width,
      height: playerRoot.style.height,
      top: playerRoot.style.top,
      left: playerRoot.style.left,
      zIndex: playerRoot.style.zIndex
    }
  }

  private restoreRootPosition() {
    const playerRoot = this.player?.root as HTMLElement | undefined
    if (!playerRoot) return
    playerRoot.classList.remove('douyin-mini-pip', 'douyin-mini-fallback', 'douyin-mini-idle')
    Object.entries(this.savedRootStyle).forEach(([key, value]) => {
      ;(playerRoot.style as any)[key] = value
    })
    if (this.originalParent && playerRoot.isConnected) {
      if (this.originalNextSibling && this.originalNextSibling.parentNode === this.originalParent) {
        this.originalParent.insertBefore(playerRoot, this.originalNextSibling)
      } else {
        this.originalParent.appendChild(playerRoot)
      }
    }
    this.originalParent = null
    this.originalNextSibling = null
    this.savedRootStyle = {}
  }

  private copyStylesToPip(pipDoc: Document) {
    // 复制主文档样式，保证播放器在 PiP 窗口中布局与主页面一致
    document.querySelectorAll('style, link[rel="stylesheet"]').forEach((node) => {
      if (node.tagName === 'LINK') {
        const link = pipDoc.createElement('link')
        link.rel = 'stylesheet'
        link.href = (node as HTMLLinkElement).href
        pipDoc.head.appendChild(link)
      } else {
        pipDoc.head.appendChild(node.cloneNode(true))
      }
    })
    const extraStyle = pipDoc.createElement('style')
    extraStyle.textContent = `
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        width: 100vw !important;
        height: 100vh !important;
        min-width: 0 !important;
        min-height: 0 !important;
        overflow: hidden !important;
        background: #000 !important;
      }
      .douyin-mini-pip {
        width: 100% !important;
        height: 100% !important;
        min-width: 0 !important;
        max-width: 100vw !important;
        max-height: 100vh !important;
        border-radius: 0 !important;
      }
      .douyin-mini-pip .video-info,
      .douyin-mini-pip .video-action,
      .douyin-mini-pip .video-search-btn,
      .douyin-mini-pip .douyin-danmaku-bar,
      .douyin-mini-pip .xgplayer-douyin-danmaku {
        display: none !important;
      }
      .douyin-mini-pip .xgplayer-progress-outer,
      .douyin-mini-pip .xgplayer-progress.active .xgplayer-progress-outer {
        height: 2px !important;
      }
    `
    pipDoc.head.appendChild(extraStyle)
  }

  private handlePipResize = () => {
    if (this.pipWindow) {
      const player = this.player as any
      player?.resize?.()
    }
  }

  private async enterMini() {
    if (this.isMini || this.isDestroyed) return
    const playerRoot = this.player.root as HTMLElement
    if (!playerRoot) return

    // 同一时间只有一个播放器持有小窗；手动从另一个播放器进入时先关闭旧会话
    if (activeMiniOwner && activeMiniOwner !== this) {
      if (handoverCleanupTimer) {
        clearTimeout(handoverCleanupTimer)
        handoverCleanupTimer = null
      }
      activeMiniOwner.cleanupMiniPip()
      activeMiniOwner = null
    }

    const wasPlaying = !this.player.paused
    this.saveRootPosition()
    this.savedBodyStyle = {
      position: document.body.style.position,
      width: document.body.style.width,
      top: document.body.style.top
    }

    const docPip = (window as any).documentPictureInPicture
    if (docPip?.requestWindow) {
      try {
        const pipWindow: PipWindowLike = await docPip.requestWindow({
          width: this.config.width,
          height: this.config.height,
          disallowReturnToOpener: true
        })
        if (this.isDestroyed) {
          pipWindow.close()
          return
        }
        this.pipWindow = pipWindow
        this.copyStylesToPip(pipWindow.document)
        pipWindow.document.documentElement.className = document.documentElement.className
        pipWindow.document.documentElement.style.cssText = document.documentElement.style.cssText
        pipWindow.document.documentElement.lang = document.documentElement.lang || 'zh-CN'

        playerRoot.classList.add('douyin-mini-pip')
        pipWindow.document.body.appendChild(playerRoot)
        this.createMiniUi()

        this.createOverlay()
        activeMiniOwner = this
        this.bindPipWindowListeners(pipWindow)
        this.bindGestureListeners()
        this.syncMiniState(true)
        this.showMiniChrome()
        // 移动 DOM 后重新计算播放器尺寸并恢复播放
        requestAnimationFrame(() => {
          const player = this.player as any
          player?.resize?.()
          if (wasPlaying) player?.play?.()?.catch?.(() => {})
        })
        return
      } catch (err) {
        console.warn('Document PiP 不可用，退回页面内小窗:', err)
        this.pipWindow = null
        Toast.warning('当前浏览器不支持系统小窗，已切换为页面内小窗')
      }
    }

    this.enterFallbackMini(wasPlaying)
  }

  private enterFallbackMini(wasPlaying: boolean) {
    const playerRoot = this.player.root as HTMLElement
    if (!playerRoot) return
    playerRoot.classList.add('douyin-mini-fallback')
    // 挂到 body 下，避免被页面内弹框/侧边栏的层叠上下文压在占位层下面
    document.body.appendChild(playerRoot)
    Object.assign(playerRoot.style, {
      position: 'fixed',
      width: `${this.config.width}px`,
      height: `${this.config.height}px`,
      top: 'auto',
      left: 'auto',
      right: '20px',
      bottom: '20px',
      zIndex: '3100'
    })
    this.createMiniUi()
    this.createOverlay()
    const overlay = this.overlayEl
    if (overlay) overlay.style.zIndex = '3000'
    activeMiniOwner = this
    this.bindGestureListeners()
    this.syncMiniState(true)
    this.showMiniChrome()
    requestAnimationFrame(() => {
      const player = this.player as any
      player?.resize?.()
      if (wasPlaying) player?.play?.()?.catch?.(() => {})
    })
  }

  private scheduleHandoverCleanup() {
    if (handoverCleanupTimer) clearTimeout(handoverCleanupTimer)
    handoverCleanupTimer = setTimeout(() => {
      handoverCleanupTimer = null
      if (activeMiniOwner === this) {
        this.cleanupMiniPip()
        activeMiniOwner = null
      }
    }, 250)
  }

  cleanupMiniPip() {
    if (handoverCleanupTimer) {
      clearTimeout(handoverCleanupTimer)
      handoverCleanupTimer = null
    }
    if (activeMiniOwner === this) activeMiniOwner = null
    this.unbindGestureListeners()
    if (this.pipWindow) {
      const win = this.pipWindow
      this.unbindPipWindowListeners()
      this.pipWindow = null
      if (!win.closed) {
        try {
          win.close()
        } catch {}
      }
    }
    this.removeMiniUi()
    this.removeOverlay()
    this.restoreRootPosition()
    if (this.player?.root) {
      requestAnimationFrame(() => {
        const player = this.player as any
        player?.resize?.()
      })
    }
    this.syncMiniState(false)
  }

  exitMini() {
    if (!this.isMini) return
    this.cleanupMiniPip()
  }

  destroy() {
    this.isDestroyed = true
    this.unbind(['click', 'touchend'], this.toggleMiniWin)
    if (activeMiniOwner === this) {
      // 当前播放器销毁时可能正在切换作品：先移除自身 UI 并保留 PiP 窗口，
      // 等新激活的播放器接管；若没有新播放器接管再清理，避免窗口残留
      this.unbindPipWindowListeners()
      this.unbindGestureListeners()
      this.removeMiniUi()
      const playerRoot = this.player?.root as HTMLElement | undefined
      playerRoot?.classList.remove('douyin-mini-pip', 'douyin-mini-fallback', 'douyin-mini-idle')
      this.scheduleHandoverCleanup()
      return
    }
    if (this.isMini || this.pipWindow || this.overlayEl) {
      this.cleanupMiniPip()
    }
  }

  render() {
    return `
    <xg-icon class="xgplayer-mini-win" data-state="normal">
      <div class="xgplayer-icon">
      <svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" focusable="false" style="font-size:32px"><path fill-rule="evenodd" clip-rule="evenodd" d="M14.373 9.83142C16.2869 9.83142 17.6218 9.83355 18.6289 9.96895C19.6073 10.1005 20.1254 10.3411 20.4944 10.7101C20.8634 11.0791 21.104 11.5972 21.2355 12.5756C21.3129 13.1512 21.3468 13.8337 21.3616 14.6703H21.8778C22.4697 14.6703 22.9541 14.6703 23.3622 14.6815C23.3467 13.7768 23.3091 12.9887 23.2177 12.3091C23.0563 11.1089 22.7111 10.0984 21.9086 9.29589C21.106 8.49334 20.0955 8.14814 18.8954 7.98679C17.7394 7.83138 16.2697 7.8314 14.4463 7.83142H14.4463H14.4462L14.373 7.83142H13.123L13.0738 7.83142C11.8299 7.83141 10.8268 7.8314 10.0186 7.9069C9.18538 7.98473 8.45861 8.14955 7.80253 8.54278C7.09726 8.96551 6.50713 9.55564 6.08441 10.2609C5.69117 10.917 5.52636 11.6438 5.44852 12.477C5.37303 13.2852 5.37303 14.2883 5.37305 15.5321V15.5321V15.5322V15.5814V15.6307V15.6307V15.6307C5.37303 16.8745 5.37303 17.8777 5.44852 18.6858C5.52636 19.5191 5.69117 20.2459 6.08441 20.9019C6.50713 21.6072 7.09726 22.1973 7.80253 22.6201C8.45861 23.0133 9.18539 23.1781 10.0186 23.256C10.8268 23.3314 11.8299 23.3314 13.0738 23.3314H13.1231H15.3051C15.1699 22.8486 15.1391 22.2571 15.1321 21.3314H13.1231C11.8184 21.3314 10.9089 21.3304 10.2047 21.2646C9.51491 21.2002 9.12413 21.0805 8.83074 20.9046C8.40758 20.651 8.0535 20.2969 7.79986 19.8737C7.62401 19.5803 7.50428 19.1896 7.43985 18.4998C7.37407 17.7956 7.37305 16.8861 7.37305 15.5814C7.37305 14.2768 7.37407 13.3672 7.43985 12.663C7.50428 11.9733 7.62401 11.5825 7.79986 11.2891C8.0535 10.866 8.40758 10.5119 8.83074 10.2582C9.12413 10.0824 9.51491 9.96266 10.2047 9.89823C10.9089 9.83244 11.8184 9.83142 13.123 9.83142H14.373ZM20.0756 16.6703L20.13 16.6703H22.627L22.6814 16.6703C23.1054 16.6702 23.5176 16.6701 23.8575 16.7158C24.2407 16.7673 24.678 16.8929 25.0412 17.2561C25.4044 17.6193 25.5299 18.0566 25.5814 18.4398C25.6271 18.7797 25.627 19.1918 25.627 19.6159L25.627 19.6703V21.1687L25.627 21.2231C25.627 21.6471 25.6271 22.0593 25.5814 22.3992C25.5299 22.7824 25.4044 23.2197 25.0412 23.5829C24.678 23.9461 24.2407 24.0716 23.8575 24.1231C23.5176 24.1688 23.1055 24.1688 22.6814 24.1687H22.6814L22.627 24.1687H20.13L20.0756 24.1687H20.0755C19.6515 24.1688 19.2394 24.1688 18.8995 24.1231C18.5163 24.0716 18.079 23.9461 17.7158 23.5829C17.3526 23.2197 17.2271 22.7824 17.1755 22.3992C17.1298 22.0593 17.1299 21.6472 17.13 21.2231V21.2231V21.2231L17.13 21.1687V19.6703L17.13 19.6159V19.6159V19.6159C17.1299 19.1918 17.1298 18.7797 17.1755 18.4398C17.2271 18.0566 17.3526 17.6193 17.7158 17.2561C18.079 16.8929 18.5163 16.7673 18.8995 16.7158C19.2394 16.6701 19.6515 16.6702 20.0756 16.6703H20.0756H20.0756ZM19.1587 18.699L19.1577 18.7063C19.1321 18.8965 19.13 19.1706 19.13 19.6703V21.1687C19.13 21.6683 19.1321 21.9425 19.1577 22.1327L19.1587 22.14L19.166 22.141C19.3562 22.1665 19.6303 22.1687 20.13 22.1687H22.627C23.1266 22.1687 23.4008 22.1665 23.591 22.141L23.5983 22.14L23.5993 22.1327C23.6248 21.9425 23.627 21.6683 23.627 21.1687V19.6703C23.627 19.1706 23.6248 18.8965 23.5993 18.7063L23.5983 18.699L23.591 18.698C23.4008 18.6724 23.1266 18.6703 22.627 18.6703H20.13C19.6303 18.6703 19.3562 18.6724 19.166 18.698L19.1587 18.699ZM9.67161 12.8317L10.8737 11.6296L13.5848 14.3407V13.0946V12.2446H15.2848V13.0946V14.3946L15.2848 14.4434C15.2848 14.8726 15.2849 15.2755 15.2406 15.6051C15.1913 15.9717 15.0736 16.372 14.7429 16.7027C14.4122 17.0334 14.0119 17.1511 13.6453 17.2004C13.3157 17.2447 12.9128 17.2447 12.4836 17.2446L12.4348 17.2446H11.1348H10.2848V15.5446H11.1348H12.3845L9.67161 12.8317Z" fill="currentColor"></path></svg>
      </div>
       <xg-slider class="xgplayer-slider xgplayer-box-douyin">
        <span class="douyin-tip-label">${this.tipText}</span>
        <span class="shortcutKey">U</span>
      </xg-slider>
    </xg-icon>`
  }
}

export default miniWin
