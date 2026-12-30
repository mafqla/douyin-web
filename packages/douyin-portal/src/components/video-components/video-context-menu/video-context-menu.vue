<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import type { IAwemeInfo } from '@/api/tyeps/common/aweme'
import { useVideoInteractionStore } from '@/stores/video-interaction'
import { playerSettingStore } from '@/stores/player-setting'
import { videosCtrolStore } from '@/stores/videos-control'
import { Toast } from '@/components/ui/toast'
import { getAwemeLink } from '@/utils/aweme-link'
import { getActivePlayer } from '@/utils/active-player'

const props = defineProps<{
  awemeInfo: IAwemeInfo
  visible: boolean
  x: number
  y: number
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'comments'): void
}>()

const router = useRouter()
const interactionStore = useVideoInteractionStore()
const playerSetting = playerSettingStore()
const control = videosCtrolStore()

const shareUrl = computed(() => props.awemeInfo?.share_info?.share_url || '')
const shareText = computed(
  () =>
    props.awemeInfo?.share_info?.share_title ||
    props.awemeInfo?.share_info?.share_desc ||
    shareUrl.value
)
const detailLink = computed(() =>
  props.awemeInfo?.aweme_id ? getAwemeLink(props.awemeInfo) : ''
)

// 面板按视口边缘收敛，避免超出屏幕
const menuStyle = computed(() => {
  const menuWidth = 224
  const menuHeight = 292
  const left = Math.max(
    8,
    Math.min(props.x, window.innerWidth - menuWidth - 8)
  )
  const top = Math.max(
    8,
    Math.min(props.y, window.innerHeight - menuHeight - 8)
  )
  return { left: `${left}px`, top: `${top}px` }
})

const closeMenu = () => emit('close')

// 离开当前页面 / 打开新页面前暂停正在播放的视频
const pauseCurrentVideo = () => {
  getActivePlayer()?.pause()
}

const copyToClipboard = async (text: string, successMessage: string) => {
  if (!text) {
    Toast.warning('暂无可复制的内容')
    return false
  }
  try {
    await navigator.clipboard.writeText(text)
    Toast.success(successMessage)
    return true
  } catch {
    Toast.error('复制失败，请重试')
    return false
  }
}

// 清屏（J）
const handleClearScreen = () => {
  playerSetting.isImmersive = !playerSetting.isImmersive
  closeMenu()
}

// 评论（X）
const handleComment = () => {
  emit('comments')
  closeMenu()
}

// 赞（Z）
const handleLike = () => {
  interactionStore.toggleLike(
    props.awemeInfo.aweme_id,
    props.awemeInfo.user_digged ?? 0,
    props.awemeInfo.statistics?.digg_count ?? 0
  )
  closeMenu()
}

// 进入作者主页（F）
const handleAuthorHome = () => {
  const secUid = props.awemeInfo?.author?.sec_uid
  pauseCurrentVideo()
  closeMenu()
  if (secUid) {
    router.push(`/user/${secUid}`)
  }
}

// 推荐给朋友（P）
const handleRecommendFriend = async () => {
  await copyToClipboard(
    shareText.value || shareUrl.value,
    '推荐口令已复制，可发送给朋友'
  )
  closeMenu()
}

// 分享（V）
const handleShare = async () => {
  await copyToClipboard(shareUrl.value, '分享链接已复制')
  closeMenu()
}

// 不感兴趣（R）
const handleNotInterested = () => {
  Toast.info('将减少此类内容推荐')
  control.handleNext()
  closeMenu()
}

// 意见反馈
const showFeedbackDialog = ref(false)
const feedbackContent = ref('')
const openFeedbackDialog = () => {
  closeMenu()
  feedbackContent.value = ''
  showFeedbackDialog.value = true
}
const submitFeedback = () => {
  const content = feedbackContent.value.trim()
  if (!content) {
    Toast.warning('请填写反馈内容')
    return
  }
  showFeedbackDialog.value = false
  Toast.success('感谢反馈，我们会尽快处理')
}

// 举报
const showReportDialog = ref(false)
const reportReason = ref('')
const reportDetail = ref('')
const reportReasons = [
  '色情低俗',
  '违法违规',
  '虚假信息',
  '侵权抄袭',
  '其他问题'
]
const openReportDialog = () => {
  closeMenu()
  reportReason.value = ''
  reportDetail.value = ''
  showReportDialog.value = true
}
const submitReport = () => {
  if (!reportReason.value) {
    Toast.warning('请选择举报原因')
    return
  }
  showReportDialog.value = false
  Toast.success('举报已提交，感谢你的监督')
}

// 进入详情页：与抖音一致，新标签打开视频详情；打开前暂停当前播放
const handleDetailClick = () => {
  pauseCurrentVideo()
  closeMenu()
}

// 点击菜单外部关闭
const handleDocumentPointerDown = (event: PointerEvent) => {
  if (!props.visible) return
  const target = event.target as HTMLElement | null
  if (
    target?.closest('.video-context-menu') ||
    target?.closest('.context-action-dialog')
  ) {
    return
  }
  closeMenu()
}

// Escape 只关闭右键菜单/弹层，不关闭外层播放弹框
const handleKeydown = (event: KeyboardEvent) => {
  if (event.key !== 'Escape') return
  if (showFeedbackDialog.value) {
    showFeedbackDialog.value = false
    event.preventDefault()
    event.stopPropagation()
  } else if (showReportDialog.value) {
    showReportDialog.value = false
    event.preventDefault()
    event.stopPropagation()
  } else if (props.visible) {
    closeMenu()
    event.preventDefault()
    event.stopPropagation()
  }
}

onMounted(() => {
  document.addEventListener('pointerdown', handleDocumentPointerDown, true)
  window.addEventListener('keydown', handleKeydown, true)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', handleDocumentPointerDown, true)
  window.removeEventListener('keydown', handleKeydown, true)
})

watch(
  () => props.visible,
  (visible) => {
    if (!visible) return
    // 打开时避免残留弹层
  }
)
</script>

<template>
  <Teleport to="body">
    <!-- 视频内鼠标右键菜单（样式对齐抖音网页版：224px 宽、rgb(37,38,50)、圆角 16px） -->
    <div
      v-if="props.visible"
      class="video-context-menu"
      :style="menuStyle"
      @contextmenu.prevent
    >
      <div class="context-menu-item" @click="handleClearScreen">
        <span class="context-menu-label">清屏</span>
        <span class="context-menu-shortcut">（J）</span>
      </div>
      <div class="context-menu-item" @click="handleComment">
        <span class="context-menu-label">评论</span>
        <span class="context-menu-shortcut">（X）</span>
      </div>
      <div class="context-menu-item" @click="handleLike">
        <span class="context-menu-label">赞</span>
        <span class="context-menu-shortcut">（Z）</span>
      </div>
      <div class="context-menu-item" @click="handleAuthorHome">
        <span class="context-menu-label">进入作者主页</span>
        <span class="context-menu-shortcut">（F）</span>
      </div>
      <div class="context-menu-item" @click="handleRecommendFriend">
        <span class="context-menu-label">推荐给朋友</span>
        <span class="context-menu-shortcut">（P）</span>
      </div>
      <div class="context-menu-item" @click="handleShare">
        <span class="context-menu-label">分享</span>
        <span class="context-menu-shortcut">（V）</span>
      </div>
      <div class="context-menu-item" @click="handleNotInterested">
        <span class="context-menu-label">不感兴趣</span>
        <span class="context-menu-shortcut">（R）</span>
      </div>
      <div class="context-menu-item" @click="openFeedbackDialog">
        <span class="context-menu-label">意见反馈</span>
      </div>
      <div class="context-menu-item" @click="openReportDialog">
        <span class="context-menu-label">举报</span>
      </div>
      <a
        v-if="detailLink"
        class="context-menu-item context-menu-link"
        :href="detailLink"
        target="_blank"
        rel="opener"
        @click="handleDetailClick"
      >
        <span class="context-menu-label">进入详情页</span>
      </a>
    </div>

    <!-- 意见反馈弹层 -->
    <div
      v-if="showFeedbackDialog"
      class="context-action-dialog-mask"
      @click.self="showFeedbackDialog = false"
    >
      <div class="context-action-dialog">
        <div class="dialog-title">意见反馈</div>
        <textarea
          v-model="feedbackContent"
          class="dialog-textarea"
          maxlength="200"
          placeholder="请描述你遇到的问题或建议（最多200字）"
        ></textarea>
        <div class="dialog-actions">
          <button
            type="button"
            class="dialog-btn secondary"
            @click="showFeedbackDialog = false"
          >
            取消
          </button>
          <button type="button" class="dialog-btn primary" @click="submitFeedback">
            提交
          </button>
        </div>
      </div>
    </div>

    <!-- 举报弹层 -->
    <div
      v-if="showReportDialog"
      class="context-action-dialog-mask"
      @click.self="showReportDialog = false"
    >
      <div class="context-action-dialog">
        <div class="dialog-title">举报</div>
        <div class="report-reasons">
          <button
            v-for="reason in reportReasons"
            :key="reason"
            type="button"
            class="report-reason"
            :class="{ active: reportReason === reason }"
            @click="reportReason = reason"
          >
            {{ reason }}
          </button>
        </div>
        <textarea
          v-model="reportDetail"
          class="dialog-textarea"
          maxlength="200"
          placeholder="补充说明（选填）"
        ></textarea>
        <div class="dialog-actions">
          <button
            type="button"
            class="dialog-btn secondary"
            @click="showReportDialog = false"
          >
            取消
          </button>
          <button type="button" class="dialog-btn primary" @click="submitReport">
            提交举报
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style lang="scss">
.video-context-menu {
  position: fixed;
  z-index: 3200;
  width: 224px;
  padding: 16px 0;
  box-sizing: border-box;
  border-radius: 16px;
  background: rgb(37, 38, 50);
  color: #fff;
  user-select: none;
  font-family: 'PingFang SC', 'DFPKingGothicGB-Regular', sans-serif;

  .context-menu-item {
    display: flex;
    align-items: center;
    height: 26px;
    padding: 0 24px;
    box-sizing: border-box;
    color: #fff;
    font-size: 12px;
    line-height: 26px;
    text-decoration: none;
    cursor: pointer;
    white-space: nowrap;

    &:hover {
      background: rgba(255, 255, 255, 0.08);
    }

    .context-menu-label {
      color: #fff;
    }

    .context-menu-shortcut {
      color: rgba(255, 255, 255, 0.3);
    }
  }
}

.context-action-dialog-mask {
  position: fixed;
  inset: 0;
  z-index: 3300;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.55);

  .context-action-dialog {
    width: 400px;
    max-width: calc(100vw - 32px);
    padding: 24px;
    box-sizing: border-box;
    border-radius: 16px;
    background: rgb(37, 38, 50);
    color: #fff;
    font-family: 'PingFang SC', 'DFPKingGothicGB-Regular', sans-serif;
    box-shadow: 0 12px 40px rgba(0, 0, 0, 0.45);

    .dialog-title {
      margin-bottom: 16px;
      font-size: 16px;
      font-weight: 500;
      line-height: 24px;
    }

    .dialog-textarea {
      width: 100%;
      height: 96px;
      padding: 10px 12px;
      box-sizing: border-box;
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: 8px;
      outline: none;
      resize: none;
      background: rgba(255, 255, 255, 0.06);
      color: #fff;
      font-size: 14px;
      line-height: 20px;

      &::placeholder {
        color: rgba(255, 255, 255, 0.4);
      }

      &:focus {
        border-color: rgba(255, 255, 255, 0.35);
      }
    }

    .report-reasons {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 12px;

      .report-reason {
        height: 30px;
        padding: 0 12px;
        border: none;
        border-radius: 6px;
        background: rgba(255, 255, 255, 0.08);
        color: rgba(255, 255, 255, 0.8);
        font-size: 13px;
        cursor: pointer;

        &:hover {
          background: rgba(255, 255, 255, 0.14);
        }

        &.active {
          background: rgba(254, 44, 85, 0.18);
          color: #fe2c55;
        }
      }
    }

    .dialog-actions {
      display: flex;
      justify-content: flex-end;
      gap: 12px;
      margin-top: 20px;

      .dialog-btn {
        height: 36px;
        padding: 0 20px;
        border: none;
        border-radius: 8px;
        font-size: 14px;
        cursor: pointer;

        &.secondary {
          background: rgba(255, 255, 255, 0.1);
          color: rgba(255, 255, 255, 0.8);

          &:hover {
            background: rgba(255, 255, 255, 0.16);
          }
        }

        &.primary {
          background: #fe2c55;
          color: #fff;

          &:hover {
            background: #e0254b;
          }
        }
      }
    }
  }
}
</style>
