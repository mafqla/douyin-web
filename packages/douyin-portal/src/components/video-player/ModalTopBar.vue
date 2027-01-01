<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import SearchInput from '@/components/base/search-input/SearchInput.vue'

const props = withDefaults(
  defineProps<{
    // 返回/关闭图标：全屏弹框 close-big，侧栏弹框 back-big
    icon?: string
  }>(),
  { icon: 'back-big' }
)

const emit = defineEmits<{
  (e: 'close'): void
}>()

const rootRef = ref<HTMLElement | null>(null)
const visible = ref(false)
let hideTimer: ReturnType<typeof setTimeout> | null = null

// 鼠标/触屏静止多久后隐藏顶部控件
const IDLE_HIDE_DELAY = 2200
const TOUCH_HIDE_DELAY = 3500

const clearHideTimer = () => {
  if (hideTimer) {
    clearTimeout(hideTimer)
    hideTimer = null
  }
}

const showControls = () => {
  visible.value = true
}

const isInsideControls = (target: EventTarget | null) => {
  if (!rootRef.value || !(target instanceof Node)) return false
  return rootRef.value.contains(target)
}

const isVideoArea = (target: EventTarget | null) => {
  const el = target instanceof Element ? target : null
  if (!el) return false
  if (
    el.closest(
      '.video-sidebar, .video-context-menu, .context-action-dialog, .modal-top-controls'
    )
  ) {
    return false
  }
  return !!el.closest(
    '.swiper-player, .slide-video, .base-player, .image-gallery-player, .xgplayer, .player-container, .note-player-wrapper'
  )
}

const shouldKeepVisible = () => {
  if (!rootRef.value) return false
  if (rootRef.value.contains(document.activeElement)) return true
  return rootRef.value.matches(':hover')
}

const scheduleHide = (delay = IDLE_HIDE_DELAY) => {
  clearHideTimer()
  hideTimer = setTimeout(() => {
    hideTimer = null
    if (shouldKeepVisible()) return
    visible.value = false
  }, delay)
}

// 鼠标在视频区域内移动就显示，静止一段时间后才隐藏
const handleMouseMove = (event: MouseEvent) => {
  if (isInsideControls(event.target) || isVideoArea(event.target)) {
    showControls()
  }
  scheduleHide(IDLE_HIDE_DELAY)
}

// 触屏设备：触碰视频区域或顶部控件区域显示，一段时间后自动隐藏
const handleTouchStart = (event: TouchEvent) => {
  if (isInsideControls(event.target) || isVideoArea(event.target)) {
    showControls()
    scheduleHide(TOUCH_HIDE_DELAY)
  } else {
    scheduleHide(1200)
  }
}

const handleControlsEnter = () => {
  showControls()
  clearHideTimer()
}

const handleControlsLeave = () => {
  if (shouldKeepVisible()) return
  scheduleHide(800)
}

const handleFocusIn = () => {
  clearHideTimer()
  showControls()
}

const handleFocusOut = () => {
  clearHideTimer()
  scheduleHide(900)
}

onMounted(() => {
  window.addEventListener('mousemove', handleMouseMove, { passive: true })
  window.addEventListener('touchstart', handleTouchStart, { passive: true })
})

onBeforeUnmount(() => {
  window.removeEventListener('mousemove', handleMouseMove)
  window.removeEventListener('touchstart', handleTouchStart)
  clearHideTimer()
})
</script>

<template>
  <div
    ref="rootRef"
    class="modal-top-controls"
    :class="{ 'is-visible': visible }"
    @mouseenter="handleControlsEnter"
    @mouseleave="handleControlsLeave"
    @focusin="handleFocusIn"
    @focusout="handleFocusOut"
  >
    <!-- 返回/关闭按钮 -->
    <button
      type="button"
      class="modal-back-btn"
      aria-label="返回"
      @click.stop="emit('close')"
    >
      <svg-icon class="back-icon" :icon="props.icon" />
    </button>

    <!-- 复用全局搜索框：显示当前视频推荐搜索词、点击展示搜索推荐下拉框，并在新标签页打开搜索页 -->
    <SearchInput class="modal-search-box" pause-on-search />
  </div>
</template>

<style lang="scss" scoped>
.modal-top-controls {
  position: fixed;
  top: 35px;
  left: 35px;
  z-index: 130;
  display: flex;
  align-items: flex-start;
  gap: 35px;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transform: translateY(-4px);
  transition:
    opacity 0.18s ease,
    transform 0.18s ease,
    visibility 0.18s ease;

  &.is-visible {
    opacity: 1;
    visibility: visible;
    pointer-events: auto;
    transform: translateY(0);
  }

  // 返回/关闭圆形按钮：64x64，背景 rgba(0,0,0,.18)，悬停 .35
  .modal-back-btn {
    flex-shrink: 0;
    width: 64px;
    height: 64px;
    padding: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 0.5px solid hsla(0, 0%, 100%, 0.15);
    border-radius: 32px;
    background-color: rgba(0, 0, 0, 0.18);
    cursor: pointer;
    transition: background-color 0.15s ease;

    &:hover {
      background-color: rgba(0, 0, 0, 0.35);

      .back-icon {
        color: #fff;
      }
    }

    .back-icon {
      width: 22px;
      height: 22px;
      color: hsla(0, 0%, 100%, 0.85);
      transition: color 0.15s ease;
    }
  }

  // 复用 SearchInput，仅覆盖为弹框深色半透明样式（280x40，圆角12）
  .modal-search-box {
    --input-bg-color: rgba(0, 0, 0, 0.07);
    --input-border-color: rgba(255, 255, 255, 0.28);
    --input-border-color-2: rgba(255, 255, 255, 0.2);
    --input-text-color: rgba(255, 255, 255, 0.9);
    --btn-title-color: rgba(255, 255, 255, 0.9);
    --color-bg-b1: rgb(37, 38, 50);
    --color-bg-b3: rgba(255, 255, 255, 0.1);
    --color-text-t1: rgba(255, 255, 255, 0.9);
    --color-text-t2: rgba(255, 255, 255, 0.7);
    --color-secondary-default: rgba(255, 255, 255, 0.08);

    flex: 0 0 280px;
    width: 280px !important;
    max-width: 280px !important;
    height: 40px;
    margin-top: 12px;
    padding: 0;
    box-sizing: border-box;
    border: 2px solid rgba(255, 255, 255, 0.28) !important;
    border-radius: 12px !important;
    background: rgba(0, 0, 0, 0.07) !important;
    backdrop-filter: blur(20px);
    box-shadow: none;
    transition:
      border-color 0.15s ease,
      background-color 0.15s ease;

    &:hover {
      border: 2px solid rgba(255, 255, 255, 0.55) !important;
      background: rgba(0, 0, 0, 0.2) !important;
    }

    &:focus-within {
      border-color: rgba(255, 255, 255, 0.55) !important;
      background: rgba(0, 0, 0, 0.2) !important;
    }

    :deep(.header-search-form) {
      height: 100%;
      min-width: 0;
    }

    :deep(.header-search-input) {
      height: 36px !important;
      padding: 0 12px !important;
      border: none;
      outline: none;
      background: transparent;
      font-size: 14px !important;
      font-weight: 400 !important;
      line-height: 20px;
      color: rgba(255, 255, 255, 0.92) !important;
      caret-color: #fff;

      &::placeholder {
        color: rgba(255, 255, 255, 0.55) !important;
        font-size: 14px;
      }
    }

    :deep(.input-placeholder) {
      left: 12px;
      max-width: calc(100% - 20px);
    }

    :deep(.input-placeholder-text) {
      color: rgba(255, 255, 255, 0.55) !important;
      font-size: 14px !important;
      font-weight: 400 !important;
      line-height: 20px !important;
    }

    :deep(.clear-search) {
      right: 78px;

      svg rect {
        fill: rgba(255, 255, 255, 0.75) !important;
      }
    }

    :deep(.center-border) {
      height: 16px;
      border-left-color: rgba(255, 255, 255, 0.2) !important;
      right: -4px;
      z-index: 51;
    }

    :deep(button) {
      flex-shrink: 0;
      width: 69px !important;
      height: 36px !important;
      padding: 0;
      right: -2px;
      background: transparent !important;
      border-radius: 0 10px 10px 0 !important;
    }

    :deep(button .icon-search) {
      width: 14px !important;
      height: 14px !important;
      color: rgba(255, 255, 255, 0.9) !important;
    }

    :deep(button .btn-title) {
      margin-left: 3px;
      font-size: 14px !important;
      font-weight: 400 !important;
      line-height: 20px !important;
      color: rgba(255, 255, 255, 0.9) !important;
    }

    &:hover :deep(button) {
      width: 69px !important;
      background: transparent !important;
    }

    &:hover :deep(button .icon-search),
    &:hover :deep(button .btn-title) {
      color: #fff !important;
    }

    // 搜索推荐/搜索建议下拉框：与弹框深色底一致
    :deep(.search-recommend-content) {
      top: 40px;
      left: -2px;
      width: calc(100% + 4px);
    }

    :deep(.search-recommend-box) {
      background-color: rgb(37, 38, 50) !important;
      border: 1px solid rgba(255, 255, 255, 0.08) !important;
      border-radius: 12px !important;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.45) !important;
    }

    :deep(.search-result) {
      top: 40px;
      left: -2px;
      width: calc(100% + 4px);
    }

    :deep(.search-result-content) {
      background-color: rgb(37, 38, 50) !important;
      border: 1px solid rgba(255, 255, 255, 0.08) !important;
      border-radius: 12px !important;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.45) !important;
    }
  }
}
</style>
