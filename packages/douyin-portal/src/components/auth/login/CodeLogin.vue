<script setup lang="ts">
import { ref, computed, onBeforeUnmount } from 'vue'
import apis from '@/api/apis'
import { userStore } from '@/stores/user'
import { Toast } from '@/components/ui'

const emit = defineEmits<{
  (e: 'success'): void
}>()

const store = userStore()

const phone = ref('')
const code = ref('')
const errorInfo = ref('')
const sending = ref(false)
const submitting = ref(false)
const countdown = ref(0)
let countdownTimer: ReturnType<typeof setInterval> | null = null

const phoneValid = computed(() => /^1[3-9]\d{9}$/.test(phone.value.trim()))
const codeValid = computed(() => /^\d{4,6}$/.test(code.value.trim()))
const canSendCode = computed(
  () => phoneValid.value && !sending.value && countdown.value <= 0
)
const canSubmit = computed(
  () => phoneValid.value && codeValid.value && !submitting.value
)
const sendCodeText = computed(() => {
  if (sending.value) return '发送中...'
  if (countdown.value > 0) return `${countdown.value}s 后重新获取`
  return '获取验证码'
})

const stopCountdown = () => {
  if (countdownTimer) {
    clearInterval(countdownTimer)
    countdownTimer = null
  }
}

const startCountdown = () => {
  stopCountdown()
  countdown.value = 60
  countdownTimer = setInterval(() => {
    countdown.value -= 1
    if (countdown.value <= 0) {
      countdown.value = 0
      stopCountdown()
    }
  }, 1000)
}

onBeforeUnmount(() => {
  stopCountdown()
})

/**
 * 提取接口返回的错误信息（兼容 { data: { error_code, description } } 与 { status_code, status_msg }）
 */
const extractErrorMessage = (res: any, fallback: string): string => {
  const data = res?.data ?? {}
  const errorCode = Number(data?.error_code ?? res?.status_code ?? 0)
  if (errorCode && errorCode !== 0) {
    return (
      data?.description ||
      data?.status_msg ||
      res?.status_msg ||
      `${fallback}（${errorCode}）`
    )
  }
  if (res?.error) return String(res.error)
  return ''
}

const handleSendCode = async () => {
  if (!canSendCode.value) return
  errorInfo.value = ''
  const mobile = phone.value.trim()
  if (!mobile) {
    errorInfo.value = '请输入手机号'
    return
  }
  if (!phoneValid.value) {
    errorInfo.value = '请输入正确的手机号'
    return
  }
  sending.value = true
  try {
    const res = await apis.sendPassportSmsCode(mobile)
    const message = extractErrorMessage(res, '验证码发送失败')
    if (message) {
      errorInfo.value = message
      return
    }
    startCountdown()
    Toast.success('验证码已发送，请注意查收短信')
  } catch (error) {
    console.error('发送验证码失败:', error)
    errorInfo.value = '验证码发送失败，请稍后重试'
  } finally {
    sending.value = false
  }
}

const handleLogin = async () => {
  if (submitting.value) return
  errorInfo.value = ''
  const mobile = phone.value.trim()
  const smsCode = code.value.trim()
  if (!phoneValid.value) {
    errorInfo.value = '请输入正确的手机号'
    return
  }
  if (!codeValid.value) {
    errorInfo.value = '请输入正确的验证码'
    return
  }
  submitting.value = true
  try {
    const res = await apis.passportSmsLogin(mobile, smsCode)
    const message = extractErrorMessage(res, '登录失败')
    if (message) {
      errorInfo.value = message
      return
    }
    const ok = await store.refreshLoginState()
    if (ok) {
      Toast.success('登录成功')
      emit('success')
    } else {
      errorInfo.value = '登录未生效，请稍后重试'
    }
  } catch (error) {
    console.error('验证码登录失败:', error)
    errorInfo.value = '登录失败，请稍后重试'
  } finally {
    submitting.value = false
  }
}
</script>
<template>
  <div class="code-login">
    <div class="code-login__field" :class="{ 'is-error': !!errorInfo }">
      <span class="code-login__area">
        <span class="code-login__prefix">+86</span>
        <svg
          class="code-login__arrow"
          xmlns="http://www.w3.org/2000/svg"
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            fill="currentColor"
            d="M7.4 9.4 12 14l4.6-4.6a.8.8 0 1 1 1.1 1.1l-5.1 5.1a.8.8 0 0 1-1.2 0L6.3 10.5a.8.8 0 0 1 1.1-1.1Z"
          />
        </svg>
      </span>
      <span class="code-login__divider" aria-hidden="true"></span>
      <input
        v-model="phone"
        class="code-login__input"
        type="tel"
        inputmode="numeric"
        maxlength="11"
        autocomplete="tel"
        placeholder="请输入手机号"
        @keyup.enter="handleLogin"
      />
    </div>

    <div class="code-login__field" :class="{ 'is-error': !!errorInfo }">
      <input
        v-model="code"
        class="code-login__input"
        type="text"
        inputmode="numeric"
        maxlength="6"
        autocomplete="one-time-code"
        placeholder="请输入验证码"
        @keyup.enter="handleLogin"
      />
      <button
        class="code-login__send"
        type="button"
        :disabled="!canSendCode"
        @click="handleSendCode"
      >
        {{ sendCodeText }}
      </button>
    </div>

    <p class="code-login__error">{{ errorInfo }}</p>

    <button
      class="code-login__submit"
      type="button"
      :disabled="!canSubmit"
      @click="handleLogin"
    >
      {{ submitting ? '登录中...' : '登录' }}
    </button>

    <p class="code-login__agreement">
      <span>登录即代表同意</span>
      <a
        target="_blank"
        rel="noopener noreferrer"
        href="https://www.douyin.com/agreements/?id=6773906068725565448"
        >用户协议</a
      >
      <span>和</span>
      <a
        target="_blank"
        rel="noopener noreferrer"
        href="https://www.douyin.com/agreements/?id=6773901168964798477"
        >隐私政策</a
      >
    </p>
  </div>
</template>

<style lang="scss" scoped>
.code-login {
  &__field {
    display: flex;
    align-items: center;
    box-sizing: border-box;
    height: 52px;
    padding: 0 12px;
    border-radius: 12px;
    background: rgb(248, 248, 249);
    transition: background-color 0.2s;

    &:focus-within {
      background: #f3f3f4;
    }

    &.is-error {
      background: rgba(254, 44, 85, 0.04);
    }

    & + & {
      margin-top: 16px;
    }
  }

  &__area {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: space-between;
    width: 69px;
  }

  &__prefix {
    color: rgb(22, 24, 35);
    font-size: 14px;
    line-height: 22px;
  }

  &__arrow {
    flex: none;
    color: rgba(22, 24, 35, 0.34);
  }

  &__divider {
    flex: none;
    width: 1px;
    height: 14px;
    margin: 0 12px 0 8px;
    background: rgba(22, 24, 35, 0.06);
  }

  &__input {
    flex: 1 1 auto;
    min-width: 0;
    height: 100%;
    padding: 0;
    border: none;
    outline: none;
    background: transparent;
    color: rgb(22, 24, 35);
    font-size: 14px;
    line-height: 22px;

    &::placeholder {
      color: rgba(22, 24, 35, 0.34);
    }
  }

  &__send {
    flex: none;
    margin-left: 8px;
    padding: 0;
    border: none;
    background: transparent;
    color: #fe2c55;
    font-size: 14px;
    line-height: 22px;
    white-space: nowrap;
    cursor: pointer;
    transition: color 0.2s;

    &:hover:not(:disabled) {
      color: #e6224b;
    }

    &:disabled {
      color: rgba(22, 24, 35, 0.34);
      cursor: default;
    }
  }

  &__error {
    height: 20px;
    margin: 8px 0 0;
    padding-left: 4px;
    color: #fe3824;
    font-size: 12px;
    line-height: 20px;
    letter-spacing: 0.4px;
  }

  &__submit {
    display: block;
    width: 100%;
    height: 48px;
    margin-top: 42px;
    padding: 0;
    border: none;
    border-radius: 12px;
    background: #fe2c55;
    color: #fff;
    font-size: 16px;
    font-weight: 400;
    line-height: 24px;
    text-align: center;
    cursor: pointer;
    outline: none;
    transition: background-color 0.2s;

    &:hover:not(:disabled) {
      background: #e6224b;
    }

    &:disabled {
      background: rgba(254, 44, 85, 0.34);
      cursor: default;
    }
  }

  &__agreement {
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 13px 0 0;
    color: rgba(22, 24, 35, 0.34);
    font-size: 12px;
    line-height: 14px;
    white-space: nowrap;

    a {
      margin: 0 4px;
      color: inherit;
      text-decoration: none;
      transition: color 0.2s;

      &:hover {
        color: rgba(22, 24, 35, 0.6);
      }
    }
  }
}
</style>