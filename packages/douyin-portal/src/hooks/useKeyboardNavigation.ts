import { onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { videosCtrolStore } from '@/stores/videos-control'
import { playerSettingStore } from '@/stores/player-setting'
import { useSidebarStore } from '@/stores/sidebar'
import { useCurrentVideoStore } from '@/stores/current-video'
import { useVideoInteractionStore } from '@/stores/video-interaction'
import { useShortcutPanel } from './useShortcutPanel'
import { getActivePlayer } from '@/utils/active-player'
import { Toast } from '@/components/ui/toast'

// 快进/快退步长（秒）
const SEEK_STEP = 5
// 音量调整步长
const VOLUME_STEP = 0.1

export interface KeyboardNavigationOptions {
  /** 是否处于弹窗播放器内（ESC 交给弹窗自己处理关闭） */
  isModal?: () => boolean
}

/**
 * 统一按键名：不同输入法 / 键盘布局下 event.key 可能不是英文字符，用 event.code 兜底
 */
const normalizeKey = (event: KeyboardEvent): string => {
  const key = event.key.toLowerCase()
  if (
    key === 'arrowup' ||
    key === 'arrowdown' ||
    key === 'arrowleft' ||
    key === 'arrowright' ||
    key === 'escape' ||
    key === ' '
  ) {
    return key
  }
  if (key.length === 1 && /[a-z0-9+\-=/?]/.test(key)) {
    return key
  }
  const code = event.code
  if (code.startsWith('Key')) return code.slice(3).toLowerCase()
  if (code.startsWith('Digit')) return code.slice(5)
  if (code === 'Slash') return '/'
  if (code === 'Equal' || code === 'NumpadAdd') return '+'
  if (code === 'Minus' || code === 'NumpadSubtract') return '-'
  return key
}

/**
 * 抖音网页版快捷键（与 components/common/shortcut-keys.vue 中的列表对应）
 *
 * Z 赞/取消赞 | X 评论 | C 收藏/取消收藏 | V 复制分享口令 | J 清屏 | K 自动连播
 * R 不感兴趣（直播间为刷新直播）| F 进入作者主页 | G 关注/取消关注 | Shift+F 抖音搜索
 * Shift+Q 一键关闭当前页 | ↑↓ 上下翻页 | ←→ 快进快退 | 空格 暂停 | Y 网页内全屏 | H 全屏
 * L 稍后再看 | U 小窗模式 | Shift± 音量调整 | N 相关推荐 | ESC 退出全屏/关闭侧边栏
 *
 * ? 呼出快捷键列表 / ESC 关闭列表 由 shortcut-keys-dialog.vue 全局处理
 */
export const useKeyboardNavigation = (
  options: KeyboardNavigationOptions = {}
) => {
  const router = useRouter()
  const control = videosCtrolStore()
  const playerSetting = playerSettingStore()
  const sidebarStore = useSidebarStore()
  const currentVideoStore = useCurrentVideoStore()
  const interactionStore = useVideoInteractionStore()
  const { isShowShortcutPanel, closeShortcutPanel } = useShortcutPanel()

  const getCurrentVideo = () => currentVideoStore.currentVideo
  // 直播间（aweme_type === 101）的 R 是刷新直播流，由 live-refresh 插件处理
  const isLiveVideo = () => getCurrentVideo()?.aweme_type === 101

  /** Z 点赞 / 取消赞 */
  const toggleLike = () => {
    const video = getCurrentVideo()
    if (!video?.aweme_id) return
    interactionStore.toggleLike(
      video.aweme_id,
      video.user_digged ?? 0,
      video.statistics?.digg_count ?? 0
    )
  }

  /** X 评论（与视频操作栏评论按钮的切换逻辑一致） */
  const toggleComments = () => {
    if (!control.isShowSidebar) {
      control.isShowSidebar = true
      control.isShowComment = true
      sidebarStore.setActiveTab('comment')
    } else if (control.isShowComment) {
      control.isShowSidebar = false
      control.isShowComment = false
    } else {
      control.isShowComment = true
      sidebarStore.setActiveTab('comment')
    }
  }

  /** C 收藏 / 取消收藏 */
  const toggleCollect = () => {
    const video = getCurrentVideo()
    if (!video?.aweme_id) return
    interactionStore.toggleCollect(
      video.aweme_id,
      video.collect_stat ?? 0,
      video.statistics?.collect_count ?? 0
    )
  }

  /** V 复制分享口令 */
  const copyShareText = async () => {
    const shareUrl = getCurrentVideo()?.share_info?.share_url
    if (!shareUrl) {
      Toast.warning('暂无分享链接')
      return
    }
    try {
      await navigator.clipboard.writeText(shareUrl)
      Toast.success('已复制分享口令')
    } catch {
      Toast.error('复制失败')
    }
  }

  /** J 清屏 */
  const toggleImmersive = () => {
    playerSetting.isImmersive = !playerSetting.isImmersive
  }

  /** K 自动连播 */
  const toggleAutoContinuous = () => {
    playerSetting.isAutoContinuous = !playerSetting.isAutoContinuous
    Toast.info(
      playerSetting.isAutoContinuous ? '已开启自动连播' : '已关闭自动连播'
    )
  }

  /** R 不感兴趣：提示后跳到下一个视频 */
  const notInterested = () => {
    Toast.info('将减少此类内容推荐')
    control.handleNext()
  }

  /** F 进入作者主页 */
  const goAuthorHome = () => {
    const secUid = getCurrentVideo()?.author?.sec_uid
    if (!secUid) return
    router.push(`/user/${secUid}`)
  }

  /** G 关注 / 取消关注 */
  const toggleFollow = () => {
    const author = getCurrentVideo()?.author
    if (!author?.sec_uid) return
    const followed = interactionStore.toggleFollow(
      author.sec_uid,
      author.follow_status ?? 0
    )
    Toast.success(followed ? '已关注' : '已取消关注')
  }

  /** Shift+F 抖音搜索：聚焦顶部搜索框 */
  const focusSearch = () => {
    const input = document.querySelector(
      '.header-search-input'
    ) as HTMLInputElement | null
    if (!input) {
      Toast.info('当前页面没有搜索框')
      return
    }
    input.focus()
    input.select()
  }

  /** Shift+Q 一键关闭当前页 */
  const closeCurrentPage = () => {
    window.close()
    // 浏览器只允许脚本关闭由脚本打开的页面，未关闭时给出提示
    setTimeout(() => {
      if (!window.closed) {
        Toast.info('浏览器限制，请手动关闭当前页')
      }
    }, 200)
  }

  /** N 相关推荐：切换侧边栏的相关推荐 tab */
  const toggleRelated = () => {
    if (control.isShowSidebar && sidebarStore.activeTab === 'related') {
      control.isShowSidebar = false
      return
    }
    control.isShowSidebar = true
    control.isShowComment = false
    sidebarStore.setActiveTab('related')
  }

  /** Shift± 音量调整 */
  const adjustVolume = (delta: number) => {
    const player = getActivePlayer()
    if (!player) return
    player.adjustVolume(delta)
    Toast.info({
      id: 9001,
      content: `音量 ${Math.round(playerSetting.volume * 100)}%`
    })
  }

  /** ESC：关闭快捷键列表 / 退出全屏 / 关闭侧边栏 */
  const handleEscape = (): boolean => {
    if (isShowShortcutPanel.value) {
      closeShortcutPanel()
      return true
    }
    // 弹窗播放器内 ESC 交给弹窗自己处理关闭
    if (options.isModal?.() || document.querySelector('.sidebar-modal-player')) {
      return false
    }
    const player = getActivePlayer()
    if (player?.exitFullscreen()) return true
    if (control.isShowSidebar) {
      control.isShowSidebar = false
      control.isShowComment = false
      return true
    }
    return false
  }

  let lastSpaceAt = 0
  let pendingSpaceTimer: ReturnType<typeof setTimeout> | null = null

  const handleKeyDown = (event: KeyboardEvent) => {
    // 已被其他监听处理过的按键不再重复处理
    if (event.defaultPrevented) return

    // 叠加层（侧栏弹框）打开时，按键只交给叠加层处理，避免影响底层的视频和索引
    if (sidebarStore.overlayAwemeId) return

    const target = event.target as HTMLElement | null
    const isEditable = Boolean(
      target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
    )

    // 输入框内只保留 ESC（让输入框失焦）
    if (isEditable) {
      if (event.key === 'Escape' && target) {
        target.blur()
      }
      return
    }
    if (event.isComposing) return
    // Ctrl / Alt / Meta 组合键交给浏览器
    if (event.ctrlKey || event.altKey || event.metaKey) return
    // 焦点在按钮上时，空格交给按钮自己响应
    if (event.key === ' ' && target?.tagName === 'BUTTON') return

    const key = normalizeKey(event)
    const shift = event.shiftKey
    let handled = true

    switch (key) {
      case 'arrowup':
      case 'w':
        control.handlePrev()
        break
      case 'arrowdown':
      case 's':
        if (!control.stopScroll) {
          control.handleNext()
        }
        break
      case 'arrowright': {
        const player = getActivePlayer()
        if (player) player.seekBy(SEEK_STEP)
        break
      }
      case 'arrowleft': {
        const player = getActivePlayer()
        if (player) player.seekBy(-SEEK_STEP)
        break
      }
      case ' ': {
        const now = Date.now()
        if (now - lastSpaceAt <= 300) {
          lastSpaceAt = 0
          if (pendingSpaceTimer) {
            clearTimeout(pendingSpaceTimer)
            pendingSpaceTimer = null
          }
          toggleLike()
        } else {
          lastSpaceAt = now
          if (pendingSpaceTimer) clearTimeout(pendingSpaceTimer)
          pendingSpaceTimer = setTimeout(() => {
            pendingSpaceTimer = null
            lastSpaceAt = 0
            getActivePlayer()?.togglePlay()
          }, 280)
        }
        break
      }
      case 'z':
        if (shift) {
          handled = false
        } else {
          toggleLike()
        }
        break
      case 'x':
        toggleComments()
        break
      case 'c':
        toggleCollect()
        break
      case 'v':
        void copyShareText()
        break
      case 'j':
        toggleImmersive()
        break
      case 'k':
        toggleAutoContinuous()
        break
      case 'r':
        if (isLiveVideo()) {
          handled = false
        } else {
          notInterested()
        }
        break
      case 'f':
        if (shift) {
          focusSearch()
        } else {
          goAuthorHome()
        }
        break
      case 'g':
        toggleFollow()
        break
      case 'q':
        if (shift) {
          closeCurrentPage()
        } else {
          handled = false
        }
        break
      case 'y':
        getActivePlayer()?.toggleCssFullscreen()
        break
      case 'h':
        getActivePlayer()?.toggleFullscreen()
        break
      case 'l':
        getActivePlayer()?.triggerWatchLater()
        break
      case 'u':
        getActivePlayer()?.toggleMiniWin()
        break
      case 'n':
        toggleRelated()
        break
      case 'b':
        getActivePlayer()?.toggleDanmaku()
        break
      case '+':
      case '=':
        adjustVolume(VOLUME_STEP)
        break
      case '-':
        adjustVolume(-VOLUME_STEP)
        break
      case 'escape':
        handled = handleEscape()
        break
      default:
        handled = false
    }

    if (handled) {
      event.preventDefault()
      event.stopPropagation()
    }
  }

  onMounted(() => {
    // 使用捕获阶段监听，确保在播放器处理之前捕获到事件
    window.addEventListener('keydown', handleKeyDown, true)
  })

  onBeforeUnmount(() => {
    window.removeEventListener('keydown', handleKeyDown, true)
    if (pendingSpaceTimer) {
      clearTimeout(pendingSpaceTimer)
      pendingSpaceTimer = null
    }
  })
}