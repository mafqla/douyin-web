import { Plugin, Events, type IPluginOptions } from 'xgplayer'
import type { IVideoChapter } from '@/utils/video-chapter'
import './index.scss'

const { POSITIONS } = Plugin

// 与抖音网页版一致：播放器宽度小于该值时章节按钮收起为图标
const NORMAL_CHAPTER_MIN_WIDTH = 1036

function escapeHtml(value: string) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

// 正常态按钮与抖音网页版一致：章节标题带「第N章：」前缀
function formatChapterButtonTitle(index: number, chapter?: IVideoChapter) {
  const raw = String(chapter?.title || '').trim()
  if (/^第[0-9一二三四五六七八九十百千]+章/.test(raw)) return raw
  return `第${index + 1}章${raw ? `：${raw}` : ''}`
}

interface IChapterVideoConfig {
  position?: string
  index?: number
  className?: string
  chapters?: IVideoChapter[]
  durationMs?: number
}

class ChapterVideo extends Plugin {
  private chapters: IVideoChapter[] = []
  private durationMs = 0
  private markerLayer: HTMLElement | null = null
  private markerHost: HTMLElement | null = null
  private mountTimer: number | null = null
  private mountAttempts = 0
  private resizeObserver: ResizeObserver | null = null

  static get pluginName() {
    return 'chapterVideo'
  }

  static get defaultConfig() {
    return {
      position: POSITIONS.CONTROLS_LEFT,
      index: 3,
      className: 'xgplayer-chapter-container',
      chapters: [] as IVideoChapter[],
      durationMs: 0
    }
  }

  constructor(args: IPluginOptions) {
    super(args)
    const config = (this.config || {}) as IChapterVideoConfig
    this.chapters = Array.isArray(config.chapters)
      ? [...config.chapters].sort((a, b) => a.startMs - b.startMs)
      : []
    this.durationMs = Math.max(0, Number(config.durationMs) || 0)
  }

  afterCreate() {
    const root = this.getRoot()
    if (root) {
      root.addEventListener('click', this.handleClick)
      root.addEventListener('keydown', this.handleKeydown)
      root.addEventListener('mousedown', this.stopPropagation)
      root.addEventListener('pointerdown', this.handlePointerDown)
      root.addEventListener('pointerup', this.clearPressing)
      root.addEventListener('pointercancel', this.clearPressing)
      root.addEventListener('pointerleave', this.clearPressing)
      root.addEventListener('dblclick', this.stopPropagation)
    }
    this.mountMarkers()
    // 进度条插件可能晚于本插件完成 DOM 渲染，下一帧再兜底挂载一次
    this.scheduleMarkerMount()
    this.updateResponsiveMode()
    this.syncCurrentChapter()

    const playerRoot = this.player?.root as HTMLElement | undefined
    if (playerRoot && typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.updateResponsiveMode()
      })
      this.resizeObserver.observe(playerRoot)
    } else {
      window.addEventListener('resize', this.handleWindowResize)
    }

    this.on(Events.TIME_UPDATE, this.handleTimeUpdate)
    this.on(Events.SEEKED, this.handleTimeUpdate)
    this.on(Events.LOADED_METADATA, this.handleDurationChange)
    this.on(Events.DURATION_CHANGE, this.handleDurationChange)
    this.on(Events.VIDEO_RESIZE, this.handleVideoResize)
  }

  private getRoot() {
    return this.root as HTMLElement | undefined
  }

  private stopPropagation = (event: Event) => {
    event.stopPropagation()
  }

  private handlePointerDown = (event: Event) => {
    event.stopPropagation()
    this.getRoot()?.classList.add('is-pressing')
  }

  private clearPressing = () => {
    this.getRoot()?.classList.remove('is-pressing')
  }

  private handleWindowResize = () => {
    this.updateResponsiveMode()
  }

  private handleVideoResize = () => {
    this.updateResponsiveMode()
    this.updateMarkers()
  }

  private updateResponsiveMode = () => {
    const root = this.getRoot()
    const playerRoot = this.player?.root as HTMLElement | undefined
    if (!root || !playerRoot) return
    const compact = playerRoot.clientWidth > 0 && playerRoot.clientWidth < NORMAL_CHAPTER_MIN_WIDTH
    root.classList.toggle('PCkXuiLd', compact)
  }

  private getCurrentChapterIndex() {
    if (!this.chapters.length) return -1
    const currentSeconds = Number(this.player?.currentTime)
    const currentMs = Number.isFinite(currentSeconds) ? currentSeconds * 1000 : 0
    let index = 0
    for (let i = 0; i < this.chapters.length; i += 1) {
      if (this.chapters[i].startMs <= currentMs + 100) {
        index = i
      } else {
        break
      }
    }
    return index
  }

  private setCurrentChapterTitle(title: string) {
    const titleEl = this.getRoot()?.querySelector<HTMLElement>('.VecaCoIn')
    if (titleEl && titleEl.textContent !== title) {
      titleEl.textContent = title
    }
  }

  private syncCurrentChapter() {
    const index = this.getCurrentChapterIndex()
    if (index < 0) return
    this.setCurrentChapterTitle(formatChapterButtonTitle(index, this.chapters[index]))
  }

  private goToNextChapter() {
    const index = this.getCurrentChapterIndex()
    const nextIndex = index + 1
    const next = this.chapters[nextIndex]
    if (!next) return
    this.seekToMs(next.startMs)
    this.setCurrentChapterTitle(formatChapterButtonTitle(nextIndex, next))
  }

  private getDurationMs() {
    const playerDuration = Number(this.player?.duration) * 1000
    if (Number.isFinite(playerDuration) && playerDuration > 0) {
      return playerDuration
    }
    return this.durationMs
  }

  private seekToMs(ms: number) {
    const player = this.player as any
    if (!player) return
    let targetSeconds = Math.max(0, Number(ms) / 1000)
    const duration = Number(player.duration)
    if (Number.isFinite(duration) && duration > 0) {
      targetSeconds = Math.min(targetSeconds, duration)
    }
    try {
      player.currentTime = targetSeconds
    } catch {
      if (player.media) player.media.currentTime = targetSeconds
    }
  }

  private handleClick = (event: Event) => {
    event.stopPropagation()
    const target = event.target as Element | null
    if (target?.closest('.lrlkeRyG')) {
      this.goToNextChapter()
      return
    }
    this.emit('openChapter')
  }

  private handleKeydown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    event.stopPropagation()
    this.emit('openChapter')
  }

  private handleTimeUpdate = () => {
    if (!this.markerLayer) {
      this.mountMarkers()
    }
    this.syncCurrentChapter()
  }

  private handleDurationChange = () => {
    this.mountMarkers()
    this.updateMarkers()
    this.syncCurrentChapter()
  }

  private scheduleMarkerMount() {
    if (this.mountTimer !== null || this.mountAttempts >= 20) return
    this.mountTimer = window.setTimeout(() => {
      this.mountTimer = null
      this.mountAttempts += 1
      this.mountMarkers()
      this.updateMarkers()
      if (!this.markerLayer) {
        this.scheduleMarkerMount()
      }
    }, 50)
  }

  private mountMarkers() {
    const playerRoot = this.player?.root as HTMLElement | undefined
    if (!playerRoot || !this.chapters.length) return
    const progressOuter = playerRoot.querySelector(
      '.xgplayer-progress-outer'
    ) as HTMLElement | null
    if (!progressOuter) return
    if (this.markerLayer && this.markerHost === progressOuter) {
      return
    }
    this.removeMarkers()
    if (this.mountTimer !== null) {
      window.clearTimeout(this.mountTimer)
      this.mountTimer = null
    }

    const layer = document.createElement('div')
    layer.className = 'xgplayer-chapter-markers'
    this.chapters.forEach((chapter, index) => {
      const marker = document.createElement('span')
      marker.className = 'xgplayer-chapter-marker'
      marker.dataset.chapterIndex = String(index)
      marker.setAttribute('role', 'button')
      marker.setAttribute('aria-label', `跳转到 ${chapter.timeText} ${chapter.title}`)
      marker.addEventListener('click', (event) => {
        event.preventDefault()
        event.stopPropagation()
        this.seekToMs(chapter.startMs)
      })
      marker.addEventListener('mousedown', this.stopPropagation)
      marker.addEventListener('pointerdown', this.stopPropagation)
      layer.appendChild(marker)
    })
    progressOuter.appendChild(layer)
    this.markerLayer = layer
    this.markerHost = progressOuter
    this.updateMarkers()
  }

  private updateMarkers = () => {
    if (!this.markerLayer) return
    const durationMs = this.getDurationMs()
    const markers = this.markerLayer.querySelectorAll<HTMLElement>(
      '.xgplayer-chapter-marker'
    )
    markers.forEach((marker, index) => {
      const chapter = this.chapters[index]
      if (!chapter || durationMs <= 0) {
        marker.style.display = 'none'
        return
      }
      const ratio = Math.min(1, Math.max(0, chapter.startMs / durationMs))
      marker.style.display = 'block'
      // 首尾章节节点夹在进度条内侧，避免 0% / 100% 处被播放器圆角裁掉一半
      marker.style.left = `clamp(2px, ${(ratio * 100).toFixed(4)}%, calc(100% - 2px))`
    })
  }

  private removeMarkers() {
    if (this.markerLayer?.parentNode) {
      this.markerLayer.parentNode.removeChild(this.markerLayer)
    }
    this.markerLayer = null
    this.markerHost = null
  }

  destroy() {
    const root = this.getRoot()
    if (root) {
      root.removeEventListener('click', this.handleClick)
      root.removeEventListener('keydown', this.handleKeydown)
      root.removeEventListener('mousedown', this.stopPropagation)
      root.removeEventListener('pointerdown', this.handlePointerDown)
      root.removeEventListener('pointerup', this.clearPressing)
      root.removeEventListener('pointercancel', this.clearPressing)
      root.removeEventListener('pointerleave', this.clearPressing)
      root.removeEventListener('dblclick', this.stopPropagation)
      root.classList.remove('is-pressing')
    }
    if (this.mountTimer !== null) {
      window.clearTimeout(this.mountTimer)
      this.mountTimer = null
    }
    this.resizeObserver?.disconnect()
    this.resizeObserver = null
    window.removeEventListener('resize', this.handleWindowResize)
    this.off(Events.TIME_UPDATE, this.handleTimeUpdate)
    this.off(Events.SEEKED, this.handleTimeUpdate)
    this.off(Events.LOADED_METADATA, this.handleDurationChange)
    this.off(Events.DURATION_CHANGE, this.handleDurationChange)
    this.off(Events.VIDEO_RESIZE, this.handleVideoResize)
    this.removeMarkers()
  }

  render() {
    // xgplayer 在 Plugin 构造函数内就会调用 render，此时子类字段尚未初始化，需从 config 读取
    const configChapters = (this.config as IChapterVideoConfig | undefined)?.chapters
    const chapters = Array.isArray(configChapters)
      ? [...configChapters].sort((a, b) => a.startMs - b.startMs)
      : []
    if (!chapters.length) return ''
    const initialTitle = escapeHtml(formatChapterButtonTitle(0, chapters[0]))
    return `<div data-state="normal" class="FtjNSB2k chapterContainer xgplayer-chapter-container" data-e2e="chapter-container" role="button" tabindex="0" aria-label="章节要点">
      <div class="azZUOy8j">
        <div class="JeZMSjgD">
          <div class="VecaCoIn">${initialTitle}</div>
        </div>
        <div class="XRaUYEg4"></div>
        <div class="lrlkeRyG" data-chapter-next>
          <span class="_aYI7rG4">下一章</span>
          <svg width="12" height="12" fill="none" xmlns="http://www.w3.org/2000/svg" class="pN8VoEBC" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M4 1l5 5-5 5" stroke="#fff" stroke-opacity=".9" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"></path>
          </svg>
        </div>
      </div>
      <div class="Czqf_984">
        <svg width="32" height="32" fill="none" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" aria-hidden="true">
          <path fill-rule="evenodd" clip-rule="evenodd" d="M8.54 8a1.04 1.04 0 1 0 0 2.08h13.92a1.04 1.04 0 1 0 0-2.08H8.54zm3.425 13.89a.448.448 0 0 0 0-.772l-3.47-2.043a.448.448 0 0 0-.675.386v4.086c0 .346.377.561.676.386l3.468-2.043zM7.5 15.242c0-.575.466-1.04 1.04-1.04h13.92a1.04 1.04 0 1 1 0 2.08H8.54a1.04 1.04 0 0 1-1.04-1.04zm7.44 5.16a1.04 1.04 0 0 0 0 2.08h7.52a1.04 1.04 0 1 0 0-2.08h-7.52z" fill="#fff"></path>
        </svg>
        <div class="z343BtCQ xgTips"><span>章节要点</span></div>
      </div>
    </div>`
  }
}

export default ChapterVideo
