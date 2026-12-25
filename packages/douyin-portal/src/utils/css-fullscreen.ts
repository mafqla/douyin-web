import { ref, watch } from 'vue'

/**
 * 网页内全屏状态（全局唯一）
 *
 * 网页内全屏是"页面级"状态而不是某个播放器的状态：
 * 上下切换视频时，新激活的播放器要继承网页内全屏，旧播放器退出。
 * 之前状态只存在单个 xgplayer 实例里，切换视频后新播放器无法识别，
 * 页面布局（#slidelist / .carousel）也会失配。
 */
export const isCssFullscreen = ref(false)

/**
 * 应用 / 还原网页内全屏的页面布局
 * 需要保持幂等：切换视频时新旧播放器都可能触发，重复调用结果一致
 */
export const applyCssFullscreenLayout = (fullscreen: boolean) => {
  const carousel = document.getElementsByClassName(
    'carousel'
  )[0] as HTMLElement | undefined
  const main = document.getElementById('slidelist')

  if (fullscreen) {
    if (carousel) {
      carousel.style.height = '100%'
      carousel.style.top = '0'
      carousel.style.padding = '0'
    }
    main?.classList.add('isCssFullscreen')
    // xgplayer 网页内全屏会给父容器加的全屏 class，旧播放器退出时可能被清掉，这里兜底补回
    main?.classList.add('xgplayer-fullscreen-parent')
  } else {
    if (carousel) {
      carousel.style.height = 'calc(100% - 24px)'
      carousel.style.top = 'calc(0% + 12px)'
      carousel.style.padding = '0 60px 0 30px '
    }
    main?.classList.remove('isCssFullscreen')
    main?.classList.remove('xgplayer-fullscreen-parent')
  }
}

watch(isCssFullscreen, (fullscreen) => {
  applyCssFullscreenLayout(fullscreen)
})

/**
 * 原生全屏（H）的页面布局
 */
export const applyFullscreenLayout = (fullscreen: boolean) => {
  const carousel = document.getElementsByClassName(
    'carousel'
  )[0] as HTMLElement | undefined
  if (!carousel) return
  if (fullscreen) {
    carousel.style.height = '100%'
    carousel.style.top = '0'
    carousel.style.padding = '0'
  } else {
    carousel.style.height = 'calc(100% - 24px)'
    carousel.style.top = 'calc(0% + 12px)'
    carousel.style.padding = '0 60px 0 30px '
  }
}