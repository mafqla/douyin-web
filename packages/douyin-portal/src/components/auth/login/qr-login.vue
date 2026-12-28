<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'
import apis from '@/api/apis'
import { userStore } from '@/stores/user'
import { Toast } from '@/components/ui'

type QrStatus = 'loading' | 'ready' | 'scaned' | 'confirmed' | 'expired' | 'error'

const emit = defineEmits<{
  (e: 'success'): void
}>()

const store = userStore()

const status = ref<QrStatus>('loading')
const qrDataUrl = ref('')
const errorMessage = ref('')
const helpVisible = ref(false)

let token = ''
let pollTimer: ReturnType<typeof setInterval> | null = null
let polling = false
let disposed = false

const POLL_INTERVAL = 2000

const stopPolling = () => {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
}

const startPolling = () => {
  stopPolling()
  pollTimer = setInterval(checkStatus, POLL_INTERVAL)
}

const fetchQrcode = async () => {
  stopPolling()
  status.value = 'loading'
  errorMessage.value = ''
  qrDataUrl.value = ''
  token = ''
  try {
    const res = await apis.getPassportQrcode()
    if (disposed) return
    const data = res?.data
    const errorCode = Number(data?.error_code ?? 0)
    if (!data?.qrcode || !data?.token) {
      throw new Error(res?.error || data?.description || '获取二维码失败')
    }
    if (errorCode !== 0) {
      throw new Error(data?.description || `获取二维码失败（${errorCode}）`)
    }
    qrDataUrl.value = data.qrcode.startsWith('data:')
      ? data.qrcode
      : `data:image/png;base64,${data.qrcode}`
    token = data.token
    status.value = 'ready'
    startPolling()
  } catch (error) {
    if (disposed) return
    console.error('获取登录二维码失败:', error)
    errorMessage.value =
      error instanceof Error && error.message
        ? error.message
        : '获取二维码失败，请点击重试'
    status.value = 'error'
  }
}

const checkStatus = async () => {
  if (!token || polling || disposed) return
  polling = true
  try {
    const res = await apis.checkPassportQrconnect(token)
    if (disposed) return
    const data = res?.data ?? {}
    const errorCode = Number(data.error_code ?? 0)
    if (errorCode !== 0) {
      stopPolling()
      status.value = 'error'
      // 4031 为抖音上游风控拦截，无法继续轮询
      errorMessage.value =
        errorCode === 4031
          ? '当前环境触发抖音安全校验，请点击重试或使用验证码登录'
          : data.description || `扫码状态查询失败（${errorCode}）`
      return
    }
    const qrStatus = String(data.status ?? '').toLowerCase()
    if (qrStatus === 'confirmed') {
      stopPolling()
      status.value = 'confirmed'
      const ok = await store.refreshLoginState()
      if (disposed) return
      if (ok) {
        Toast.success('登录成功')
        emit('success')
      } else {
        status.value = 'error'
        errorMessage.value = '登录未生效，请点击重试'
      }
    } else if (qrStatus === 'scaned' || qrStatus === 'scanned') {
      if (status.value === 'ready') status.value = 'scaned'
    } else if (qrStatus === 'expired') {
      stopPolling()
      status.value = 'expired'
    }
  } catch (error) {
    // 网络波动时继续轮询，不打断登录流程
    console.error('轮询扫码状态失败:', error)
  } finally {
    polling = false
  }
}

onMounted(() => {
  fetchQrcode()
})

onBeforeUnmount(() => {
  disposed = true
  stopPolling()
})
</script>
<template>
  <div class="qr-login">
    <div class="qr-login__box">
      <img
        v-if="qrDataUrl"
        class="qr-login__img"
        :class="{ 'is-blur': status !== 'ready' }"
        :src="qrDataUrl"
        alt="抖音登录二维码"
      />

      <span
        v-if="qrDataUrl && status === 'ready'"
        class="qr-login__logo"
        aria-hidden="true"
      >
        <img src="../../../assets/icons/smalldouyin.svg" alt="" />
      </span>

      <div
        v-if="status === 'loading'"
        class="qr-login__mask qr-login__mask--loading"
      >
        <span class="qr-login__spinner"></span>
        <p>二维码加载中...</p>
      </div>

      <div v-else-if="status === 'scaned'" class="qr-login__mask">
        <svg class="qr-login__icon" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="10" fill="#fe2c55" />
          <path
            d="M7.5 12.2 10.6 15.3 16.6 9.3"
            fill="none"
            stroke="#fff"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
        <p>扫码成功</p>
        <p class="qr-login__sub">请在手机上确认登录</p>
      </div>

      <div v-else-if="status === 'confirmed'" class="qr-login__mask">
        <svg class="qr-login__icon" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="10" fill="#fe2c55" />
          <path
            d="M7.5 12.2 10.6 15.3 16.6 9.3"
            fill="none"
            stroke="#fff"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
        <p>登录成功</p>
      </div>

      <div
        v-else-if="status === 'expired'"
        class="qr-login__mask qr-login__mask--action"
        @click="fetchQrcode"
      >
        <p>二维码已过期</p>
        <p class="qr-login__sub">点击刷新</p>
      </div>

      <div
        v-else-if="status === 'error'"
        class="qr-login__mask qr-login__mask--action"
        @click="fetchQrcode"
      >
        <p>{{ qrDataUrl ? '扫码登录暂不可用' : '二维码加载失败' }}</p>
        <p v-if="errorMessage" class="qr-login__error">{{ errorMessage }}</p>
        <p class="qr-login__sub">点击重试</p>
      </div>
    </div>

    <p class="qr-login__desc">
      <span>打开</span>
      <span class="qr-login__app">「抖音APP」</span>
      <span>点击左上角</span>
      <svg
        class="qr-login__menu-icon"
        xmlns="http://www.w3.org/2000/svg"
        width="17"
        height="16"
        viewBox="0 0 17 16"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="8.5" cy="8" r="8" fill="#fff"></circle>
        <circle
          cx="8.5"
          cy="8"
          r="7.5"
          stroke="#161823"
          stroke-opacity="0.06"
        ></circle>
        <path
          d="M4.75 5.49998C4.75 5.26986 4.93655 5.08331 5.16667 5.08331H11.8333C12.0635 5.08331 12.25 5.26986 12.25 5.49998C12.25 5.7301 12.0635 5.91665 11.8333 5.91665H5.16667C4.93655 5.91665 4.75 5.7301 4.75 5.49998Z"
          fill="#161823"
          fill-opacity="0.75"
        ></path>
        <path
          d="M4.75 7.99998C4.75 7.76986 4.93655 7.58331 5.16667 7.58331H11.8333C12.0635 7.58331 12.25 7.76986 12.25 7.99998C12.25 8.2301 12.0635 8.41665 11.8333 8.41665H5.16667C4.93655 8.41665 4.75 8.2301 4.75 7.99998Z"
          fill="#161823"
          fill-opacity="0.75"
        ></path>
        <path
          d="M5.16667 10.0833C4.93655 10.0833 4.75 10.2699 4.75 10.5C4.75 10.7301 4.93655 10.9166 5.16667 10.9166H8.91667C9.14679 10.9166 9.33333 10.7301 9.33333 10.5C9.33333 10.2699 9.14679 10.0833 8.91667 10.0833H5.16667Z"
          fill="#161823"
          fill-opacity="0.75"
        ></path>
      </svg>
      <span>扫一扫</span>
    </p>

    <div
      class="qr-login__help"
      @mouseenter="helpVisible = true"
      @mouseleave="helpVisible = false"
    >
      <button
        class="qr-login__help-btn"
        type="button"
        :aria-expanded="helpVisible"
        @click="helpVisible = !helpVisible"
      >
        如何扫码
      </button>
      <div v-show="helpVisible" class="qr-login__help-popover" role="tooltip">
        <p class="qr-login__help-title">如何扫码登录</p>
        <p>1. 打开「抖音APP」，点击首页左上角菜单图标</p>
        <p>2. 选择「扫一扫」，扫描上方二维码</p>
        <p>3. 在手机上确认登录</p>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.qr-login {
  display: flex;
  flex-direction: column;
  align-items: center;

  &__box {
    position: relative;
    box-sizing: border-box;
    width: 180px;
    height: 180px;
    border: 1px solid #f0f0f0;
    border-radius: 12px;
    overflow: hidden;
    background: #fff;
  }

  &__img {
    display: block;
    width: 100%;
    height: 100%;
    border-radius: 11px;
    transition: filter 0.2s;

    &.is-blur {
      filter: blur(4px);
    }
  }

  &__logo {
    position: absolute;
    top: 50%;
    left: 50%;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    border: 1px solid #fff;
    border-radius: 8px;
    background: #111;
    transform: translate(-50%, -50%);
    pointer-events: none;

    img {
      display: block;
      width: 24px;
      height: 27px;
    }
  }

  &__mask {
    position: absolute;
    inset: 0;
    z-index: 2;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    padding: 12px;
    box-sizing: border-box;
    background: rgba(255, 255, 255, 0.9);
    color: #161823;
    font-size: 14px;
    font-weight: 500;
    text-align: center;

    p {
      margin: 0;
    }

    &--loading {
      gap: 10px;
      color: rgba(22, 24, 35, 0.6);
      font-weight: 400;
    }

    &--action {
      background: rgba(255, 255, 255, 0.94);
      cursor: pointer;

      &:hover .qr-login__sub {
        color: #fe2c55;
      }
    }
  }

  &__icon {
    width: 36px;
    height: 36px;
    margin-bottom: 4px;
  }

  &__sub {
    color: rgba(22, 24, 35, 0.6);
    font-size: 12px;
    font-weight: 400;
    transition: color 0.2s;
  }

  &__error {
    color: #fe2c55;
    font-size: 12px;
    font-weight: 400;
    line-height: 16px;
    word-break: break-word;
  }

  &__spinner {
    width: 24px;
    height: 24px;
    border: 2px solid #f2f2f4;
    border-top-color: #fe2c55;
    border-radius: 50%;
    animation: qr-login-spin 0.9s linear infinite;
  }

  &__desc {
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 24px 0 0;
    color: rgba(22, 24, 35, 0.34);
    font-size: 14px;
    line-height: 20px;
    white-space: nowrap;
    user-select: none;
  }

  &__app {
    color: rgb(254, 44, 85);
  }

  &__menu-icon {
    flex: none;
    margin: 0 2px;
  }

  &__help {
    position: relative;
    margin-top: 26px;
  }

  &__help-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 31px;
    padding: 4px 14px;
    border: 1px solid rgba(22, 24, 35, 0.06);
    border-radius: 50px;
    background: transparent;
    color: rgba(22, 24, 35, 0.75);
    font-size: 12px;
    line-height: 22px;
    cursor: pointer;
    transition: background-color 0.2s;

    &:hover {
      background: rgba(22, 24, 35, 0.03);
    }
  }

  &__help-popover {
    position: absolute;
    bottom: calc(100% + 10px);
    left: 50%;
    z-index: 10;
    box-sizing: border-box;
    width: 228px;
    padding: 12px 14px;
    border-radius: 12px;
    background: #fff;
    box-shadow: 0 4px 24px rgba(0, 0, 0, 0.14);
    color: rgba(22, 24, 35, 0.75);
    font-size: 12px;
    line-height: 18px;
    text-align: left;
    transform: translateX(-50%);

    p {
      margin: 0;

      & + p {
        margin-top: 4px;
      }
    }

    &::after {
      position: absolute;
      bottom: -5px;
      left: 50%;
      width: 10px;
      height: 10px;
      background: #fff;
      content: '';
      transform: translateX(-50%) rotate(45deg);
    }
  }

  &__help-title {
    margin-bottom: 6px !important;
    color: #161823;
    font-size: 13px;
    font-weight: 500;
  }
}

@keyframes qr-login-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>