import { reactive } from 'vue'

export interface LiveDanmakuSettings {
  enabled: boolean
  opacity: number
  area: number
  fontSize: number
  speed: number
  showGiftNotice: boolean
  showFudaiNotice: boolean
}

export const LIVE_DANMAKU_DEFAULT: LiveDanmakuSettings = {
  enabled: true,
  opacity: 80,
  area: 3,
  fontSize: 1,
  speed: 1,
  showGiftNotice: true,
  showFudaiNotice: true
}

export const LIVE_DANMAKU_AREA_OPTIONS = ['一行', '两行', '25%', '50%', '80%']
export const LIVE_DANMAKU_FONT_OPTIONS = [
  { label: '超小', size: 16 },
  { label: '小号', size: 20 },
  { label: '适中', size: 24 },
  { label: '大号', size: 28 },
  { label: '超大', size: 32 }
]
export const LIVE_DANMAKU_SPEED_OPTIONS = [
  { label: '较慢', factor: 0.75 },
  { label: '适中', factor: 1 },
  { label: '较快', factor: 1.3 }
]

export const liveDanmakuStore = reactive<LiveDanmakuSettings>({
  ...LIVE_DANMAKU_DEFAULT
})

export function resetLiveDanmakuSettings() {
  Object.assign(liveDanmakuStore, LIVE_DANMAKU_DEFAULT)
}
