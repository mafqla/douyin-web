<script setup lang="ts">
import { ref, computed } from 'vue'

const phone = ref('')
const password = ref('')
const showPassword = ref(false)
const errorInfo = ref('')

const phoneValid = computed(() => /^1[3-9]\d{9}$/.test(phone.value.trim()))
const passwordValid = computed(() => password.value.length > 0)
const canSubmit = computed(() => phoneValid.value && passwordValid.value)

const handleLogin = () => {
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
  if (!passwordValid.value) {
    errorInfo.value = '请输入密码'
    return
  }
  // 后端暂未提供密码登录接口，这里给出明确提示而不是伪造登录成功
  errorInfo.value = '当前服务暂未接入密码登录，请使用验证码登录'
}
</script>
<template>
  <div class="password-login">
    <div class="password-login__field" :class="{ 'is-error': !!errorInfo }">
      <span class="password-login__area">
        <span class="password-login__prefix">+86</span>
        <svg
          class="password-login__arrow"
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
      <span class="password-login__divider" aria-hidden="true"></span>
      <input
        v-model="phone"
        class="password-login__input"
        type="tel"
        inputmode="numeric"
        maxlength="11"
        autocomplete="tel"
        placeholder="请输入手机号"
        @keyup.enter="handleLogin"
      />
    </div>

    <div class="password-login__field" :class="{ 'is-error': !!errorInfo }">
      <button
        class="password-login__eye"
        type="button"
        :aria-label="showPassword ? '隐藏密码' : '显示密码'"
        @click="showPassword = !showPassword"
      >
        <svg
          v-if="showPassword"
          xmlns="http://www.w3.org/2000/svg"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.6" />
        </svg>
        <svg
          v-else
          xmlns="http://www.w3.org/2000/svg"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M3.6 8.6C5.3 10.9 8.4 12.3 12 12.3s6.7-1.4 8.4-3.7"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
          />
          <path
            d="M5.8 11.5 4.5 13.5M12 12.3v2.3M18.2 11.5l1.3 2"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
          />
        </svg>
      </button>
      <input
        v-model="password"
        class="password-login__input"
        :type="showPassword ? 'text' : 'password'"
        maxlength="32"
        autocomplete="current-password"
        placeholder="请输入密码"
        @keyup.enter="handleLogin"
      />
    </div>

    <p class="password-login__error">{{ errorInfo }}</p>

    <button
      class="password-login__submit"
      type="button"
      :disabled="!canSubmit"
      @click="handleLogin"
    >
      登录
    </button>

    <p class="password-login__agreement">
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
.password-login {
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

  &__eye {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    margin-right: 8px;
    padding: 0;
    border: none;
    background: transparent;
    color: rgba(22, 24, 35, 0.6);
    cursor: pointer;
    transition: color 0.2s;

    &:hover {
      color: rgba(22, 24, 35, 0.85);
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