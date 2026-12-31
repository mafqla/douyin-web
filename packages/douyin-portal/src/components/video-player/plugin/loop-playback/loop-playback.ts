import { Plugin, Util, Events, type IPluginOptions } from 'xgplayer'
import { videosCtrolStore } from '@/stores/videos-control'
import './index.scss'

const { POSITIONS } = Plugin

type PlayMode = 'order' | 'reverse' | 'loop'

const MODE_LABELS: Record<PlayMode, string> = {
  order: '顺序连播',
  reverse: '倒序连播',
  loop: '循环播放'
}

// 弹框内记住用户选择的播放模式，默认使用单视频循环播放
let currentMode: PlayMode = 'loop'

const ICONS: Record<PlayMode, string> = {
  order: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h11"/><path d="M4 12h9"/><path d="M4 17h11"/><path d="M18 8v9"/><path d="M15.5 14.5 18 17l2.5-2.5"/></svg>`,
  reverse: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h11"/><path d="M4 12h9"/><path d="M4 17h11"/><path d="M18 17V8"/><path d="M15.5 9.5 18 7l2.5 2.5"/></svg>`,
  loop: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2l3.5 3.5L17 9"/><path d="M3.5 11V9a3.5 3.5 0 0 1 3.5-3.5h13"/><path d="M7 22l-3.5-3.5L7 15"/><path d="M20.5 13v2a3.5 3.5 0 0 1-3.5 3.5H4"/></svg>`
}

class loopPlayback extends Plugin {
  private videoControl: ReturnType<typeof videosCtrolStore> | null = null
  private mode: PlayMode = currentMode

  static get pluginName() {
    return 'loopPlayback'
  }

  static get defaultConfig() {
    return {
      position: POSITIONS.CONTROLS_RIGHT,
      index: 9,
      className: 'xgplayer-loop-playback',
      initialMode: '' as PlayMode | ''
    }
  }

  constructor(args: IPluginOptions) {
    super(args)
    const initialMode = (this.config as any)?.initialMode
    if (
      initialMode === 'order' ||
      initialMode === 'reverse' ||
      initialMode === 'loop'
    ) {
      this.mode = initialMode
    } else {
      this.mode = currentMode
    }
  }

  afterCreate() {
    this.videoControl = videosCtrolStore()
    this.applyMode()
    // 桌面端：悬停（触碰）即展开弹层，点击触发按钮不再切换；触摸屏无 hover，点击才展开
    if (Util.checkTouchSupport()) {
      this.bind('touchend', this.handleClick)
    } else {
      this.bind('click', this.handleClick)
      const root = this.getRoot()
      if (root) {
        root.addEventListener('mouseenter', this.handleMouseEnter)
        root.addEventListener('mouseleave', this.handleMouseLeave)
      }
    }
    this.on(Events.ENDED, this.handleEnded)
    window.addEventListener('keydown', this.handleKeydown, true)
  }

  private getRoot() {
    return this.root as HTMLElement | undefined
  }

  private applyMode() {
    const isLoop = this.mode === 'loop'
    const media = this.player.media as HTMLVideoElement | undefined
    if (media) media.loop = isLoop
    try {
      ;(this.player as any).loop = isLoop
    } catch {
      // ignore
    }
    const root = this.getRoot()
    if (!root) return
    root.setAttribute('data-mode', this.mode)
    const label = root.querySelector('.xgplayer-loop-label')
    if (label) label.textContent = MODE_LABELS[this.mode]
    const icon = root.querySelector('.xgplayer-loop-icon')
    if (icon) icon.innerHTML = ICONS[this.mode]
    root
      .querySelectorAll<HTMLElement>('[data-loop-mode]')
      .forEach((item) => {
        item.classList.toggle(
          'is-active',
          item.getAttribute('data-loop-mode') === this.mode
        )
      })
  }

  private setMode(mode: PlayMode) {
    this.mode = mode
    currentMode = mode
    this.applyMode()
    // 选完模式后收起弹层，本次悬停内不再自动弹出，移出控件后恢复
    const root = this.getRoot()
    if (root) root.classList.add('is-suppressed')
    this.closeMenu()
  }

  private openMenu() {
    const root = this.getRoot()
    if (!root) return
    if (root.classList.contains('is-suppressed')) return
    root.classList.add('is-open', 'slide-show')
    this.clampMenuInPlayer()
  }

  // 播放器容器是 overflow:hidden，靠右的控件居中展开时会溢出被裁掉，这里做一次水平回拉
  private clampMenuInPlayer() {
    const root = this.getRoot()
    const menu = root?.querySelector<HTMLElement>('.xgplayer-loop-menu')
    const playerEl = this.player.root as HTMLElement | undefined
    if (!root || !menu) return
    const padding = 8
    menu.style.left = '50%'
    menu.style.transform = 'translateX(-50%)'
    const menuRect = menu.getBoundingClientRect()
    const bound = (playerEl || root).getBoundingClientRect()
    if (!menuRect.width || !bound.width) return
    let shift = 0
    if (menuRect.right > bound.right - padding) {
      shift = bound.right - padding - menuRect.right
    } else if (menuRect.left < bound.left + padding) {
      shift = bound.left + padding - menuRect.left
    }
    if (shift) {
      menu.style.transform = `translateX(calc(-50% + ${Math.round(shift)}px))`
    }
  }

  private closeMenu() {
    this.getRoot()?.classList.remove('is-open', 'slide-show')
  }

  private handleMouseEnter = () => {
    this.openMenu()
  }

  private handleMouseLeave = () => {
    this.getRoot()?.classList.remove('is-suppressed')
    this.closeMenu()
  }

  handleClick = (event: Event) => {
    const target = event.target as HTMLElement | null
    const modeItem = target?.closest<HTMLElement>('[data-loop-mode]')
    if (modeItem) {
      event.stopPropagation()
      const mode = modeItem.getAttribute('data-loop-mode') as PlayMode
      if (mode) this.setMode(mode)
      return
    }
    // 触摸屏没有 hover，点触发按钮展开/收起弹层；桌面端不做点击切换
    if (!Util.checkTouchSupport()) return
    const root = this.getRoot()
    if (!root) return
    if (root.classList.contains('is-open')) {
      this.closeMenu()
    } else {
      root.classList.add('is-open')
    }
  }

  private handleKeydown = (event: KeyboardEvent) => {
    if (
      event.key.toLowerCase() !== 'k' ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      event.repeat
    ) {
      return
    }
    const target = event.target as HTMLElement | null
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable)
    ) {
      return
    }
    const modes: PlayMode[] = ['loop', 'order', 'reverse']
    const nextMode = modes[(modes.indexOf(this.mode) + 1) % modes.length]
    event.preventDefault()
    event.stopImmediatePropagation()
    this.setMode(nextMode)
  }

  private handleEnded = () => {
    if (this.mode === 'loop') {
      // 兜底：部分情况下 loop 属性未生效时手动从头播放
      const media = this.player.media as HTMLVideoElement | undefined
      if (media) {
        media.loop = true
        if (media.currentTime > 0) media.currentTime = 0
      }
      this.player.play?.()
      return
    }
    if (this.mode === 'order') {
      this.videoControl?.handleNext()
    } else if (this.mode === 'reverse') {
      this.videoControl?.handlePrev()
    }
  }

  destroy() {
    const eventName = Util.checkTouchSupport() ? 'touchend' : 'click'
    this.unbind(eventName, this.handleClick)
    this.off(Events.ENDED, this.handleEnded)
    const root = this.getRoot()
    if (root) {
      root.removeEventListener('mouseenter', this.handleMouseEnter)
      root.removeEventListener('mouseleave', this.handleMouseLeave)
    }
    window.removeEventListener('keydown', this.handleKeydown, true)
  }

  render() {
    const mode = this.mode
    return `<xg-icon class="xgplayer-loop-playback" data-mode="${mode}">
      <div class="xgplayer-loop-trigger">
        <span class="xgplayer-loop-icon">${ICONS[mode]}</span>
        <span class="xgplayer-loop-label">${MODE_LABELS[mode]}</span>
      </div>
      <div class="xgplayer-loop-menu">
        <div class="xgplayer-loop-item${
          mode === 'order' ? ' is-active' : ''
        }" data-loop-mode="order">
          <span class="xgplayer-loop-item-icon">${ICONS.order}</span>
          <span>顺序连播</span>
        </div>
        <div class="xgplayer-loop-item${
          mode === 'reverse' ? ' is-active' : ''
        }" data-loop-mode="reverse">
          <span class="xgplayer-loop-item-icon">${ICONS.reverse}</span>
          <span>倒序连播</span>
        </div>
        <div class="xgplayer-loop-item${
          mode === 'loop' ? ' is-active' : ''
        }" data-loop-mode="loop">
          <span class="xgplayer-loop-item-icon">${ICONS.loop}</span>
          <span>循环播放</span>
        </div>
        <div class="xgplayer-loop-footer">K键快捷切换</div>
      </div>
    </xg-icon>`
  }
}

export default loopPlayback