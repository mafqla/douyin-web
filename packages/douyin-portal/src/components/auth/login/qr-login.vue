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
        <p class="qr-login__sub">点击重试</p>
      </div>
    </div>

    <p v-if="status === 'error' && errorMessage" class="qr-login__error">
      {{ errorMessage }}
    </p>

    <p class="qr-login__desc">
      打开<span class="qr-login__app">「抖音APP」</span>扫一扫登录
    </p>
  </div>
</template>

<style lang="scss" scoped>
.qr-login {
  display: flex;
  flex-direction: column;
  align-items: center;

  &__box {
    position: relative;
    width: 184px;
    height: 184px;
    border: 1px solid #f2f2f4;
    border-radius: 8px;
    overflow: hidden;
    background: #fff;
  }

  &__img {
    display: block;
    width: 100%;
    height: 100%;
    border-radius: 8px;
    transition: filter 0.2s;

    &.is-blur {
      filter: blur(4px);
    }
  }

  &__mask {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    background: rgba(255, 255, 255, 0.88);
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
      background: rgba(255, 255, 255, 0.92);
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

  &__spinner {
    width: 24px;
    height: 24px;
    border: 2px solid #f2f2f4;
    border-top-color: #fe2c55;
    border-radius: 50%;
    animation: qr-login-spin 0.9s linear infinite;
  }

  &__error {
    margin: 12px 0 0;
    color: #fe2c55;
    font-size: 12px;
    line-height: 18px;
    text-align: center;
  }

  &__desc {
    margin: 20px 0 0;
    color: rgba(22, 24, 35, 0.75);
    font-size: 13px;
    line-height: 20px;
    letter-spacing: 0.4px;
    user-select: none;
  }

  &__app {
    color: #fe2c55;
  }
}

@keyframes qr-login-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>