<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue'
import { useCount } from '@/composables/useCount'
import { useShortcutPanel } from '@/composables/useShortcutPanel'
import { useVideoInteractionStore } from '@/stores/videoInteraction'
import { Toast } from '@/components/ui/toast'
import SwiperControlModal from '@/components/swiper/SwiperControlModal.vue'
import MoreActionBox from './MoreActionBox.vue'
import SharePanel from './SharePanel.vue'
import CollectionFolderDialog from './CollectionFolderDialog.vue'
import AiDouyinEntry from '../ai-douyin/AiDouyinEntry.vue'
import type { IMusic } from '@/api/types/common/music'
import type { IShareInfo } from '@/api/types/common/aweme'
import type { BitRate } from '@/api/types/common/video'

const props = defineProps({
  aweme_id: String,
  user_id: String,
  avatar: String,
  digg_count: Number,
  comment_count: Number,
  collect_count: Number,
  share_count: Number,
  user_digged: Number,
  collect_stat: Number,
  follow_status: Number,
  isShowAvatar: {
    type: Boolean,
    default: true
  },
  // 是否显示 swiper 控制按钮
  showSwiperControl: {
    type: Boolean,
    default: false
  },
  // 音乐信息
  music: {
    type: Object as () => IMusic | null,
    default: null
  },
  // 是否禁用缩放
  disableScale: {
    type: Boolean,
    default: false
  },
  // 分享信息
  shareInfo: {
    type: Object as () => IShareInfo | null,
    default: null
  },
  // 视频比特率信息（用于下载）
  bitRates: {
    type: Array as () => BitRate[],
    default: () => []
  },
  // 视频描述（用于下载文件名）
  videoDesc: {
    type: String,
    default: ''
  }
})

const interactionStore = useVideoInteractionStore()
const { openShortcutPanel } = useShortcutPanel()

// 以下互动状态优先取本地切换后的状态（写接口暂未接入），没有本地记录时用接口返回的数据
const liked = computed(() =>
  interactionStore.isLiked(props.aweme_id, props.user_digged)
)
const digg_count = computed(() =>
  interactionStore.getDiggCount(props.aweme_id, props.digg_count ?? 0)
)

const collect_count = computed(() =>
  interactionStore.getCollectCount(props.aweme_id, props.collect_count ?? 0)
)
const isCollect = computed(() =>
  interactionStore.isCollected(props.aweme_id, props.collect_stat)
)

//默认456，如果是关注，就是520
const width = ref(456)
const maXWidth = ref('unset')
//是否关注：0 未关注，其余为已关注（沿用接口 follow_status 的值）
const isAttent = computed(() => {
  if (!interactionStore.isFollowed(props.user_id, props.follow_status)) {
    return 0
  }
  return props.follow_status || 1
})

// 点赞弹跳动画（每次点击重播，支持连点）
const likeAnimating = ref(false)
let likePopTimer: ReturnType<typeof setTimeout> | null = null
const playLikeAnimation = () => {
  if (likePopTimer) {
    clearTimeout(likePopTimer)
    likePopTimer = null
  }
  likeAnimating.value = false
  requestAnimationFrame(() => {
    likeAnimating.value = true
    likePopTimer = setTimeout(() => {
      likeAnimating.value = false
      likePopTimer = null
    }, 650)
  })
}

// 点赞/取消点赞（接口暂未接入，仅在前端切换状态与数量）
const handleLike = () => {
  if (!props.aweme_id) return
  interactionStore.toggleLike(
    props.aweme_id,
    props.user_digged ?? 0,
    props.digg_count ?? 0
  )
  playLikeAnimation()
}

// 关注/取消关注（接口暂未接入，仅在前端切换状态）
const handleAttention = () => {
  if (!props.user_id) return
  const followed = interactionStore.toggleFollow(
    props.user_id,
    props.follow_status ?? 0
  )
  Toast.success(followed ? '已关注' : '已取消关注')
}

watchEffect(() => {
  // console.log(isAttent.value)
  if (isAttent.value === 1 || isAttent.value === 3) {
    width.value = 520
    maXWidth.value = 'unset'
  } else {
    width.value = 456
    maXWidth.value = 'unset'
  }
})

//是否显示like-box
const showLikeBox = ref(false)
//是否显示comment-box
const showCommentBox = ref(false)
// 触碰/触屏提示自动收起定时器
let likeTipTimer: number | null = null
let commentTipTimer: number | null = null
const TIP_AUTO_HIDE_DELAY = 1500
const clearTipTimer = (timer: number | null) => {
  if (timer) window.clearTimeout(timer)
}
const showLikeTip = (autoHide = false) => {
  clearTipTimer(likeTipTimer)
  likeTipTimer = null
  showLikeBox.value = true
  if (autoHide) {
    likeTipTimer = window.setTimeout(() => {
      showLikeBox.value = false
      likeTipTimer = null
    }, TIP_AUTO_HIDE_DELAY)
  }
}
const hideLikeTip = () => {
  clearTipTimer(likeTipTimer)
  likeTipTimer = null
  showLikeBox.value = false
}
const showCommentTip = (autoHide = false) => {
  clearTipTimer(commentTipTimer)
  commentTipTimer = null
  showCommentBox.value = true
  if (autoHide) {
    commentTipTimer = window.setTimeout(() => {
      showCommentBox.value = false
      commentTipTimer = null
    }, TIP_AUTO_HIDE_DELAY)
  }
}
const hideCommentTip = () => {
  clearTipTimer(commentTipTimer)
  commentTipTimer = null
  showCommentBox.value = false
}
// 鼠标悬停保持显示，触屏触碰（pointerType=touch/pen）短暂显示后自动收起
const handleLikeTipEnter = (event: PointerEvent) => {
  showLikeTip(event.pointerType !== 'mouse')
}
const handleLikeTipLeave = (event: PointerEvent) => {
  if (event.pointerType === 'mouse') hideLikeTip()
}
const handleLikeTipPress = (event: PointerEvent) => {
  showLikeTip(event.pointerType !== 'mouse')
}
const handleCommentTipEnter = (event: PointerEvent) => {
  showCommentTip(event.pointerType !== 'mouse')
}
const handleCommentTipLeave = (event: PointerEvent) => {
  if (event.pointerType === 'mouse') hideCommentTip()
}
const handleCommentTipPress = (event: PointerEvent) => {
  showCommentTip(event.pointerType !== 'mouse')
}
//是否显示收藏夹面板
const showCollectionPanel = ref(false)
// 新建收藏夹弹框是否打开
const isCreateDialogOpen = ref(false)
//是否显示more-box
const showMoreBox = ref(false)
//是否显示share-box
const showShareBox = ref(false)

// 收藏面板关闭延迟定时器
let collectionPanelTimer: ReturnType<typeof setTimeout> | null = null

// 显示收藏面板
const handleCollectionEnter = () => {
  if (collectionPanelTimer) {
    clearTimeout(collectionPanelTimer)
    collectionPanelTimer = null
  }
  showCollectionPanel.value = true
}

// 延迟关闭收藏面板
const handleCollectionLeave = () => {
  // 如果新建弹框打开，不关闭面板
  if (isCreateDialogOpen.value) return

  collectionPanelTimer = setTimeout(() => {
    showCollectionPanel.value = false
  }, 150)
}

// 处理新建弹框状态变化
const handleDialogOpen = (isOpen: boolean) => {
  isCreateDialogOpen.value = isOpen
}

// 仅收藏视频
const handleCollectOnly = () => {
  showCollectionPanel.value = false
  if (!props.aweme_id) return
  // 接口暂未接入，仅在前端标记为已收藏
  interactionStore.toggleCollect(
    props.aweme_id,
    props.collect_stat ?? 0,
    props.collect_count ?? 0
  )
}

// 收藏夹选择确认
const handleFolderConfirm = (folderIds: string[]) => {
  showCollectionPanel.value = false
  console.log('收藏至收藏夹:', folderIds)
  if (!props.aweme_id) return
  // 接口暂未接入：收藏进任意收藏夹即在前端标记为已收藏
  if (!interactionStore.isCollected(props.aweme_id, props.collect_stat)) {
    interactionStore.toggleCollect(
      props.aweme_id,
      props.collect_stat ?? 0,
      props.collect_count ?? 0
    )
  }
}

// 搜索框是否有焦点
const isSearchFocused = ref(false)
// 分享面板关闭延迟定时器
let shareBoxTimer: ReturnType<typeof setTimeout> | null = null

// 显示分享面板
const handleShareEnter = () => {
  if (shareBoxTimer) {
    clearTimeout(shareBoxTimer)
    shareBoxTimer = null
  }
  showShareBox.value = true
}

// 延迟关闭分享面板
const handleShareLeave = () => {
  // 如果搜索框有焦点，不关闭面板
  if (isSearchFocused.value) return

  shareBoxTimer = setTimeout(() => {
    showShareBox.value = false
  }, 150)
}

const handleSearchFocus = () => {
  isSearchFocused.value = true
  if (shareBoxTimer) {
    clearTimeout(shareBoxTimer)
    shareBoxTimer = null
  }
}

const handleSearchBlur = () => {
  isSearchFocused.value = false
}

//根据父容器宽高，计算scale的值
const scale = ref(1)
//监听父容器的宽高变化
const calculateScale = () => {
  const parentElement = document.querySelector('.video-action')?.parentElement
  if (parentElement) {
    const parentHeight = parentElement.clientHeight
    const desiredHeight = 850
    // console.log(parentHeight, desiredHeight)
    if (parentHeight > 0) {
      scale.value = parentHeight / desiredHeight
      // console.log(scale.value)
    }
  }
}

// 创建一个 ResizeObserver 实例来监听父元素尺寸变化
const resizeObserver = new ResizeObserver((entries) => {
  // 当父元素尺寸变化时，重新计算 scale
  calculateScale()
})

onMounted(() => {
  const parentElement = document.querySelector('.video-action')?.parentElement
  if (parentElement) {
    // 开始监听父元素尺寸变化
    resizeObserver.observe(parentElement)
  }
})

onUnmounted(() => {
  // 组件卸载时停止监听
  resizeObserver.disconnect()
  if (likePopTimer) {
    clearTimeout(likePopTimer)
    likePopTimer = null
  }
  clearTipTimer(likeTipTimer)
  clearTipTimer(commentTipTimer)
  likeTipTimer = null
  commentTipTimer = null
})
</script>

<template>
  <div
    class="video-action"
    :style="{
      transform: props.disableScale ? 'none' : `scale(${scale})`,
      transformOrigin: 'right bottom'
    }"
  >
    <div class="video-action-content">
      <slot />
      <!-- Swiper 控制按钮 -->
      <SwiperControlModal v-if="showSwiperControl" />

      <!-- AI抖音入口：位于作者头像上方 -->
      <div class="video-action-item ai-entry-item">
        <AiDouyinEntry @click="$emit('openAiSummary')" />
      </div>

      <div class="video-action-item" v-if="isShowAvatar">
        <div class="avatar-content">
          <div class="video-action-avatar">
            <dy-avatar size="small" :src="props.avatar" />
          </div>
          <div class="video-action-avatar-follow" @click="handleAttention">
            <svg-icon class="icon" icon="avfollow" v-show="!isAttent" />
          </div>
        </div>
      </div>
      <div
        class="video-action-item"
        @click="handleLike"
        @pointerenter="handleLikeTipEnter"
        @pointerleave="handleLikeTipLeave"
        @pointerdown="handleLikeTipPress"
        @pointercancel="handleLikeTipLeave"
      >
        <div class="like-box postion swiper" v-if="showLikeBox">
          <div class="like-box-title">
            点赞<span class="like-box-text">Z</span>
          </div>
        </div>
        <span class="like-icon-wrap" :class="{ 'is-pop': likeAnimating }">
          <svg-icon class="icon" :class="{ liked: liked }" icon="dianzan" />
        </span>
        <span class="num">{{ useCount(digg_count ?? 0) }}</span>
      </div>
      <div
        class="video-action-item"
        @click="$emit('toggleComments')"
        @pointerenter="handleCommentTipEnter"
        @pointerleave="handleCommentTipLeave"
        @pointerdown="handleCommentTipPress"
        @pointercancel="handleCommentTipLeave"
      >
        <div class="like-box postion swiper" v-if="showCommentBox">
          <div class="like-box-title">
            评论<span class="like-box-text">X</span>
          </div>
        </div>
        <svg-icon class="icon" icon="comment" />
        <span class="num">{{ useCount(props.comment_count ?? 0) }}</span>
      </div>
      <div
        class="video-action-item"
        @mouseenter="handleCollectionEnter"
        @mouseleave="handleCollectionLeave"
      >
        <svg-icon
          class="icon-collect"
          icon="collection"
          :class="{ collect: isCollect }"
        />
        <span class="num">{{ useCount(collect_count) }}</span>

        <!-- 收藏夹选择面板 -->
        <div
          class="collection-panel-wrapper"
          v-if="showCollectionPanel"
          @mouseenter="handleCollectionEnter"
          @mouseleave="handleCollectionLeave"
        >
          <CollectionFolderDialog
            :show="showCollectionPanel"
            @confirm="handleFolderConfirm"
            @collect-only="handleCollectOnly"
            @dialog-open="handleDialogOpen"
          />
        </div>
      </div>
      <div
        class="video-action-item"
        @mouseenter="handleShareEnter"
        @mouseleave="handleShareLeave"
      >
        <svg-icon class="icon" icon="fenxiang" />
        <span class="num">{{ useCount(props.share_count ?? 0) }}</span>

        <!-- 分享面板 -->
        <div
          class="share-panel-wrapper"
          v-if="showShareBox"
          @mouseenter="handleShareEnter"
          @mouseleave="handleShareLeave"
        >
          <SharePanel
            :show-bottom-actions="true"
            :share-url="props.shareInfo?.share_url || ''"
            :share-title="props.shareInfo?.share_title || ''"
            :aweme-id="props.aweme_id"
            :bit-rates="props.bitRates"
            :video-desc="props.videoDesc"
            @search-focus="handleSearchFocus"
            @search-blur="handleSearchBlur"
          />
        </div>
      </div>

      <div
        class="video-action-item"
        @mouseenter="showMoreBox = true"
        @mouseleave="showMoreBox = false"
      >
        <svg-icon class="icon" icon="more" />
        <MoreActionBox
          v-if="showMoreBox"
          class="more-box-wrapper"
          :style="{ width: `${width}px` }"
          :is-attent="isAttent"
          :music-id="props.music?.id_str || props.music?.mid || String(props.music?.id || '')"
          :aweme-id="props.aweme_id"
          :user-id="props.user_id"
          @cancel-follow="handleAttention"
          @shortcut-list="openShortcutPanel"
        />
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.video-action {
  position: absolute;
  bottom: 60px;
  right: 0;
  height: auto;
  padding-right: 12px;
  z-index: 11;
  color: #fff;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;

  .video-action-content {
    align-items: center;
    display: flex;
    filter: drop-shadow(0 0 3px rgba(0, 0, 0, 0.3));
    flex-direction: column;
    flex-shrink: 0;
    justify-content: center;
    margin-bottom: 0;
    position: relative;

    .avatar-content {
      margin-bottom: 23px;
      margin-top: 12px;
      position: relative;

      .video-action-avatar {
        height: 40px;
        width: 40px;
        box-sizing: content-box;
        flex-grow: 0;
        flex-shrink: 0;
        border-radius: 50%;
        overflow: hidden;
        border: 1px solid rgba(231, 231, 236, 0.3) !important;
        transition: transform 0.35s cubic-bezier(0.34, 0.69, 0.1, 1);

        &:hover {
          transform: scale(1.1);
        }

        .el-avatar {
          height: 100%;
          width: 100%;
        }
      }

      .video-action-avatar-follow {
        bottom: -12px;
        cursor: pointer;
        height: 24px;
        left: 0px;
        position: absolute;
        right: 0px;
        width: 24px;
        margin: 0px auto;
        display: flex;
        justify-content: center;

        .icon {
          height: 20px;
          width: 20px;
          opacity: 1;
          color: #fff;
        }

        .icon.liked {
          color: red !important;
        }
      }
    }
  }

  .video-action-item {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-direction: column;

    cursor: pointer;
    position: relative;
    padding-top: 6px;

    &.ai-entry-item {
      padding-top: 0;
      margin-bottom: 12px;
    }

    .num {
      margin-left: 5px;
    }

    .icon {
      height: 50px;
      width: 50px;
      color: #fff;
      opacity: 1;
    }

    .icon-collect {
      height: 50px;
      width: 50px;
      color: #fff;
      opacity: 1;
      margin-left: 5px;
    }

    .icon.liked {
      color: rgb(254, 44, 85);
    }

    .icon-collect.collect {
      color: rgb(255, 184, 2) !important;
    }

    > .icon,
    > .icon-collect,
    .like-icon-wrap > .icon {
      // 钟摆式左右摆动：支点稍微靠下，摆动弧线更自然
      transform-origin: 50% 65%;
      transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
    }

    // 抖音网页版：鼠标触碰操作栏按钮时图标左右曲线摆动（阻尼钟摆），数字保持不动
    &:hover {
      > .icon,
      > .icon-collect,
      .like-icon-wrap > .icon {
        transform-origin: 50% 65%;
        animation: video-action-icon-swing 0.6s ease-in-out;
      }
    }

    // 点赞时红心弹跳动画（外层容器做 pop，避免和 hover 抖动冲突）
    .like-icon-wrap {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      transform-origin: center center;

      &.is-pop {
        animation: video-action-like-pop 0.6s cubic-bezier(0.34, 0.69, 0.1, 1);
      }
    }
  }
}

// 左右曲线摆动：从 0 开始向左、向右交替摆幅递减（阻尼钟摆）
@keyframes video-action-icon-swing {
  0% {
    transform: rotate(0deg);
  }

  15% {
    transform: rotate(-18deg);
  }

  30% {
    transform: rotate(15deg);
  }

  45% {
    transform: rotate(-11deg);
  }

  60% {
    transform: rotate(8deg);
  }

  75% {
    transform: rotate(-4.5deg);
  }

  88% {
    transform: rotate(2deg);
  }

  100% {
    transform: rotate(0deg);
  }
}

@keyframes video-action-like-pop {
  0% {
    transform: scale(1) rotate(0deg);
  }

  25% {
    transform: scale(1.4) rotate(-12deg);
  }

  50% {
    transform: scale(0.86) rotate(8deg);
  }

  75% {
    transform: scale(1.15) rotate(-4deg);
  }

  100% {
    transform: scale(1) rotate(0deg);
  }
}

.like-box {
  background-color: #252632;
  border-radius: 12px;
  color: #fff;
  font-size: 12px;
  font-weight: 400;
  line-height: 42px;
  position: absolute;
  text-align: center;
  pointer-events: none;
  user-select: none;
  -webkit-user-select: none;

  &.postion {
    right: calc(100% + 10px);
    top: 50%;
    transform: translateY(-50%);
  }

  &.swiper {
    background-color: #252632;
    top: 10px !important;
    transform: translateY(0) !important;
  }

  // 右侧气泡尾巴，与气泡同色并保持圆润尖角
  &::after {
    content: '';
    position: absolute;
    top: 50%;
    right: -4px;
    width: 10px;
    height: 10px;
    background-color: #252632;
    border-radius: 3px;
    transform: translateY(-50%) rotate(45deg);
  }

  .like-box-title {
    padding: 0 12px;
    white-space: nowrap;

    .like-box-text {
      align-items: center;
      background: #fff;
      border: 1px solid #fff;
      border-radius: 6px;
      color: #252632;
      display: flex;
      display: inline-flex;
      font-size: 13px;
      font-weight: 500;
      height: 18px;
      justify-content: center;
      line-height: 21px;
      margin: 0 5px;
      vertical-align: baseline;
      width: 18px;
    }
  }
}

.more-box-wrapper {
  position: absolute;
  bottom: 0;
  right: 50px;
  z-index: 10;
}

.share-panel-wrapper {
  position: absolute;
  bottom: 0;
  right: 50px;
  z-index: 10;
  width: 340px;
}

.collection-panel-wrapper {
  position: absolute;
  bottom: 0;
  right: 50px;
  z-index: 10;
}
</style>
