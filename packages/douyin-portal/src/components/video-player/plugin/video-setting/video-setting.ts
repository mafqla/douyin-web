import { Plugin, Events, type IPluginOptions } from 'xgplayer'
import { playerSettingStore } from '@/stores/player-setting'
import './index.scss'

const { POSITIONS } = Plugin

// 右侧控制栏从靠近设置按钮的一侧开始，按剩余空间逐个收起
const COLLAPSE_ITEMS = [
  { key: 'loop', selector: '.xgplayer-loop-playback' },
  { key: 'auto', selector: '.xgplayer-autoplay-setting' },
  { key: 'immersive', selector: '.xgplayer-immersive-switch-setting' },
  { key: 'clarity', selector: '.xgplayer-clarity-switch' },
  { key: 'playback', selector: '.xgplayer-playback-setting' },
  { key: 'watchLater', selector: '.xgplayer-watch-later' },
  { key: 'miniWin', selector: '.xgplayer-mini-win' },
  { key: 'cssFullscreen', selector: '.xgplayer-cssfullscreen' }
] as const

type CollapseKey = (typeof COLLAPSE_ITEMS)[number]['key']

const LOOP_MODE_LABELS: Record<string, string> = {
  order: '顺序连播',
  reverse: '倒序连播',
  loop: '循环播放'
}

const CHEVRON_SVG =
  '<svg class="douyin-setting-chevron" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
const CHECK_SVG =
  '<svg class="douyin-setting-check" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 8.5 6.5 11.5 12.5 4.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'

class VideoSetting extends Plugin {
  private playerRoot: HTMLElement | null = null
  private settingStore: ReturnType<typeof playerSettingStore> | null = null
  private resizeObserver: ResizeObserver | null = null
  private mutationObserver: MutationObserver | null = null
  private closeTimer: number | null = null
  private lastPointerType = 'mouse'
  private collapsedKeys: CollapseKey[] = []
  private submenu: CollapseKey | null = null
  private panelSignature = ''
  private updateRaf: number | null = null
  private storeUnsubscribe: (() => void) | null = null

  static get pluginName() {
    return 'videoSetting'
  }

  static get defaultConfig() {
    return {
      position: POSITIONS.CONTROLS_RIGHT,
      index: 11,
      className: 'xgplayer-setting-list'
    }
  }

  constructor(args: IPluginOptions) {
    super(args)
  }

  afterCreate() {
    this.settingStore = playerSettingStore()
    this.playerRoot = (this.player?.root as HTMLElement) || null
    const root = this.getRoot()
    if (root) {
      root.addEventListener('click', this.handleClick)
      root.addEventListener('mousedown', this.stopPropagation)
      root.addEventListener('pointerdown', this.handleRootPointerDown)
      root.addEventListener('dblclick', this.stopPropagation)
      root.addEventListener('pointerenter', this.handlePointerEnter)
      root.addEventListener('pointerleave', this.handlePointerLeave)
      const panel = root.querySelector<HTMLElement>('.douyin-setting-panel')
      panel?.addEventListener('pointerenter', this.handlePointerEnter)
      panel?.addEventListener('pointerleave', this.handlePointerLeave)
    }
    document.addEventListener('pointerdown', this.handleDocumentPointerDown, true)
    window.addEventListener('resize', this.handleWindowResize)
    this.on(Events.CSS_FULLSCREEN_CHANGE, this.handleFullscreenChange)

    if (this.playerRoot && typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.scheduleUpdate()
      })
      this.resizeObserver.observe(this.playerRoot)
    }

    const rightGrid = this.playerRoot?.querySelector<HTMLElement>('.xg-right-grid')
    if (rightGrid && typeof MutationObserver !== 'undefined') {
      this.mutationObserver = new MutationObserver(() => {
        this.scheduleUpdate()
      })
      this.mutationObserver.observe(rightGrid, { childList: true })
    }

    this.updateCompactState()
    requestAnimationFrame(() => this.updateCompactState())
    window.setTimeout(() => this.updateCompactState(), 200)
    this.subscribeStore()
  }

  private subscribeStore() {
    const store = this.settingStore as any
    if (store?.$subscribe) {
      this.storeUnsubscribe = store.$subscribe(() => {
        this.syncPanelUI()
      })
    }
  }

  private getRoot() {
    return this.root as HTMLElement | undefined
  }

  private stopPropagation = (event: Event) => {
    event.stopPropagation()
  }

  private handleRootPointerDown = (event: Event) => {
    const pointerEvent = event as PointerEvent
    if (pointerEvent.pointerType) {
      this.lastPointerType = pointerEvent.pointerType
    }
    event.stopPropagation()
  }

  private scheduleUpdate = () => {
    if (this.updateRaf !== null) return
    this.updateRaf = requestAnimationFrame(() => {
      this.updateRaf = null
      this.updateCompactState()
    })
  }

  private handleWindowResize = () => {
    this.scheduleUpdate()
  }

  private handleFullscreenChange = () => {
    this.syncPanelUI()
  }

  private handleDocumentPointerDown = (event: Event) => {
    const root = this.getRoot()
    if (!root) return
    const target = event.target as Node | null
    if (target && root.contains(target)) return
    this.closePanel()
  }

  private restoreCollapsedItems() {
    const rightGrid = this.playerRoot?.querySelector<HTMLElement>('.xg-right-grid')
    if (!rightGrid) return
    rightGrid
      .querySelectorAll<HTMLElement>('[data-douyin-collapse-hidden]')
      .forEach((el) => {
        el.style.removeProperty('display')
        delete el.dataset.douyinCollapseHidden
      })
  }

  private isRightGridFitting(rightGrid: HTMLElement, root: HTMLElement) {
    if (!rightGrid.clientWidth) return true
    const children = [...rightGrid.children].filter((child) => {
      if (child === root) return false
      const rect = child.getBoundingClientRect()
      const style = getComputedStyle(child)
      return (
        style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        rect.width > 0
      )
    })
    if (!children.length) return true

    const rows = new Set(
      children.map((child) => {
        const rect = child.getBoundingClientRect()
        return Math.round(rect.top + rect.height / 2)
      })
    )
    if (rows.size > 1) return false
    if (rightGrid.scrollWidth > rightGrid.clientWidth + 1) return false

    const gridRect = rightGrid.getBoundingClientRect()
    for (const child of children) {
      const rect = child.getBoundingClientRect()
      if (rect.left < gridRect.left - 1 || rect.right > gridRect.right + 1) {
        return false
      }
    }

    // 左侧控制栏（播放/时间/章节/弹幕）同样不能换行或被挤压溢出
    const leftGrid = this.playerRoot?.querySelector<HTMLElement>('.xg-left-grid')
    if (!leftGrid || !leftGrid.clientWidth) return true
    const leftChildren = [...leftGrid.children].filter((child) => {
      const rect = child.getBoundingClientRect()
      const style = getComputedStyle(child)
      return (
        style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        rect.width > 0
      )
    })
    if (!leftChildren.length) return true
    const leftRows = new Set(
      leftChildren.map((child) => {
        const rect = child.getBoundingClientRect()
        return Math.round(rect.top + rect.height / 2)
      })
    )
    if (leftRows.size > 1) return false
    if (leftGrid.scrollWidth > leftGrid.clientWidth + 1) return false
    const leftGridRect = leftGrid.getBoundingClientRect()
    for (const child of leftChildren) {
      const rect = child.getBoundingClientRect()
      if (rect.left < leftGridRect.left - 1 || rect.right > leftGridRect.right + 1) {
        return false
      }
    }
    return true
  }

  private getCandidates(rightGrid: HTMLElement, root: HTMLElement) {
    const candidates: { el: HTMLElement; key: CollapseKey }[] = []
    for (const item of COLLAPSE_ITEMS) {
      const el = rightGrid.querySelector<HTMLElement>(item.selector)
      if (!el || el === root) continue
      const style = getComputedStyle(el)
      if (style.display === 'none' || el.getBoundingClientRect().width <= 0) {
        continue
      }
      candidates.push({ el, key: item.key })
    }
    return candidates
  }

  private applyCollapsed(
    hidden: { el: HTMLElement; key: CollapseKey }[],
    compactLayout: boolean
  ) {
    const playerRoot = this.playerRoot
    const root = this.getRoot()
    if (!playerRoot || !root) return

    playerRoot.classList.toggle('douyin-setting-compact', compactLayout)
    const keys = hidden.map((item) => item.key)
    this.collapsedKeys = keys

    if (this.submenu && !keys.includes(this.submenu)) {
      this.submenu = null
    }

    if (keys.length > 0) {
      root.style.display = 'block'
      this.renderPanel()
    } else {
      root.style.display = 'none'
      this.clearCollapsedUi()
    }
  }

  private clearCollapsedUi() {
    this.collapsedKeys = []
    this.submenu = null
    this.panelSignature = ''
    const panel = this.getRoot()?.querySelector<HTMLElement>(
      '.douyin-setting-panel'
    )
    if (panel) panel.innerHTML = ''
    this.closePanel()
  }

  private updateCompactState = () => {
    const playerRoot = this.playerRoot
    const root = this.getRoot()
    if (!playerRoot || !root) return
    const rightGrid = playerRoot.querySelector<HTMLElement>('.xg-right-grid')
    if (!rightGrid) return

    const isMini =
      playerRoot.classList.contains('douyin-mini-pip') ||
      playerRoot.classList.contains('douyin-mini-fallback')
    if (isMini || !playerRoot.clientWidth) {
      this.restoreCollapsedItems()
      playerRoot.classList.remove('douyin-setting-compact')
      root.style.display = 'none'
      this.clearCollapsedUi()
      return
    }

    // 先恢复所有按钮，按真实宽度判断是否需要进入收起流程
    this.restoreCollapsedItems()
    root.style.display = 'none'
    playerRoot.classList.remove('douyin-setting-compact')

    if (this.isRightGridFitting(rightGrid, root)) {
      this.clearCollapsedUi()
      return
    }

    // 禁止换行并压缩章节按钮后，如果不需要收起任何按钮则保持全部显示
    playerRoot.classList.add('douyin-setting-compact')
    if (this.isRightGridFitting(rightGrid, root)) {
      this.applyCollapsed([], true)
      return
    }

    const candidates = this.getCandidates(rightGrid, root)
    const hidden: { el: HTMLElement; key: CollapseKey }[] = []
    root.style.display = 'block'

    for (const item of candidates) {
      item.el.style.display = 'none'
      item.el.dataset.douyinCollapseHidden = '1'
      hidden.push(item)
      if (this.isRightGridFitting(rightGrid, root)) break
    }

    this.applyCollapsed(hidden, true)
  }

  private positionPanel() {
    const root = this.getRoot()
    const panel = root?.querySelector<HTMLElement>('.douyin-setting-panel')
    const playerRoot = this.playerRoot
    if (!root || !panel || !playerRoot) return
    panel.style.transform = ''
    const playerRect = playerRoot.getBoundingClientRect()
    const panelRect = panel.getBoundingClientRect()
    if (!panelRect.width || !playerRect.width) return
    const padding = 8
    let shift = 0
    if (panelRect.left < playerRect.left + padding) {
      shift = playerRect.left + padding - panelRect.left
    } else if (panelRect.right > playerRect.right - padding) {
      shift = playerRect.right - padding - panelRect.right
    }
    if (shift) {
      panel.style.transform = `translateX(calc(-50% + ${Math.round(shift)}px))`
    }
  }

  private openPanel() {
    const root = this.getRoot()
    if (!root || root.style.display === 'none' || !this.collapsedKeys.length) {
      return
    }
    this.clearCloseTimer()
    this.renderPanel()
    root.classList.add('is-open')
    this.positionPanel()
  }

  private closePanel() {
    this.clearCloseTimer()
    const root = this.getRoot()
    if (root) {
      root.classList.remove('is-open')
      this.submenu = null
    }
  }

  private scheduleClosePanel() {
    this.clearCloseTimer()
    this.closeTimer = window.setTimeout(() => {
      this.closeTimer = null
      const root = this.getRoot()
      if (!root) return
      // 指针仍停在齿轮按钮或面板内时不要关闭，避免从按钮移向面板途中误收起
      if (root.matches(':hover')) return
      root.classList.remove('is-open')
      this.submenu = null
    }, 300)
  }

  private clearCloseTimer() {
    if (this.closeTimer !== null) {
      window.clearTimeout(this.closeTimer)
      this.closeTimer = null
    }
  }

  private handlePointerEnter = (event: Event) => {
    const pointerEvent = event as PointerEvent
    if (pointerEvent.pointerType === 'touch') return
    this.openPanel()
  }

  private handlePointerLeave = (event: Event) => {
    const pointerEvent = event as PointerEvent
    if (pointerEvent.pointerType === 'touch') return
    const root = this.getRoot()
    const related = pointerEvent.relatedTarget as Node | null
    if (root && related && root.contains(related)) return
    this.scheduleClosePanel()
  }

  private triggerOriginal(selector: string) {
    const el = this.playerRoot?.querySelector<HTMLElement>(selector)
    if (!el) return false
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    return true
  }

  private getClarityLabel() {
    const text = this.playerRoot
      ?.querySelector<HTMLElement>('.xgplayer-clarity-switch .clarity-btn-text')
      ?.textContent?.trim()
    return text || '智能'
  }

  private getClarityOptions() {
    const nodes = [
      ...(this.playerRoot?.querySelectorAll<HTMLElement>(
        '.xgplayer-clarity-switch .clarity-item'
      ) || [])
    ]
    if (nodes.length) {
      return nodes.map((node) => ({
        value: node.dataset.value || '',
        label: node.dataset.label || node.textContent?.trim() || ''
      }))
    }
    return [
      { value: '1080p', label: '高清 1080P' },
      { value: '720p', label: '高清 720P' },
      { value: '540p', label: '标清 540P' },
      { value: 'auto', label: '智能' }
    ]
  }

  private formatRate(rate: number) {
    return `${rate}x`
  }

  private getPlaybackOptions() {
    const nodes = [
      ...(this.playerRoot?.querySelectorAll<HTMLElement>(
        '.xgplayer-playback-setting .xgplayer-playratio-item'
      ) || [])
    ]
    if (nodes.length) {
      return nodes.map((node) => ({
        value: node.dataset.id || '',
        label: node.textContent?.trim() || ''
      }))
    }
    return [0.75, 1, 1.25, 1.5, 2].map((rate) => ({
      value: String(rate),
      label: `${rate}x`
    }))
  }

  private getLoopMode() {
    const root = this.playerRoot?.querySelector<HTMLElement>(
      '.xgplayer-loop-playback'
    )
    return root?.dataset.mode || 'loop'
  }

  private renderRow(key: CollapseKey) {
    if (key === 'auto') {
      return `<div class="douyin-setting-row">
        <span class="douyin-setting-row-label">连播</span>
        <button type="button" class="douyin-setting-switch" data-setting-switch="auto" role="switch" aria-checked="true"><span></span></button>
      </div>`
    }
    if (key === 'immersive') {
      return `<div class="douyin-setting-row">
        <span class="douyin-setting-row-label">清屏</span>
        <button type="button" class="douyin-setting-switch" data-setting-switch="immersive" role="switch" aria-checked="false"><span></span></button>
      </div>`
    }
    if (key === 'clarity') {
      return `<button type="button" class="douyin-setting-row douyin-setting-row-button" data-setting-open-sub="clarity">
        <span class="douyin-setting-row-label">清晰度</span>
        <span class="douyin-setting-row-main"><span class="douyin-setting-row-value" data-setting-clarity-value>${this.getClarityLabel()}</span>${CHEVRON_SVG}</span>
      </button>`
    }
    if (key === 'playback') {
      const rate = this.settingStore?.playbackRate ?? 1
      return `<button type="button" class="douyin-setting-row douyin-setting-row-button" data-setting-open-sub="playback">
        <span class="douyin-setting-row-label">倍速</span>
        <span class="douyin-setting-row-main"><span class="douyin-setting-row-value" data-setting-playback-value>${this.formatRate(rate)}</span>${CHEVRON_SVG}</span>
      </button>`
    }
    if (key === 'loop') {
      const mode = this.getLoopMode()
      return `<button type="button" class="douyin-setting-row douyin-setting-row-button" data-setting-open-sub="loop">
        <span class="douyin-setting-row-label">连播</span>
        <span class="douyin-setting-row-main"><span class="douyin-setting-row-value" data-setting-loop-value>${LOOP_MODE_LABELS[mode] || '循环播放'}</span>${CHEVRON_SVG}</span>
      </button>`
    }
    if (key === 'watchLater') {
      return `<button type="button" class="douyin-setting-row douyin-setting-row-button" data-setting-action="watchLater">
        <span class="douyin-setting-row-label">稍后再看</span>
        <span class="douyin-setting-row-main">${CHEVRON_SVG}</span>
      </button>`
    }
    if (key === 'miniWin') {
      return `<button type="button" class="douyin-setting-row douyin-setting-row-button" data-setting-action="miniWin">
        <span class="douyin-setting-row-label">小窗播放</span>
        <span class="douyin-setting-row-main">${CHEVRON_SVG}</span>
      </button>`
    }
    const isCssFull = Boolean((this.player as any)?.isCssfullScreen)
    return `<button type="button" class="douyin-setting-row douyin-setting-row-button" data-setting-action="cssFullscreen">
      <span class="douyin-setting-row-label" data-setting-cssfull-label>${isCssFull ? '退出网页全屏' : '网页全屏'}</span>
      <span class="douyin-setting-row-main">${CHEVRON_SVG}</span>
    </button>`
  }

  private renderSubmenu(key: CollapseKey) {
    let title = ''
    let options: { value: string; label: string }[] = []
    let activeValue = ''
    if (key === 'clarity') {
      title = '清晰度'
      options = this.getClarityOptions()
      activeValue = this.settingStore?.clarity || 'auto'
    } else if (key === 'playback') {
      title = '倍速'
      options = this.getPlaybackOptions()
      activeValue = String(this.settingStore?.playbackRate ?? 1)
    } else if (key === 'loop') {
      title = '循环播放'
      options = ['order', 'reverse', 'loop'].map((mode) => ({
        value: mode,
        label: LOOP_MODE_LABELS[mode]
      }))
      activeValue = this.getLoopMode()
    }

    const items = options
      .map((option) => {
        const active =
          key === 'playback'
            ? Math.abs(Number(option.value) - Number(activeValue)) < 0.01
            : option.value === activeValue
        return `<button type="button" class="douyin-setting-row douyin-setting-row-button douyin-setting-option${active ? ' is-active' : ''}" data-setting-choice="${key}" data-setting-value="${option.value}">
          <span class="douyin-setting-row-label">${option.label}</span>
          <span class="douyin-setting-row-main">${active ? CHECK_SVG : ''}</span>
        </button>`
      })
      .join('')

    return `<button type="button" class="douyin-setting-row douyin-setting-row-button douyin-setting-back" data-setting-back>
        <span class="douyin-setting-back-title"><svg class="douyin-setting-back-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M10 3.5 5.5 8 10 12.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>${title}</span>
      </button>
      <div class="douyin-setting-submenu-list">${items}</div>`
  }

  private renderPanel() {
    const root = this.getRoot()
    const panel = root?.querySelector<HTMLElement>('.douyin-setting-panel')
    if (!panel) return
    if (!this.collapsedKeys.length) {
      panel.innerHTML = ''
      this.panelSignature = ''
      return
    }
    const signature = `${this.collapsedKeys.join(',')}|${this.submenu || ''}`
    if (signature === this.panelSignature) {
      this.syncPanelUI()
      return
    }
    this.panelSignature = signature
    if (this.submenu && this.collapsedKeys.includes(this.submenu)) {
      panel.innerHTML = this.renderSubmenu(this.submenu)
    } else {
      panel.innerHTML = this.collapsedKeys
        .map((key) => this.renderRow(key))
        .join('')
    }
    this.syncPanelUI()
  }

  private handleClick = (event: Event) => {
    event.stopPropagation()
    const target = event.target as HTMLElement | null
    if (!target) return

    const switchBtn = target.closest<HTMLElement>('[data-setting-switch]')
    if (switchBtn) {
      const key = switchBtn.getAttribute('data-setting-switch')
      if (key === 'auto') {
        const plugin = this.player?.getPlugin?.('automaticContinuous') as any
        if (plugin?.toggleAuto) {
          plugin.toggleAuto()
        } else if (this.settingStore) {
          this.settingStore.setAutoContinuous(!this.settingStore.isAutoContinuous)
        }
      } else if (key === 'immersive') {
        const plugin = this.player?.getPlugin?.('immersiveSwitch') as any
        if (plugin?.toggleImmersive) {
          plugin.toggleImmersive()
        } else if (this.settingStore) {
          this.settingStore.setImmersive(!this.settingStore.isImmersive)
        }
      }
      this.syncPanelUI()
      return
    }

    const openSub = target.closest<HTMLElement>('[data-setting-open-sub]')
    if (openSub) {
      const key = openSub.getAttribute('data-setting-open-sub') as CollapseKey
      if (key && this.collapsedKeys.includes(key)) {
        this.submenu = this.submenu === key ? null : key
        this.renderPanel()
        this.positionPanel()
      }
      return
    }

    if (target.closest('[data-setting-back]')) {
      this.submenu = null
      this.renderPanel()
      this.positionPanel()
      return
    }

    const choice = target.closest<HTMLElement>('[data-setting-choice]')
    if (choice) {
      const type = choice.getAttribute('data-setting-choice') as CollapseKey
      const value = choice.getAttribute('data-setting-value') || ''
      if (type === 'clarity') {
        const node = [
          ...(this.playerRoot?.querySelectorAll<HTMLElement>(
            '.xgplayer-clarity-switch .clarity-item'
          ) || [])
        ].find((item) => item.dataset.value === value)
        if (node) {
          node.dispatchEvent(
            new MouseEvent('click', { bubbles: true, cancelable: true })
          )
        }
      } else if (type === 'playback') {
        const targetRate = Number(value)
        const node = [
          ...(this.playerRoot?.querySelectorAll<HTMLElement>(
            '.xgplayer-playback-setting .xgplayer-playratio-item'
          ) || [])
        ].find((item) => Math.abs(Number(item.dataset.id) - targetRate) < 0.01)
        if (node) {
          node.dispatchEvent(
            new MouseEvent('click', { bubbles: true, cancelable: true })
          )
        } else if (this.settingStore && Number.isFinite(targetRate)) {
          this.settingStore.setPlaybackRate(targetRate)
          this.player.playbackRate = targetRate
        }
      } else if (type === 'loop') {
        const node = [
          ...(this.playerRoot?.querySelectorAll<HTMLElement>(
            '.xgplayer-loop-playback [data-loop-mode]'
          ) || [])
        ].find((item) => item.dataset.loopMode === value)
        node?.dispatchEvent(
          new MouseEvent('click', { bubbles: true, cancelable: true })
        )
      }
      this.submenu = null
      this.renderPanel()
      this.positionPanel()
      return
    }

    const actionBtn = target.closest<HTMLElement>('[data-setting-action]')
    if (actionBtn) {
      const action = actionBtn.getAttribute('data-setting-action')
      if (action === 'miniWin') {
        this.closePanel()
        this.triggerOriginal('.xgplayer-mini-win')
      } else if (action === 'watchLater') {
        this.triggerOriginal('.xgplayer-watch-later')
        this.closePanel()
      } else if (action === 'cssFullscreen') {
        const player = this.player as any
        if (player) {
          if (player.isCssfullScreen) {
            player.exitCssFullscreen?.()
          } else {
            player.getCssFullscreen?.()
          }
        } else {
          this.triggerOriginal('.xgplayer-cssfullscreen')
        }
        this.syncPanelUI()
      }
      return
    }

    if (target.closest('.re3Eti61') || target.closest('.QtOUBShQ')) {
      if (this.lastPointerType === 'touch') {
        const root = this.getRoot()
        if (root?.classList.contains('is-open')) {
          this.closePanel()
        } else {
          this.openPanel()
        }
      } else {
        this.openPanel()
      }
    }
  }

  private syncPanelUI = () => {
    const root = this.getRoot()
    const store = this.settingStore
    if (!root || !store) return

    root.querySelectorAll<HTMLElement>('[data-setting-switch]').forEach((el) => {
      const key = el.getAttribute('data-setting-switch')
      const checked =
        key === 'auto' ? store.isAutoContinuous : store.isImmersive
      el.classList.toggle('is-checked', Boolean(checked))
      el.setAttribute('aria-checked', String(Boolean(checked)))
    })

    const clarityValue = root.querySelector<HTMLElement>(
      '[data-setting-clarity-value]'
    )
    if (clarityValue) {
      clarityValue.textContent = this.getClarityLabel()
    }

    const playbackValue = root.querySelector<HTMLElement>(
      '[data-setting-playback-value]'
    )
    if (playbackValue) {
      playbackValue.textContent = this.formatRate(store.playbackRate)
    }

    const loopValue = root.querySelector<HTMLElement>('[data-setting-loop-value]')
    if (loopValue) {
      const mode = this.getLoopMode()
      loopValue.textContent = LOOP_MODE_LABELS[mode] || '循环播放'
    }

    const cssLabel = root.querySelector<HTMLElement>(
      '[data-setting-cssfull-label]'
    )
    if (cssLabel) {
      const isCssFull = Boolean((this.player as any)?.isCssfullScreen)
      cssLabel.textContent = isCssFull ? '退出网页全屏' : '网页全屏'
    }
  }

  destroy() {
    const root = this.getRoot()
    if (root) {
      root.removeEventListener('click', this.handleClick)
      root.removeEventListener('mousedown', this.stopPropagation)
      root.removeEventListener('pointerdown', this.handleRootPointerDown)
      root.removeEventListener('dblclick', this.stopPropagation)
      root.removeEventListener('pointerenter', this.handlePointerEnter)
      root.removeEventListener('pointerleave', this.handlePointerLeave)
      const panel = root.querySelector<HTMLElement>('.douyin-setting-panel')
      panel?.removeEventListener('pointerenter', this.handlePointerEnter)
      panel?.removeEventListener('pointerleave', this.handlePointerLeave)
    }
    document.removeEventListener(
      'pointerdown',
      this.handleDocumentPointerDown,
      true
    )
    window.removeEventListener('resize', this.handleWindowResize)
    this.off(Events.CSS_FULLSCREEN_CHANGE, this.handleFullscreenChange)
    this.clearCloseTimer()
    if (this.updateRaf !== null) {
      cancelAnimationFrame(this.updateRaf)
      this.updateRaf = null
    }
    this.resizeObserver?.disconnect()
    this.resizeObserver = null
    this.mutationObserver?.disconnect()
    this.mutationObserver = null
    this.storeUnsubscribe?.()
    this.storeUnsubscribe = null
    this.restoreCollapsedItems()
    this.playerRoot?.classList.remove('douyin-setting-compact')
    this.playerRoot = null
  }

  render() {
    return `<xg-icon class="xgplayer-setting-list" data-state="normal" style="display: none;">
      <div class="QtOUBShQ">
        <div class="re3Eti61" tabindex="0" aria-describedby="4f43rix" data-popupid="4f43rix">
          <span role="img" class="semi-icon semi-icon-default setting-icon">
            <svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" focusable="false" class="noTransform">
              <path d="M22.5255 15.9728C22.5255 15.5648 22.4825 15.2689 22.4825 15.2689C22.4435 14.9998 22.6042 14.6685 22.8397 14.5327L23.7303 14.0189C23.9658 13.8831 24.0472 13.5793 23.9111 13.3439L22.2218 10.4213C22.0858 10.1859 21.7817 10.1045 21.5462 10.2403L20.6567 10.7531C20.4212 10.8889 20.0528 10.8635 19.8382 10.6967C19.8382 10.6967 19.6007 10.5121 19.2553 10.3129C18.9078 10.1126 18.6174 9.99438 18.6174 9.99438C18.3656 9.89185 18.1595 9.58551 18.1595 9.31361V8.28574C18.1595 8.01384 17.9371 7.79138 17.6652 7.79138L14.2879 7.79138C14.016 7.79138 13.7935 8.01384 13.7935 8.28574V9.31363C13.7935 9.58551 13.5875 9.89185 13.3357 9.99439C13.3357 9.99439 13.0453 10.1126 12.6988 10.3119C12.3524 10.5121 12.1149 10.6967 12.1149 10.6967C11.9003 10.8635 11.5319 10.8888 11.2965 10.7529L10.4068 10.2394C10.1713 10.1035 9.86738 10.1849 9.73139 10.4204L8.04292 13.3438C7.90695 13.5793 7.98836 13.8831 8.22382 14.019L9.11351 14.5326C9.34898 14.6685 9.50966 14.9998 9.47058 15.2689C9.47058 15.2689 9.42759 15.5648 9.42759 15.9728C9.42759 16.3818 9.47058 16.6778 9.47058 16.6778C9.50966 16.9468 9.34892 17.2781 9.11341 17.4139L8.22394 17.9268C7.98841 18.0626 7.907 18.3663 8.04303 18.6017L9.73242 21.5253C9.86846 21.7607 10.1724 21.8421 10.4079 21.7062L11.2976 21.1927C11.5331 21.0568 11.9011 21.0824 12.1155 21.2497C12.1155 21.2497 12.3333 21.4196 12.668 21.6156C13.0229 21.8234 13.3358 21.951 13.3358 21.951C13.5876 22.0536 13.7936 22.3601 13.7936 22.632V23.6599C13.7936 23.9318 14.0161 24.1542 14.2879 24.1542H17.6652C17.9371 24.1542 18.1596 23.9318 18.1596 23.6599V22.632C18.1596 22.3601 18.3656 22.0538 18.6175 21.9513C18.6175 21.9513 18.9057 21.834 19.25 21.6359C19.5975 21.4356 19.8373 21.2491 19.8373 21.2491C20.0519 21.0822 20.4202 21.0567 20.6557 21.1926L21.5463 21.7063C21.7818 21.8422 22.0858 21.7607 22.2217 21.5252L23.9102 18.6018C24.0462 18.3663 23.9647 18.0626 23.7292 17.9268L22.8397 17.4139C22.6042 17.2781 22.4434 16.9468 22.4825 16.6778C22.4825 16.6778 22.5255 16.3819 22.5255 15.9728ZM15.9765 18.6999C14.4693 18.6999 13.2478 17.4791 13.2478 15.9728C13.2478 14.4665 14.4693 13.2457 15.9765 13.2457C17.4838 13.2457 18.7053 14.4665 18.7053 15.9728C18.7053 17.4791 17.4838 18.6999 15.9765 18.6999Z" fill="currentColor" fill-opacity="1"></path>
            </svg>
          </span>
        </div>
      </div>
      <div class="douyin-setting-panel"></div>
    </xg-icon>`
  }
}

export default VideoSetting
