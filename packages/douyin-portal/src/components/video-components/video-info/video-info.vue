<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from 'vue'
import type { ISegment, ICooperationInfo, IRiskInfo } from '@/api/tyeps/common/aweme'
import type { IMixInfo } from '@/api/tyeps/common/mix'
import formatTime from '@/utils/date-format'
import { VerifyBadge } from '@/components/common'
import CoCreators from './co-creators.vue'
import AiRecognizeButton from '../ai-douyin/ai-recognize-button.vue'

const props = defineProps<{
  username: string
  uploadTime: string | number
  description: string
  textExtra: ISegment[]
  accountCertInfo?: string | null
  cooperationInfo?: ICooperationInfo
  isImageText?: boolean
  isLivePhoto?: boolean
  author?: any // 当前作者信息
  riskInfos?: IRiskInfo // 作者声明/风险提示
  // 当前作品所属合集
  mixInfo?: IMixInfo | null
  // 视频暂停时显示“识别画面”入口
  isPaused?: boolean
}>()

const emit = defineEmits<{
  (e: 'openMix', mixId: string): void
  (e: 'recognize'): void
}>()

// 合集标签右侧的更新状态（与抖音网页版一致：已是最新集 / 更新至第N集）
const mixEpisodeText = computed(() => {
  const statis = props.mixInfo?.statis
  if (!statis) return ''
  const updated = statis.updated_to_episode || 0
  const current = statis.current_episode || 0
  if (updated <= 0) return ''
  if (current >= updated) return '已是最新集'
  return `更新至第${updated}集`
})

const handleOpenMix = () => {
  const mixId = props.mixInfo?.mix_id
  if (!mixId) return
  emit('openMix', mixId)
}

const videoInfoRef = ref<HTMLElement | null>(null)
const maxWidth = ref('485px')
const minWidth = ref('285px')

// 共创者列表（包含当前作者）
const coCreators = computed(() => {
  const creators = props.cooperationInfo?.co_creators || []
  // 如果有共创信息且有作者信息，将作者添加到列表开头
  if (creators.length > 0 && props.author) {
    return [props.author, ...creators]
  }
  return creators
})

const calcMaxWidth = () => {
  if (videoInfoRef.value) {
    const container = videoInfoRef.value.closest(
      '.videos-container'
    ) as HTMLElement
    if (container) {
      const containerWidth = container.offsetWidth
      maxWidth.value = `${containerWidth * 0.45}px`
    }
  }
}

let resizeObserver: ResizeObserver | null = null

onMounted(() => {
  calcMaxWidth()
  const container = videoInfoRef.value?.closest(
    '.videos-container'
  ) as HTMLElement
  if (container) {
    resizeObserver = new ResizeObserver(calcMaxWidth)
    resizeObserver.observe(container)
  }
})

onUnmounted(() => {
  resizeObserver?.disconnect()
})
</script>
<template>
  <div class="video-info" ref="videoInfoRef" :style="{ maxWidth, minWidth }">
    <div class="video-info-top">
      <div class="video-info-author">
        <span>@{{ props.username }}</span>
        <VerifyBadge :cert-info="props.accountCertInfo" :size="16" />
      </div>
      <div class="video-info-time">
        <span> · {{ formatTime(props.uploadTime) }}</span>
      </div>
      <!-- 图文标签 -->
      <div v-if="props.isImageText" class="image-text-badge">
        <span class="image-text-icon">
          <svg width="12" height="12" fill="none" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12">
            <path d="M1.455 0C.65 0 0 .651 0 1.455V8c0 .803.651 1.455 1.455 1.455H8c.803 0 1.455-.652 1.455-1.455V1.455C9.455.65 8.803 0 8 0H1.455z" fill="#fff"></path>
            <path d="M4 12a1.455 1.455 0 0 1-1.455-1.454h5.819a2.182 2.182 0 0 0 2.181-2.182V2.545C11.35 2.545 12 3.197 12 4v5.09A2.909 2.909 0 0 1 9.09 12H4z" fill="#fff"></path>
          </svg>
        </span>
        <span class="image-text-label">图文</span>
      </div>
      <!-- 动图标签 -->
      <div v-if="props.isLivePhoto" class="live-photo-badge">
        <span class="live-photo-icon">
          <svg width="12" height="12" fill="none" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12">
            <path d="M6 0C2.686 0 0 2.686 0 6s2.686 6 6 6 6-2.686 6-6-2.686-6-6-6zm0 10.8A4.805 4.805 0 0 1 1.2 6 4.805 4.805 0 0 1 6 1.2 4.805 4.805 0 0 1 10.8 6 4.805 4.805 0 0 1 6 10.8z" fill="#fff"></path>
            <path d="M4.8 3.6v4.8L8.4 6 4.8 3.6z" fill="#fff"></path>
          </svg>
        </span>
        <span class="live-photo-label">动图</span>
      </div>
      <!-- 共创标签 -->
      <div v-if="coCreators.length > 0" class="co-creation-tag">
        <span class="co-creation-icon">
          <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" focusable="false">
            <path d="M2.19995 12C2.19995 9.23858 4.43853 7 7.19995 7C7.72426 7 8.22792 7.08036 8.7003 7.22873C9.22721 7.39422 9.78851 7.10124 9.954 6.57433C10.1195 6.04742 9.82651 5.48612 9.2996 5.32063C8.63553 5.11206 7.92988 5 7.19995 5C3.33396 5 0.199951 8.13401 0.199951 12C0.199951 15.866 3.33396 19 7.19995 19C7.92988 19 8.63553 18.8879 9.2996 18.6794C9.82651 18.5139 10.1195 17.9526 9.954 17.4257C9.78851 16.8988 9.22721 16.6058 8.7003 16.7713C8.22792 16.9196 7.72426 17 7.19995 17C4.43853 17 2.19995 14.7614 2.19995 12Z" fill="currentColor"></path>
            <path fill-rule="evenodd" clip-rule="evenodd" d="M16.8 5C12.9341 5 9.80005 8.13401 9.80005 12C9.80005 15.866 12.9341 19 16.8 19C20.666 19 23.8 15.866 23.8 12C23.8 8.13401 20.666 5 16.8 5ZM11.8 12C11.8 9.23858 14.0386 7 16.8 7C19.5615 7 21.8 9.23858 21.8 12C21.8 14.7614 19.5615 17 16.8 17C14.0386 17 11.8 14.7614 11.8 12Z" fill="currentColor"></path>
          </svg>
        </span>
        <span class="co-creation-text">{{ coCreators.length }}人共创</span>
      </div>
    </div>

    <!-- 共创用户列表 -->
    <CoCreators :creators="coCreators" />



    <ellipsis-expand
      style="--lineClamp: 2; --lineHeight: 22px; --maxHeight: 44px"
      class="video-desc-swiper"
      :description="props.description"
      :text-extra="props.textExtra"
    />
    <!-- 暂停时显示：无合集时在原位；有合集时与合集同行显示在左侧 -->
    <div v-if="props.isPaused && !props.mixInfo?.mix_id" class="video-recognize-row">
      <AiRecognizeButton @click="emit('recognize')" />
    </div>
    <!-- 作者声明 -->
    <div v-if="props.riskInfos?.content" class="author-declaration">
      <div class="declaration-link">
        <img
          v-if="props.riskInfos.icon_url"
          :src="props.riskInfos.icon_url"
          class="declaration-icon"
        />
        <div class="declaration-text">{{ props.riskInfos.content }}</div>
      </div>
    </div>
    <!-- 合集标签：暂停时识别画面按钮显示在合集左侧 -->
    <div v-if="props.mixInfo?.mix_id" class="video-mix-row">
      <div v-if="props.isPaused" class="video-recognize-row video-recognize-inline">
        <AiRecognizeButton @click="emit('recognize')" />
      </div>
      <div
        class="video-mix-chip"
        role="button"
        tabindex="0"
        @click.stop="handleOpenMix"
        @keydown.enter.stop="handleOpenMix"
      >
      <svg
        class="mix-chip-icon"
        width="16"
        height="16"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 20 20"
      >
        <g filter="url(#video-mix-chip-shadow)" fill="#fff">
          <path
            d="M3.424 7.743a1.061 1.061 0 0 1 0-1.864l5.434-3.08c.705-.399 1.58-.399 2.284 0l5.434 3.08a1.061 1.061 0 0 1 0 1.864l-5.434 3.08c-.704.399-1.58.399-2.284 0l-5.434-3.08z"
          />
          <path
            d="M2.604 9.69a.767.767 0 0 1 1.027-.255l5.607 3.178c.47.266 1.054.266 1.524 0l5.607-3.178a.767.767 0 0 1 1.027.255.706.706 0 0 1-.265.987l-5.608 3.178a3.104 3.104 0 0 1-3.046 0l-5.608-3.178a.706.706 0 0 1-.265-.987z"
          />
          <path
            d="M3.63 12.68a.767.767 0 0 0-1.026.255.706.706 0 0 0 .265.987L8.477 17.1c.94.533 2.106.533 3.046 0l5.608-3.178a.706.706 0 0 0 .265-.987.767.767 0 0 0-1.027-.255l-5.607 3.178a1.552 1.552 0 0 1-1.524 0L3.631 12.68z"
          />
        </g>
        <defs>
          <filter
            id="video-mix-chip-shadow"
            x="1.875"
            y="1.875"
            width="17.5"
            height="17.5"
            filterUnits="userSpaceOnUse"
            color-interpolation-filters="sRGB"
          >
            <feFlood flood-opacity="0" result="BackgroundImageFix" />
            <feColorMatrix
              in="SourceAlpha"
              values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0"
              result="hardAlpha"
            />
            <feOffset dx=".625" dy=".625" />
            <feGaussianBlur stdDeviation=".625" />
            <feComposite in2="hardAlpha" operator="out" />
            <feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.7 0" />
            <feBlend in2="BackgroundImageFix" result="effect1_dropShadow" />
            <feBlend in="SourceGraphic" in2="effect1_dropShadow" result="shape" />
          </filter>
        </defs>
      </svg>
      <span class="mix-chip-name">合集：{{ props.mixInfo.mix_name }}</span>
      <template v-if="mixEpisodeText">
        <span class="mix-chip-divider"></span>
        <span class="mix-chip-episode">{{ mixEpisodeText }}</span>
      </template>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.video-info {
  position: absolute;
  bottom: 48px;
  left: 0;
  padding: 16px 95px 16px 16px;
  width: 100%;
  color: var(--color-const-text-white);
  font-family: 'PingFang SC', 'DFPKingGothicGB-Regular', sans-serif;

  user-select: none;
  z-index: 12;

  & div {
    pointer-events: all;
  }

  .video-info-top {
    display: flex;
    align-items: center;
    margin-bottom: 2px;

    .video-info-author {
      font-size: 18px;
      white-space: nowrap;
      display: flex;
      align-items: center;

      &:hover {
        text-decoration: underline;
        background-color: transparent;
      }
    }
    @media (max-width: 1440px) {
      .video-info-author span:not(.verify-badge) {
        font-size: 18px;
        line-height: 26px;
      }
    }
    @media (min-width: 1920px) {
      .video-info-author span:not(.verify-badge) {
        font-size: 24px;
        line-height: 34px;
      }
      .video-info-time {
        font-size: 16px !important;
        line-height: 22px;
      }
      .co-creation-tag .co-creation-text {
        font-size: 16px;
      }
    }
    .video-info-time {
      padding: 0 10px;
      font-size: 14px;
      white-space: nowrap;
    }

    .image-text-badge,
    .live-photo-badge {
      margin-left: 8px;
      display: flex;
      align-items: center;
      height: 20px;
      padding: 0 6px;
      white-space: nowrap;
      background: linear-gradient(270deg, rgba(255, 255, 255, .25) 0%, rgba(255, 255, 255, .12) 100%);
      border: .5px solid rgba(255, 255, 255, .16);
      border-radius: 4px;
      color: var(--color-const-text-white);
      text-shadow: 0 0 1px rgba(0, 0, 0, .6);
      font-family: PingFang SC, DFPKingGothicGB-Medium, sans-serif;
      font-size: 12px;
      font-weight: 500;
      line-height: 20px;

      .image-text-icon,
      .live-photo-icon {
        display: inline-flex;
        align-items: center;
        margin-right: 4px;

        svg {
          display: block;
        }
      }

      .image-text-label,
      .live-photo-label {
        line-height: 1;
      }
    }

    .co-creation-tag {
      color: var(--color-const-text-white);
      align-items: center;
      font-size: 12px;
      line-height: 1;
      display: inline-flex;
      cursor: pointer;
      background: linear-gradient(270deg, var(--color-const-bg-white30) 0%, var(--color-const-bg-white12, rgba(255, 255, 255, 0.12)) 100%);
      border: 0.5px solid var(--color-const-bg-white16, rgba(255, 255, 255, 0.16));
      border-radius: var(--radius-6);
      margin-left: 8px;
      padding: 2px 6px;
      box-shadow: 0 0 1px var(--color-mask-m3);

      .co-creation-icon {
        display: inline-flex;
        align-items: center;
        margin-right: 2px;

        svg {
          width: 12px;
          height: 12px;
        }
      }

      .co-creation-text {
        text-shadow: 0 0 1px var(--color-mask-m3);
      }
    }
  }
}

@media (min-width: 1440px) and (max-width: 1920px) {
  .video-info {
    .video-info-top {
      margin-bottom: calc(-4px + 0.416667vw) !important;
    }
  }
}

// 暂停时“识别画面”按钮（按钮自身保留抖音的 margin-top: 8px 间距）
.video-recognize-row {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

// 有合集时：识别画面按钮与合集标签同行，显示在合集左侧
.video-mix-row {
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: 100%;
  margin-top: 10px;

  .video-recognize-row {
    margin-top: 0;
    align-self: center;
  }

  // 同行布局时抵消按钮内部 margin-top，保证与合集标签垂直居中
  .video-recognize-inline :deep(.d4U78Bp2) {
    margin-top: 0 !important;
  }
}

// 作者声明样式
.author-declaration {
  margin-top: 8px;
  position: relative;

  .declaration-link {
    height: 22px;
    cursor: default;
    align-items: center;
    display: flex;
    text-decoration: none;

    .declaration-icon {
      width: 14px;
      height: 14px;
      object-fit: contain;
      opacity: 0.75;
      margin-right: 2px;
    }

    .declaration-text {
      text-shadow: 0 1px 1px rgba(0, 0, 0, 0.2);
      color: rgba(255, 255, 255, 0.6);
      font-family: PingFang SC, DFPKingGothicGB-Regular, sans-serif;
      font-size: 12px;
      font-style: normal;
      font-weight: 400;
      line-height: 22px;
    }
  }
}

// 合集标签（对齐抖音网页版 modal 左下角 chip：背景 rgba(255,255,255,0.12)、圆角 10px、高 36px）
.video-mix-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  max-width: 100%;
  min-width: 0;
  margin-top: 0;
  padding: 2px 14px 2px 8px;
  box-sizing: border-box;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
  font-size: 14px;
  font-weight: 400;
  line-height: 20px;
  cursor: pointer;
  pointer-events: all;
  transition: background-color 0.15s ease;

  &:hover {
    background: rgba(255, 255, 255, 0.2);
  }

  .mix-chip-icon {
    flex-shrink: 0;
  }

  .mix-chip-name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .mix-chip-divider {
    flex-shrink: 0;
    width: 1px;
    height: 12px;
    background: rgba(255, 255, 255, 0.3);
  }

  .mix-chip-episode {
    flex-shrink: 0;
    color: rgba(255, 255, 255, 0.9);
    font-size: 12px;
    line-height: 20px;
  }
}
</style>
