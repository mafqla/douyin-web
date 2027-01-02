<script setup lang="ts">
import { type CSSProperties } from 'vue'

type layoutEnum = 'vertical' | 'horizontal'
type variantEnum = 'page' | 'inline'

type imageEnum =
  | 'unfollow-image'
  | 'emptyList-image'
  | 'commentTmptyList-image'
  | 'emptySearch-image'
  | 'noLogin-image'
  | 'notFound-image'
  | 'noNetwork-image'
  | 'serverError-image'

interface EmptyProps {
  title?: string
  description?: string
  image?: imageEnum
  imageStyle?: CSSProperties
  layout?: layoutEnum
  variant?: variantEnum
  showRetry?: boolean
  retryText?: string
  showHome?: boolean
  homeText?: string
  show: boolean // true 时展示默认插槽内容，false 时展示错误页
  //自定义style
  style?: CSSProperties
}

withDefaults(defineProps<EmptyProps>(), {
  variant: 'page',
  showRetry: false,
  retryText: '重新加载',
  showHome: false,
  homeText: '返回首页'
})
defineOptions({
  name: 'error-page'
})
const emit = defineEmits<{
  (e: 'retry'): void
  (e: 'home'): void
}>()
defineSlots<{
  // 默认插槽
  default(): any
  // loading 插槽
  actionBtns(): any
}>()
</script>

<template>
  <div
    class="error-page"
    :class="[variant, layout || 'vertical']"
    v-if="!show"
    :style="style"
  >
    <div :class="['container', layout || 'vertical']">
      <div class="error-content" aria-label="Error Message">
        <div class="icon-placeholder">
          <div class="error-icon" :style="imageStyle" :class="image"></div>
        </div>
        <div v-if="title" class="error-message">
          {{ title }}
        </div>
        <div v-if="description" class="additional-info">
          {{ description }}
        </div>
        <div
          v-if="$slots.actionBtns || showRetry || showHome"
          class="action-buttons"
        >
          <slot name="actionBtns">
            <button
              v-if="showHome"
              type="button"
              class="error-action-btn secondary"
              @click="emit('home')"
            >
              {{ homeText }}
            </button>
            <button
              v-if="showRetry"
              type="button"
              class="error-action-btn primary"
              @click="emit('retry')"
            >
              {{ retryText }}
            </button>
          </slot>
        </div>
      </div>
    </div>
  </div>
  <slot name="default" v-if="show" />
</template>

<style lang="scss" scoped>
.error-page {
  height: 100%;
  width: 100%;
  background-color: var(--color-bg-b0);
  background-position: top;
  background-size: cover;
  flex-direction: column;
  align-items: stretch;
  display: flex;
  position: relative;
  overflow: hidden;
  &:before {
    content: '';
    height: 300px;
    width: 100vw;
    pointer-events: none;
    background-image: url(//lf-douyin-pc-web.douyinstatic.com/obj/douyin-pc-web/ies/douyin_web/media/personal_light.26636f02e04ac5a3.png);
    background-position: 0 0;
    background-repeat: no-repeat;
    background-size: 100% 140%;
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
  }

  &.inline {
    min-height: 360px;
    background-color: transparent;
    &:before {
      display: none;
    }
  }
}
html[dark] .error-page::before {
  background-image: url(//lf-douyin-pc-web.douyinstatic.com/obj/douyin-pc-web/ies/douyin_web/media/personal_dark.c51f24015d4c942c.png);
}
.container {
  width: 100%;
  height: 100%;
  flex-direction: column;
  display: flex;

  &.horizontal {
    flex-direction: row;
  }
}

.error-content {
  min-height: 100%;
  width: 100%;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  display: flex;
  position: relative;
  padding: 24px;
  box-sizing: border-box;

  .icon-placeholder {
    margin-bottom: 27px;
    position: relative;

    .error-icon {
      width: 240px;
      height: 160px;
      background-size: 100% 100%;

      &.unfollow-image {
        background-image: var(--unfollow-image);
      }
      &.emptyList-image {
        background-image: var(--emptyList-image);
      }
      &.commentTmptyList-image {
        background-image: var(--commentTmptyList-image);
      }
      &.emptySearch-image {
        background-image: var(--emptySearch-image);
      }
      &.noLogin-image {
        background-image: var(--noLogin-image);
      }
      &.notFound-image {
        background-image: var(--notFound-image);
      }
      &.noNetwork-image {
        background-image: var(--noNetwork-image);
      }
      &.serverError-image {
        background-image: var(--serverError-image);
      }
    }
  }

  .error-message {
    color: var(--color-text-t1);
    margin-bottom: 8px;
    font-size: 18px;
    font-weight: 500;
    line-height: 26px;
    text-align: center;
  }

  .additional-info {
    color: var(--color-text-t3);
    margin-bottom: 8px;
    font-size: 14px;
    line-height: 22px;
    text-align: center;
    max-width: 420px;
  }

  .action-buttons {
    margin-top: 24px;
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 12px;
  }
}

.error-action-btn {
  min-width: 112px;
  height: 36px;
  padding: 0 20px;
  border-radius: 6px;
  font-size: 14px;
  line-height: 36px;
  font-family: inherit;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease,
    border-color 0.15s ease;

  &.primary {
    border: 0;
    background: var(--color-primary);
    color: #fff;

    &:hover {
      background: var(--color-primary-hover);
    }
  }

  &.secondary {
    border: 1px solid var(--color-line-l2);
    background: transparent;
    color: var(--color-text-t1);

    &:hover {
      background: var(--color-fill-hover);
    }
  }
}
</style>
