<script setup lang="ts">
import { ref, onMounted, computed, watch } from 'vue'
import type { ISegment } from '@/api/types/common/aweme'

interface IProps {
  description: string
  textExtra: ISegment[]
}
const props = defineProps<IProps>()

const spanText = ref<HTMLElement | null>(null)
const textEl = ref<HTMLElement | null>(null)
const expanded = ref(false)
const shouldShowButton = ref(false)
const addShow = ref(false)

// 检查文本内容是否溢出
const checkOverflow = () => {
  if (!spanText.value) return

  // 只在未展开状态下检查是否需要显示按钮
  if (!expanded.value) {
    const container = spanText.value

    // 等待下一帧，确保渲染完成
    requestAnimationFrame(() => {
      // 再等待一帧
      requestAnimationFrame(() => {
        // 直接比较 scrollHeight 和 clientHeight
        const scrollHeight = container.scrollHeight
        const clientHeight = container.clientHeight

        // 计算差值
        const diff = scrollHeight - clientHeight

        // 只有当差值大于 5px 时才认为是真正溢出
        // 这样可以避免由于亚像素、行高计算误差导致的误判
        const isOverflow = diff > 5

        shouldShowButton.value = isOverflow
        addShow.value = isOverflow

        // console.log('Overflow check:', {
        //   scrollHeight,
        //   clientHeight,
        //   isOverflow,
        //   diff,
        //   description: props.description.substring(0, 50)
        // })
      })
    })
  }
}

// 监听容器尺寸变化
onMounted(() => {
  // 使用更长的延迟确保 DOM 完全渲染和样式应用完成
  setTimeout(() => {
    checkOverflow()
  }, 200)

  const resizeObserver = new ResizeObserver(() => {
    // 延迟检查，避免频繁触发
    setTimeout(() => {
      checkOverflow()
    }, 100)
  })

  if (spanText.value) {
    resizeObserver.observe(spanText.value)
  }
})

// 监听 description 变化，重新检查溢出
watch(
  () => props.description,
  () => {
    // 重置状态
    expanded.value = false
    shouldShowButton.value = false
    addShow.value = false
    // 延迟检查，确保 DOM 更新完成
    setTimeout(() => {
      checkOverflow()
    }, 200)
  }
)

const toggleExpand = () => {
  expanded.value = !expanded.value
  // 展开后仍需显示按钮（用于收起）
  if (expanded.value) {
    shouldShowButton.value = true
  }
}

type DescriptionSegment =
  | { type: 'text'; text: string }
  | { type: 'user'; text: string; secUid: string }
  | { type: 'hashtag'; text: string; hashtagId: string }

const formattedDescription = computed<DescriptionSegment[]>(() => {
  const content = props.description ?? ''
  const segments: DescriptionSegment[] = []

  // 1. 根据传入的textExtra，按 start 升序切出：普通文本 -> @用户 / #话题
  const textExtra = [...(props.textExtra ?? [])]
    .filter(
      (item) =>
        Number.isInteger(item.start) &&
        Number.isInteger(item.end) &&
        item.end > item.start &&
        item.start >= 0 &&
        item.end <= content.length
    )
    .sort((a, b) => a.start - b.start)

  let cursor = 0
  textExtra.forEach((item) => {
    if (item.start < cursor) return
    if (item.start > cursor) {
      segments.push({ type: 'text', text: content.slice(cursor, item.start) })
    }
    const text = content.slice(item.start, item.end).trim()
    // 处理用户名
    if (item.type === 0) {
      segments.push({ type: 'user', text, secUid: item.sec_uid ?? '' })
    }
    // 处理标签
    else if (item.type === 1) {
      segments.push({ type: 'hashtag', text, hashtagId: item.hashtag_id ?? '' })
    } else {
      segments.push({ type: 'text', text: content.slice(item.start, item.end) })
    }
    cursor = item.end
  })
  if (cursor < content.length) {
    segments.push({ type: 'text', text: content.slice(cursor) })
  }

  return segments
})
</script>
<template>
  <div class="video-title">
    <div
      class="ellipsis-expand"
      :class="{ 'text-expanded': expanded, 'has-button': shouldShowButton }"
      ref="spanText"
    >
      <div class="btn-content" :class="{ show: addShow }">
        <button class="btn" @click="toggleExpand" v-if="shouldShowButton">
          {{ expanded ? '收起' : '展开' }}
        </button>
      </div>
      <span class="text" ref="textEl">
        <template v-for="(segment, index) in formattedDescription" :key="index">
          <a
            v-if="segment.type === 'user'"
            :href="`/user/${segment.secUid}`"
            class="header-name-link"
            target="_blank"
          >
            <span>{{ segment.text }}</span>
          </a>
          <a
            v-else-if="segment.type === 'hashtag'"
            :href="`/tag/${segment.hashtagId}`"
            class="hashtag-link"
            target="_blank"
          >
            <span class="tag"><span>{{ segment.text }}</span></span>
          </a>
          <template v-else>{{ segment.text }}</template>
        </template>
      </span>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.video-title {
  display: flex;
  width: 100%;
  overflow: hidden;
  pointer-events: all;
}
.ellipsis-expand {
  max-height: calc(2 * 22px + 2px);
  max-height: calc(var(--lineClamp) * var(--lineHeight) + 2px);
  position: relative;
  text-align: justify;
  width: 100%;
  overflow: hidden;
  pointer-events: all;
  box-sizing: border-box;

  /* 默认使用 line-clamp（会显示省略号） */
  -webkit-line-clamp: var(--lineClamp);
  line-clamp: var(--lineClamp);
  -webkit-box-orient: vertical;
  display: -webkit-box;

  &::before {
    content: '';
    float: right;
    height: calc(100% - 22px + 1px);
    height: calc(100% - var(--lineHeight) + 1px);
    width: 0px;
  }

  /* 当有展开按钮时，不使用 line-clamp（不显示省略号） */
  &.has-button {
    -webkit-line-clamp: unset;
    line-clamp: unset;
    display: block;
  }

  &.text-expanded {
    max-height: 748px;
    -webkit-line-clamp: 34;
    line-clamp: 34;
    display: -webkit-box;
  }
}

.show::before {
  // content: '...';
  // left: -14px;
  // position: absolute;

  content: '';
  float: right;
  height: 100%;
  margin-bottom: -22px;
  width: 0;
}

.btn-content {
  position: relative;
  height: 20px;
  align-items: center;
  display: flex;
  float: right;
  clear: both;

  .btn {
    color: rgba(255, 255, 255, 0.9);
    font-weight: 400;
    height: 20px;
    line-height: 20px;
    width: 40px;
    min-width: 40px;
    background: rgba(255, 255, 255, 0.15);
    border-width: initial;
    border-style: none;
    border-color: initial;
    border-image: initial;
    padding: 0px !important;
    border-radius: 4px;
    cursor: pointer;
    margin-left: 6px;
  }
}
</style>

<style lang="scss">
.text {
  font-size: 14px;
  max-height: 44px;
  line-height: 22px;
  .tag {
    color: #f1c40f;
    text-decoration: none;
    padding: 0 5px;
    span {
      font-weight: 500;
      // color: var(--color-text-t1);
      font-size: 14px;
      line-height: 22px;
    }
    &:hover {
      text-decoration: underline;
      background-color: transparent;
    }
  }
}
@media screen and (min-width: 1920px) {
  // :root {
  //   --lineClamp: 3 !important;
  //   --lineHeight: 26px !important;
  //   --maxHeight: 78px !important;
  // }
  .text {
    font-size: 18px !important;
    line-height: 24px;
    .tag span {
      font-size: 18px !important;
      line-height: 24px;
    }
  }
}
// @media screen and (min-width: 1440px) and (max-width: 2560px) {
//   .text {
//     font-size: 0.972222vw !important;
//     line-height: 1.52778vw;

//     .tag span {
//       font-size: 0.972222vw !important;
//       line-height: 1.52778vw;
//     }
//   }
// }

// .video-desc-swiper {
// }
.video-info-desc {
  &.search {
    .tag {
      padding: unset !important;
    }
    .text,
    .tag span {
      font-size: 16px !important;
      line-height: 24px !important;
    }
  }
  .text {
    font-size: 18px;
    font-weight: 400;
    line-height: 26px;
    .tag {
      text-decoration: none;
      padding: 0 5px;
      span {
        font-weight: 500;
        color: var(--color-text-t1);
        font-size: 18px;
        line-height: 26px;
      }
      &:hover {
        span {
          color: #ff2c55;
        }
      }
    }
  }
}
</style>
