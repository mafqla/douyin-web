<script setup lang="ts">
import { ref } from 'vue'
import qrLogin from './qr-login.vue'
import codeLogin from './code-login.vue'
import passwordLogin from './password-login.vue'

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'success'): void
}>()

const activeTab = ref<'code' | 'password'>('code')
</script>
<template>
  <div class="login-panel">
    <div class="login-panel__banner" aria-hidden="true"></div>

    <div class="login-panel__header">
      <h1 class="login-panel__title">登录后免费畅享高清视频</h1>
      <button
        class="login-panel__close"
        type="button"
        aria-label="关闭登录弹窗"
        @click="emit('close')"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="37"
          height="36"
          viewBox="0 0 37 36"
          fill="none"
          aria-hidden="true"
        >
          <path
            fill-rule="evenodd"
            clip-rule="evenodd"
            d="M12.7929 22.2426C12.4024 22.6331 12.4024 23.2663 12.7929 23.6568C13.1834 24.0474 13.8166 24.0474 14.2071 23.6568L18.5 19.3639L22.7929 23.6568C23.1834 24.0474 23.8166 24.0474 24.2071 23.6568C24.5976 23.2663 24.5976 22.6331 24.2071 22.2426L19.9142 17.9497L24.1066 13.7573C24.4971 13.3668 24.4971 12.7336 24.1066 12.3431C23.7161 11.9526 23.0829 11.9526 22.6924 12.3431L18.5 16.5355L14.3076 12.3431C13.9171 11.9526 13.2839 11.9526 12.8934 12.3431C12.5029 12.7336 12.5029 13.3668 12.8934 13.7573L17.0858 17.9497L12.7929 22.2426Z"
            fill="#161823"
            fill-opacity="0.6"
          />
        </svg>
      </button>
    </div>

    <div class="login-panel__body">
      <section class="login-panel__col login-panel__col--qr">
        <h2 class="login-panel__col-title">扫码登录</h2>
        <qr-login @success="emit('success')" />
      </section>

      <span class="login-panel__divider" aria-hidden="true"></span>

      <section class="login-panel__col login-panel__col--form">
        <div class="login-panel__tabs" role="tablist">
          <button
            class="login-panel__tab"
            :class="{ 'is-active': activeTab === 'code' }"
            type="button"
            role="tab"
            :aria-selected="activeTab === 'code'"
            @click="activeTab = 'code'"
          >
            验证码登录
          </button>
          <button
            class="login-panel__tab"
            :class="{ 'is-active': activeTab === 'password' }"
            type="button"
            role="tab"
            :aria-selected="activeTab === 'password'"
            @click="activeTab = 'password'"
          >
            密码登录
          </button>
        </div>

        <code-login v-show="activeTab === 'code'" @success="emit('success')" />
        <password-login v-show="activeTab === 'password'" />
      </section>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.login-panel {
  position: relative;
  box-sizing: border-box;
  width: 726px;
  max-width: calc(100vw - 32px);
  padding: 0 0 44px;
  border-radius: 24px;
  overflow: hidden;
  background: #fff;
  text-align: left;

  &__banner {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 86px;
    background: url('../../../assets/login-banner.png') center top / cover no-repeat;
    pointer-events: none;
  }

  &__header {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    height: 80px;
    padding: 10px;
  }

  &__title {
    margin: 0;
    color: #000;
    font-size: 24px;
    font-weight: 600;
    line-height: 32px;
    text-align: center;
  }

  &__close {
    position: absolute;
    top: 20px;
    right: 20px;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 37px;
    height: 36px;
    padding: 0;
    border: none;
    background: transparent;
    cursor: pointer;
    transition: opacity 0.2s;

    &:hover {
      opacity: 0.75;
    }
  }

  &__body {
    position: relative;
    z-index: 1;
    display: flex;
    justify-content: space-between;
    box-sizing: border-box;
    margin-top: 32px;
    padding: 0 56px;
  }

  &__col {
    flex: none;
    width: 253px;
    min-width: 0;
  }

  &__col-title {
    margin: 0 0 20px;
    color: rgb(22, 24, 35);
    font-size: 16px;
    font-weight: 400;
    line-height: 24px;
    text-align: center;
  }

  &__divider {
    flex: none;
    width: 1px;
    align-self: stretch;
    background: rgba(22, 24, 35, 0.08);
  }

  &__tabs {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 32px;
    height: 24px;
    margin-bottom: 26px;
  }

  &__tab {
    padding: 0;
    border: none;
    background: transparent;
    color: rgba(22, 24, 35, 0.34);
    font-size: 16px;
    font-weight: 400;
    line-height: 24px;
    white-space: nowrap;
    cursor: pointer;
    transition: color 0.2s;

    &:hover {
      color: rgba(22, 24, 35, 0.75);
    }

    &.is-active {
      color: rgb(22, 24, 35);
    }
  }

  @media screen and (max-width: 760px) {
    padding: 0 20px 28px;

    &__body {
      flex-direction: column;
      gap: 24px;
      margin-top: 24px;
      padding: 0 12px;
    }

    &__col {
      width: 100%;
    }

    &__divider {
      width: 100%;
      height: 1px;
      margin: 0;
    }
  }
}
</style>