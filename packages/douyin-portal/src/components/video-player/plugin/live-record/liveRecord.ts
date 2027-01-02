import { Plugin, type IPluginOptions } from 'xgplayer'
import { watch, type WatchStopHandle } from 'vue'
import './index.scss'
import { Toast } from '@/components/ui/toast'
import {
  formatRecordingDuration,
  liveRecordState,
  registerLiveVideoElement,
  startLiveRecording,
  stopLiveRecording
} from '@/utils/liveRecording'

const { POSITIONS } = Plugin

/**
 * 直播间录播插件
 * 点击开始/停止录制当前直播画面，录制完成后保存为本地视频文件
 */
class LiveRecord extends Plugin {
  private stopWatch: WatchStopHandle | null = null
  private registerTimer: number | null = null
  private boundVideoEl: HTMLVideoElement | null = null

  static get pluginName() {
    return 'liveRecord'
  }

  static get defaultConfig() {
    return {
      position: POSITIONS.CONTROLS_RIGHT,
      index: 7.5,
      className: 'xgplayer-live-record'
    }
  }

  constructor(args: IPluginOptions) {
    super(args)
  }

  afterCreate() {
    this.bind('click', this.handleToggle)
    this.stopWatch = watch(
      [
        () => liveRecordState.isRecording,
        () => liveRecordState.elapsedMs,
        () => liveRecordState.isStarting
      ],
      () => this.updateUI(),
      { immediate: true }
    )
    // xgplayer 创建后 media 元素可能稍晚就绪
    this.registerTimer = window.setTimeout(() => {
      this.syncVideoElement()
      this.updateUI()
    }, 0)
  }

  private syncVideoElement() {
    const root = this.root as HTMLElement | undefined
    const video =
      ((this.player as any)?.media as HTMLVideoElement | undefined) ||
      (root?.querySelector('video') as HTMLVideoElement | null) ||
      (root?.closest('.stage-player-wrap')?.querySelector('video') as HTMLVideoElement | null)
    if (!video) return
    this.boundVideoEl = video
    registerLiveVideoElement(video)
  }

  private updateUI() {
    const root = this.root as HTMLElement | undefined
    if (!root) return
    const isRecording = liveRecordState.isRecording
    const isStarting = liveRecordState.isStarting
    root.classList.toggle('is-recording', isRecording)
    root.classList.toggle('is-starting', isStarting)
    const label = root.querySelector('.live-record-label') as HTMLElement | null
    if (label) {
      label.textContent = isRecording
        ? formatRecordingDuration(liveRecordState.elapsedMs)
        : '录播'
    }
    const tip = root.querySelector('.live-record-tip') as HTMLElement | null
    if (tip) {
      tip.textContent = isRecording ? '停止录播并保存' : '开始录播'
    }
  }

  handleToggle = async (e: Event) => {
    e.preventDefault()
    e.stopPropagation()
    if (liveRecordState.isStarting) return
    if (liveRecordState.isRecording) {
      await stopLiveRecording()
      return
    }
    try {
      await startLiveRecording()
    } catch (error: any) {
      console.warn('[LiveRecord] 开始录播失败:', error)
      Toast.error(error?.message || '开始录播失败，请稍后重试')
    }
  }

  destroy() {
    this.unbind('click', this.handleToggle)
    this.stopWatch?.()
    this.stopWatch = null
    if (this.registerTimer) {
      window.clearTimeout(this.registerTimer)
      this.registerTimer = null
    }
    if (liveRecordState.isRecording) {
      void stopLiveRecording()
    }
    if (liveRecordState.videoEl === this.boundVideoEl) {
      registerLiveVideoElement(null)
    }
    this.boundVideoEl = null
  }

  render() {
    return `<xg-icon class="xgplayer-live-record" data-state="normal">
      <div class="live-record-btn" role="button" aria-label="录播">
        <span class="live-record-dot"></span>
        <span class="live-record-label">录播</span>
      </div>
      <div class="xgTips"><span class="live-record-tip">开始录播</span></div>
    </xg-icon>`
  }
}

export default LiveRecord
