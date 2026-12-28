<script setup lang="ts">
import qrLogin from './qr-login.vue'
import codeLogin from './code-login.vue'

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'success'): void
}>()
</script>
<template>
  <div class="login-panel">
    <button
      class="login-panel__close"
      type="button"
      aria-label="关闭登录弹窗"
      @click="emit('close')"
    >
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path
          fill="currentColor"
          d="M6.4 5.3 12 10.9l5.6-5.6a.8.8 0 1 1 1.1 1.1L13.1 12l5.6 5.6a.8.8 0 0 1-1.1 1.1L12 13.1l-5.6 5.6a.8.8 0 0 1-1.1-1.1L10.9 12 5.3 6.4a.8.8 0 0 1 1.1-1.1Z"
        />
      </svg>
    </button>

    <h1 class="login-panel__title">登录后免费畅享高清视频</h1>

    <div class="login-pannel__header-title-desc">
      <ul id="sub-title">
        <li id="comment">点赞评论随心发</li>
        <li id="live">直播间畅聊打赏</li>
        <li id="friend">朋友视频一键览</li>
      </ul>
    </div>

    <div class="login-panel__body">
      <section class="login-panel__col login-panel__col--qr">
        <h2 class="login-panel__col-title">扫码登录</h2>
        <qr-login @success="emit('success')" />
      </section>

      <span class="login-panel__divider" aria-hidden="true"></span>

      <section class="login-panel__col login-panel__col--code">
        <h2 class="login-panel__col-title">验证码登录</h2>
        <code-login @success="emit('success')" />
      </section>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.login-panel {
  position: relative;
  box-sizing: border-box;
  width: 712px;
  max-width: calc(100vw - 32px);
  padding: 36px 40px 40px;
  border-radius: 16px;
  overflow: hidden;
  text-align: left;

  &__close {
    position: absolute;
    top: 16px;
    right: 16px;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: rgba(22, 24, 35, 0.6);
    cursor: pointer;
    transition: background-color 0.2s, color 0.2s;

    &:hover {
      background: rgba(22, 24, 35, 0.06);
      color: #161823;
    }
  }

  &__title {
    margin: 0;
    color: #161823;
    font-size: 22px;
    font-weight: 500;
    line-height: 30px;
    text-align: center;
  }

  &__body {
    display: flex;
    align-items: stretch;
    margin-top: 12px;
  }

  &__col {
    flex: 1 1 0;
    min-width: 0;

    &--qr {
      padding: 0 36px 0 24px;
    }

    &--code {
      padding: 0 24px 0 36px;
    }
  }

  &__col-title {
    margin: 0 0 20px;
    color: #161823;
    font-size: 16px;
    font-weight: 500;
    line-height: 24px;
    text-align: center;
  }

  &__divider {
    display: block;
    width: 1px;
    background: rgba(22, 24, 35, 0.08);
    border-radius: 1px;
  }

  @media screen and (max-width: 640px) {
    padding: 32px 20px 28px;

    &__body {
      flex-direction: column;
      gap: 24px;
    }

    &__col--qr,
    &__col--code {
      padding: 0 12px;
    }

    &__divider {
      width: 100%;
      height: 1px;
    }
  }
}
</style>