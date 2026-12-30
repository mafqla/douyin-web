import { onBeforeUnmount, onMounted } from 'vue'

export interface WindowInfiniteScrollOptions {
  distance?: number
  interval?: number
  disabled?: () => boolean
}

/**
 * 监听 window 滚动到底部触发加载更多。
 * 不使用 VueUse 的 useInfiniteScroll(window)，其在 VueUse 15 中会把 window 传给
 * IntersectionObserver 导致后续滚动无法继续触发加载。
 */
export function useWindowInfiniteScroll(
  onLoadMore: () => unknown,
  options: WindowInfiniteScrollOptions = {}
) {
  const { distance = 600, interval = 100, disabled } = options
  let raf = 0
  let loading = false
  let resetTimer: ReturnType<typeof setTimeout> | null = null
  let stopped = false

  const isNearBottom = () => {
    const doc = document.documentElement
    const body = document.body
    const scrollHeight = Math.max(
      doc.scrollHeight,
      body?.scrollHeight || 0
    )
    const scrollBottom =
      (window.scrollY || doc.scrollTop || body?.scrollTop || 0) +
      window.innerHeight
    return scrollHeight - scrollBottom <= distance
  }

  const checkAndLoad = () => {
    if (stopped || loading) return
    if (disabled?.()) return
    if (!isNearBottom()) return
    loading = true
    Promise.resolve()
      .then(onLoadMore)
      .catch(() => {})
      .finally(() => {
        if (stopped) return
        if (resetTimer) clearTimeout(resetTimer)
        resetTimer = setTimeout(() => {
          loading = false
          resetTimer = null
        }, interval)
      })
  }

  const handleScroll = () => {
    if (raf) return
    raf = requestAnimationFrame(() => {
      raf = 0
      checkAndLoad()
    })
  }

  onMounted(() => {
    window.addEventListener('scroll', handleScroll, { passive: true })
  })

  onBeforeUnmount(() => {
    stopped = true
    window.removeEventListener('scroll', handleScroll)
    if (raf) {
      cancelAnimationFrame(raf)
      raf = 0
    }
    if (resetTimer) {
      clearTimeout(resetTimer)
      resetTimer = null
    }
  })
}
