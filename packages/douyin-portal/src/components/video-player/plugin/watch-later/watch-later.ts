import { Plugin, Util } from 'xgplayer'
import './index.scss'
import type { IPluginOptions } from 'xgplayer/es/plugin/plugin'

const { POSITIONS } = Plugin

class watchLater extends Plugin {
  hasShownMessage: boolean
  static get pluginName() {
    return 'watchLater'
  }

  static get defaultConfig() {
    return {
      position: POSITIONS.CONTROLS_RIGHT,
      index: 5.6,
      className: 'xgplayer-watch-later',
      text: '稍后再看'
    }
  }

  constructor(args: IPluginOptions | undefined) {
    super(args)
    this.hasShownMessage = false
  }

  afterCreate() {
    const eventName = Util.checkTouchSupport() ? 'touchend' : 'click'
    this.bind(eventName, this.onClick)
  }
  onClick = () => {
    if (!this.hasShownMessage) {
      this.hasShownMessage = true
      const text = '添加成功，可在-我的- 稍后再看中查看'
      this.emit('watch-later', text)
    } else {
      const textEd = '已添加过该视频'
      this.emit('watch-later', textEd)
    }
  }

  destroy() {
    // this.unbind('click', this.onClick)
    // 播放器销毁的时候一些逻辑
  }

  render() {
    return `<xg-icon class="xgplayer-watch-later" data-state="normal">
    <div class="xgplayer-watch-later-item xgplayer-icon" >
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      width="32"
      height="32"
      focusable="false"
    >
      <path
        d="M21.102 17.505A1 1 0 0 1 22 18.5v2h2a1 1 0 1 1 0 2h-2v2l-.005.102a1 1 0 0 1-.893.893L21 25.5a1 1 0 0 1-1-1v-2h-2a1 1 0 1 1 0-2h2v-2a1 1 0 0 1 1-1l.102.005zM13 20.5a1 1 0 1 1 0 2H8a1 1 0 1 1 0-2h5zM24 14a1 1 0 0 1 0 2H8a1 1 0 1 1 0-2h16zm0-6a1 1 0 0 1 0 2H8a1 1 0 0 1 0-2h16z"
        fill="currentColor"
      ></path>
    </svg>
    </div>
      <div class="xgTips">
        <span class="xgTips-text">${this.config.text}</span>
        <span class="shortcutKey">L</span>
      </div>
     </xg-icon>`
  }
}

export default watchLater
