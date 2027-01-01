/**
 * 当前正在播放的播放器控制器
 *
 * base-player 在 isPlay 为 true 时注册自己，切换视频 / 销毁时注销；
 * 全局快捷键（空格暂停、Y 网页内全屏、H 全屏、←→ 快进快退、Shift± 音量、L 稍后再看、U 小窗模式）
 * 通过这里拿到"当前视频"的播放器实例进行操作。
 */
export interface ActivePlayerController {
  /** 切换播放/暂停 */
  togglePlay: () => void
  /** 暂停播放 */
  pause: () => void
  /** 相对当前进度快进/快退（秒） */
  seekBy: (seconds: number) => void
  /** 调整音量（增减量，0~1 之间） */
  adjustVolume: (delta: number) => void
  /** 切换网页内全屏 */
  toggleCssFullscreen: () => void
  /** 切换全屏 */
  toggleFullscreen: () => void
  /** 退出全屏（网页内全屏或全屏），返回是否真的退出了 */
  exitFullscreen: () => boolean
  /** 触发稍后再看 */
  triggerWatchLater: () => void
  /** 切换小窗模式 */
  toggleMiniWin: () => void
  /** 切换弹幕开关 */
  toggleDanmaku: () => void
}

interface ActiveEntry {
  token: object
  controller: ActivePlayerController
}

let activeEntry: ActiveEntry | null = null

/** 注册当前正在播放的播放器 */
export const registerActivePlayer = (
  token: object,
  controller: ActivePlayerController
) => {
  activeEntry = { token, controller }
}

/** 注销播放器（只有当前注册者才会被清除，避免误清掉新激活的播放器） */
export const unregisterActivePlayer = (token: object) => {
  if (activeEntry?.token === token) {
    activeEntry = null
  }
}

/** 获取当前正在播放的播放器控制器 */
export const getActivePlayer = (): ActivePlayerController | null =>
  activeEntry?.controller ?? null