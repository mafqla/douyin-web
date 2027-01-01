<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'
import apis from '@/api/apis'
import { userStore } from '@/stores/user'
import { Toast } from '@/components/ui'

type QrStatus = 'loading' | 'ready' | 'scaned' | 'confirmed' | 'expired' | 'error'

/** 取二维码的超时：后端要现取上游二维码，给足 10s */
const QR_REQUEST_TIMEOUT = 10000
/** 轮询间隔 */
const POLL_INTERVAL = 2000
/** 单次状态查询超时：请求挂住必须能超时返回，否则轮询会永久卡死 */
const POLL_TIMEOUT = 8000
/** 连续失败时的退避上限 */
const POLL_BACKOFF_MAX = 8000
/** 连续失败达到该次数才判定不可用；在此之前保留二维码继续重试 */
const POLL_MAX_FAILURES = 30
/** 确认登录后等后端写入 Cookie，再拉登录态的重试次数 */
const CONFIRM_RETRIES = 5
/** 登录态重试间隔 */
const CONFIRM_RETRY_DELAY = 700
const DEFAULT_NEXT = 'https://www.douyin.com/'

const emit = defineEmits<{
  (e: 'success'): void
}>()

const store = userStore()

const status = ref<QrStatus>('loading')
const qrDataUrl = ref('')
const errorMessage = ref('')
const helpVisible = ref(false)

let token = ''
let pollTimer: ReturnType<typeof setTimeout> | null = null
let expireTimer: ReturnType<typeof setTimeout> | null = null
let disposed = false
/** 每次重新取码自增，用来丢弃上一轮残留的轮询响应 */
let pollSeq = 0
/** 连续失败次数 */
let failures = 0

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

const stopPolling = () => {
  if (pollTimer) {
    clearTimeout(pollTimer)
    pollTimer = null
  }
}

const stopExpireTimer = () => {
  if (expireTimer) {
    clearTimeout(expireTimer)
    expireTimer = null
  }
}

/** 兼容秒级时间戳 / 毫秒时间戳 / 剩余秒数三种写法 */
const parseExpireAt = (raw: unknown): number => {
  const value = Number(raw ?? 0)
  if (!Number.isFinite(value) || value <= 0) return 0
  if (value > 1e12) return value
  if (value > 1e9) return value * 1000
  return Date.now() + value * 1000
}

/**
 * 根据接口返回的 expire_time 在本地兜底过期：
 * 即使轮询没及时拿到 expired 状态，也会在二维码失效时切换到「二维码失效」遮罩
 */
const scheduleExpire = (raw: unknown) => {
  stopExpireTimer()
  const expireAt = parseExpireAt(raw)
  if (!expireAt) return
  const delay = expireAt - Date.now()
  if (delay <= 0) {
    // 时钟偏差保护：只有确实已经过期才直接切到失效态
    if (delay > -24 * 60 * 60 * 1000) {
      stopPolling()
      status.value = 'expired'
    }
    return
  }
  expireTimer = setTimeout(() => {
    if (disposed) return
    if (status.value === 'ready' || status.value === 'scaned') {
      stopPolling()
      status.value = 'expired'
    }
  }, delay + 500)
}

/** 自调度轮询：上一次请求真正结束后才排下一次，单个请求挂住也不会让轮询停摆 */
const schedulePoll = (delay: number) => {
  stopPolling()
  if (disposed || !token) return
  pollTimer = setTimeout(() => {
    void pollOnce()
  }, Math.max(0, Math.min(delay, POLL_BACKOFF_MAX)))
}

/** 兼容上游把业务字段包在 data.data 里的情况 */
const pickPayload = (res: unknown): Record<string, unknown> => {
  const body = (res ?? {}) as Record<string, unknown>
  const data = body.data
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const inner = (data as Record<string, unknown>).data
    if (inner && typeof inner === 'object' && !Array.isArray(inner)) {
      return inner as Record<string, unknown>
    }
    return data as Record<string, unknown>
  }
  return body
}

/** 扫码状态归一：同时兼容字符串与数字两种取值 */
const normalizeStatus = (raw: unknown): QrStatus | '' => {
  const value = String(raw ?? '')
    .trim()
    .toLowerCase()
  if (!value) return ''
  if (['confirmed', 'confirm', 'success', '3'].includes(value)) return 'confirmed'
  if (['scaned', 'scanned', '2'].includes(value)) return 'scaned'
  if (['expired', 'expire', 'timeout', 'canceled', 'refused', '4'].includes(value)) {
    return 'expired'
  }
  if (['new', '1'].includes(value)) return 'ready'
  return ''
}

/** 扫码确认后拉一次登录态；后端落 Cookie 有延迟，允许小幅重试 */
const confirmLogin = async () => {
  status.value = 'confirmed'
  for (let i = 0; i <= CONFIRM_RETRIES; i += 1) {
    const ok = await store.refreshLoginState()
    if (disposed) return
    if (ok) {
      Toast.success('登录成功')
      emit('success')
      return
    }
    if (i < CONFIRM_RETRIES) await wait(CONFIRM_RETRY_DELAY)
  }
  status.value = 'error'
  errorMessage.value = '登录未生效，请点击重试'
}

/**
 * 轮询失败处理：先退避重试（网络抖动/风控拦截过后能自愈），
 * 连续失败达到阈值才切到错误态，避免一次异常就让轮询彻底失效
 */
const handlePollFailure = (errorCode: number, description: string) => {
  failures += 1
  if (failures >= POLL_MAX_FAILURES) {
    stopPolling()
    stopExpireTimer()
    status.value = 'error'
    errorMessage.value =
      errorCode === 4031
        ? '当前环境触发抖音安全校验，请点击重试或使用验证码登录'
        : description || `扫码状态查询失败（${errorCode || '网络异常'}）`
    return
  }
  schedulePoll(POLL_INTERVAL * failures)
}

const pollOnce = async () => {
  pollTimer = null
  if (disposed || !token) return
  const seq = pollSeq
  const currentToken = token
  try {
    const res = await apis.checkPassportQrconnect(currentToken, DEFAULT_NEXT, {
      timeout: POLL_TIMEOUT
    })
    // 重新取过码就不再处理上一轮的响应
    if (disposed || seq !== pollSeq) return
    const data = pickPayload(res)
    const errorCode = Number(data.error_code ?? 0)
    const description = String(data.description ?? '')
    if (errorCode !== 0) {
      handlePollFailure(errorCode, description)
      return
    }
    failures = 0
    const nextStatus = normalizeStatus(data.status)
    if (nextStatus === 'confirmed') {
      stopPolling()
      stopExpireTimer()
      await confirmLogin()
      return
    }
    if (nextStatus === 'expired') {
      stopPolling()
      stopExpireTimer()
      status.value = 'expired'
      return
    }
    if (nextStatus === 'scaned') {
      if (status.value !== 'scaned') status.value = 'scaned'
    } else if (status.value === 'scaned') {
      // 手机上取消确认后会回到未扫码状态
      status.value = 'ready'
    }
    schedulePoll(POLL_INTERVAL)
  } catch (error) {
    if (disposed || seq !== pollSeq) return
    console.error('轮询扫码状态失败:', error)
    handlePollFailure(0, '')
  }
}

const fetchQrcode = async () => {
  stopPolling()
  stopExpireTimer()
  pollSeq += 1
  failures = 0
  status.value = 'loading'
  errorMessage.value = ''
  qrDataUrl.value = ''
  token = ''
  try {
    const res = await apis.getPassportQrcode(DEFAULT_NEXT, {
      timeout: QR_REQUEST_TIMEOUT
    })
    if (disposed) return
    const data = pickPayload(res)
    const errorCode = Number(data.error_code ?? 0)
    if (!data.qrcode || !data.token) {
      throw new Error(
        String((res as { error?: string })?.error ?? data.description ?? '获取二维码失败')
      )
    }
    if (errorCode !== 0) {
      throw new Error(String(data.description ?? `获取二维码失败（${errorCode}）`))
    }
    // 抖音网页版当前登录二维码本身就会返回 is_frontier=true（身份验证流程），属于正常登录码，不能拦截
    const qrcode = String(data.qrcode)
    qrDataUrl.value = qrcode.startsWith('data:') ? qrcode : `data:image/png;base64,${qrcode}`
    token = String(data.token)
    status.value = 'ready'
    scheduleExpire(data.expire_time)
    schedulePoll(0)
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

/** 页面切到后台时继续保留轮询（浏览器最多节流定时器），回到前台立即补一次，
 *  避免切到手机或其他窗口确认登录时轮询被停掉。 */
const onVisibilityChange = () => {
  if (disposed) return
  if (!document.hidden && token && (status.value === 'ready' || status.value === 'scaned')) {
    schedulePoll(0)
  }
}

onMounted(() => {
  document.addEventListener('visibilitychange', onVisibilityChange)
  void fetchQrcode()
})

onBeforeUnmount(() => {
  disposed = true
  stopPolling()
  stopExpireTimer()
  document.removeEventListener('visibilitychange', onVisibilityChange)
})
</script>
<template>
  <div class="qr-login">
    <div class="qr-login__box">
      <img
        v-if="qrDataUrl"
        class="qr-login__img"
        :class="{
          'is-blur': status !== 'ready',
          'is-expired': status === 'expired'
        }"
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
        class="qr-login__mask qr-login__mask--expired"
        role="button"
        aria-label="二维码失效，点击刷新"
        @click="fetchQrcode"
      >
        <span class="qr-login__refresh" aria-hidden="true">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
          >
            <path
              d="M4.5 12a7.5 7.5 0 0 1 12.8-5.3L20 9.5"
              stroke="currentColor"
              stroke-width="2.1"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
            <path
              d="M20 4.5v5h-5"
              stroke="currentColor"
              stroke-width="2.1"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
            <path
              d="M19.5 12a7.5 7.5 0 0 1-12.8 5.3L4 14.5"
              stroke="currentColor"
              stroke-width="2.1"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
            <path
              d="M4 19.5v-5h5"
              stroke="currentColor"
              stroke-width="2.1"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </span>
        <p class="qr-login__mask-title">二维码失效</p>
        <p class="qr-login__mask-action">点击刷新</p>
      </div>

      <div
        v-else-if="status === 'error'"
        class="qr-login__mask qr-login__mask--action qr-login__mask--error"
        role="button"
        :aria-label="
          qrDataUrl ? '扫码登录暂不可用，点击重试' : '二维码加载失败，点击重试'
        "
        @click="fetchQrcode"
      >
        <span class="qr-login__refresh" aria-hidden="true">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
          >
            <path
              d="M4.5 12a7.5 7.5 0 0 1 12.8-5.3L20 9.5"
              stroke="currentColor"
              stroke-width="2.1"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
            <path
              d="M20 4.5v5h-5"
              stroke="currentColor"
              stroke-width="2.1"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
            <path
              d="M19.5 12a7.5 7.5 0 0 1-12.8 5.3L4 14.5"
              stroke="currentColor"
              stroke-width="2.1"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
            <path
              d="M4 19.5v-5h5"
              stroke="currentColor"
              stroke-width="2.1"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </span>
        <p class="qr-login__mask-title">
          {{ qrDataUrl ? '扫码登录暂不可用' : '二维码加载失败' }}
        </p>
        <p v-if="errorMessage" class="qr-login__error">{{ errorMessage }}</p>
        <p class="qr-login__mask-action">点击重试</p>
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

    &.is-expired {
      opacity: 0.55;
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
    }

    &--expired {
      justify-content: flex-start;
      padding-top: 72px;
      background: rgba(255, 255, 255, 0.72);
      cursor: pointer;

      .qr-login__mask-title {
        margin-top: 10px;
      }

      &:hover .qr-login__mask-action {
        opacity: 0.7;
      }
    }

    &--error {
      justify-content: center;
      gap: 4px;
      padding: 10px;
      background: rgba(255, 255, 255, 0.9);

      .qr-login__refresh {
        margin-bottom: 4px;
      }
    }
  }

  &__refresh {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    background: rgb(75, 77, 82);
    color: #fff;
  }

  &__mask-title {
    color: #161823;
    font-size: 14px;
    font-weight: 500;
    line-height: 20px;
  }

  &__mask-action {
    color: #161823;
    font-size: 14px;
    font-weight: 600;
    line-height: 20px;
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