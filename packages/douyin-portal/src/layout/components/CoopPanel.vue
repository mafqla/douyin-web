<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import apis from '@/api/apis'
import useTheme from '@/composables/useTheme'
import { settingStore } from '@/stores/setting'
import { useShortcutPanel } from '@/composables/useShortcutPanel'
import { Toast } from '@/components/ui/toast'
import SvgIcon from '@/components/base/SvgIcon.vue'
import aiSettingPreview from '@/assets/ai-setting-preview.svg'

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'mouseenter'): void
  (e: 'mouseleave'): void
  (e: 'dialog-open'): void
  (e: 'dialog-close'): void
}>()

const settings = settingStore()
const themeMode = computed(() => settings.theme)
const { switchTheme } = useTheme()
const { openShortcutPanel } = useShortcutPanel()

const landingModes = [
  { value: 1, label: '推荐频道' },
  { value: 2, label: '精选频道' },
  { value: 3, label: '关注频道' }
]
const storedLandingMode = Number(localStorage.getItem('landingMode'))
const landingMode = ref([1, 2, 3].includes(storedLandingMode) ? storedLandingMode : 1)
const landingLoading = ref(false)
const activeSubmenu = ref<'landing' | 'general' | null>(null)
let submenuTimer: ReturnType<typeof setTimeout> | null = null

const openSubmenu = (key: 'landing' | 'general') => {
  if (submenuTimer) {
    clearTimeout(submenuTimer)
    submenuTimer = null
  }
  activeSubmenu.value = key
}
const delayCloseSubmenu = () => {
  if (submenuTimer) clearTimeout(submenuTimer)
  submenuTimer = setTimeout(() => {
    activeSubmenu.value = null
    submenuTimer = null
  }, 120)
}

// 设置弹窗（与抖音网页端一致：680x640 居中弹窗，左侧当前设置项 + 右侧内容）
const settingsModalTab = ref<'ai' | 'privacy' | 'notification' | null>(null)
const settingsModalTitle = computed(() => {
  if (settingsModalTab.value === 'privacy') return '隐私设置'
  if (settingsModalTab.value === 'notification') return '通知设置'
  return 'AI设置'
})
const settingsModalTabOptions = computed(() => {
  if (settingsModalTab.value === 'privacy' || settingsModalTab.value === 'notification') {
    return [
      { key: 'privacy', label: '隐私设置', icon: 'setting-privacy' },
      { key: 'notification', label: '通知设置', icon: 'setting-notification' }
    ] as const
  }
  return [{ key: 'ai', label: 'AI设置', icon: '' }] as const
})
const switchSettingsTab = (key: 'ai' | 'privacy' | 'notification') => {
  settingsModalTab.value = key
}
const aiEntryClosed = ref<number>(
  (() => {
    const local = localStorage.getItem('aiEntryClose')
    return local === null ? 0 : Number(local) || 0
  })()
)
const aiDialogLoading = ref(false)
const aiSwitching = ref(false)

// 客服弹层
const showServiceDialog = ref(false)

// 隐私设置
const privacySettings = ref({
  showOnline: localStorage.getItem('privacy_show_online') !== '0',
  privateAccount: localStorage.getItem('privacy_private_account') === '1',
  hideLikes: localStorage.getItem('privacy_hide_likes') === '1'
})
const togglePrivacy = (key: 'showOnline' | 'privateAccount' | 'hideLikes') => {
  privacySettings.value[key] = !privacySettings.value[key]
  const storageKey = {
    showOnline: 'privacy_show_online',
    privateAccount: 'privacy_private_account',
    hideLikes: 'privacy_hide_likes'
  }[key]
  localStorage.setItem(storageKey, privacySettings.value[key] ? '1' : '0')
  Toast.success('设置成功')
}

// 通知设置
const notificationSettings = ref({
  message: localStorage.getItem('notice_message') !== '0',
  like: localStorage.getItem('notice_like') !== '0',
  comment: localStorage.getItem('notice_comment') !== '0',
  follow: localStorage.getItem('notice_follow') !== '0'
})
const toggleNotification = (key: 'message' | 'like' | 'comment' | 'follow') => {
  notificationSettings.value[key] = !notificationSettings.value[key]
  const storageKey = {
    message: 'notice_message',
    like: 'notice_like',
    comment: 'notice_comment',
    follow: 'notice_follow'
  }[key]
  localStorage.setItem(storageKey, notificationSettings.value[key] ? '1' : '0')
  Toast.success('设置成功')
}

const fetchLandingMode = async () => {
  try {
    const res: any = await apis.getUserLandingSettings()
    const raw = res?.set_info ?? res?.data?.set_info
    if (raw) {
      const info = typeof raw === 'string' ? JSON.parse(raw) : raw
      const mode = Number(info?.landing_mode)
      if ([1, 2, 3].includes(mode)) {
        landingMode.value = mode
        localStorage.setItem('landingMode', String(mode))
      }
    }
  } catch {
    // 未登录 / 接口异常时保持默认选中项
  }
}

const fetchAiEntry = async () => {
  try {
    const res: any = await apis.getUserSettings()
    const data = res?.data && typeof res.data === 'object' ? res.data : res
    if (data && data.ai_entry_closed !== undefined && data.ai_entry_closed !== null) {
      aiEntryClosed.value = Number(data.ai_entry_closed) || 0
      localStorage.setItem('aiEntryClose', String(aiEntryClosed.value))
    }
  } catch {
    // ignore
  }
}

const applyLandingMode = (mode: number, localFallback = false) => {
  landingMode.value = mode
  localStorage.setItem('landingMode', String(mode))
  window.dispatchEvent(
    new CustomEvent('dy-landing-mode-change', { detail: { mode } })
  )
  if (localFallback) {
    Toast.error('服务异常，已保存到本地')
  } else {
    Toast.success('设置成功')
  }
  emit('close')
}

const changeLandingMode = async (mode: number) => {
  if (landingLoading.value) return
  if (landingMode.value === mode) {
    localStorage.setItem('landingMode', String(mode))
    emit('close')
    return
  }
  landingLoading.value = true
  try {
    const res: any = await apis.setUserSettings('landing_mode', {
      landing_mode: mode
    })
    const code = res?.status_code
    if (code === undefined || code === 0) {
      applyLandingMode(mode)
    } else {
      // 接口明确返回错误时也保证前端可切换，并写入本地
      applyLandingMode(mode, true)
    }
  } catch {
    // 后端风控票据不可用等异常时降级为本地保存，避免点击无反应
    applyLandingMode(mode, true)
  } finally {
    landingLoading.value = false
  }
}

const markDialogOpen = () => {
  if (submenuTimer) {
    clearTimeout(submenuTimer)
    submenuTimer = null
  }
  activeSubmenu.value = null
  emit('dialog-open')
}
const markDialogClosed = () => {
  emit('dialog-close')
}

const openAiDialog = async () => {
  // 不能先 emit('close')，否则父组件卸载本组件会导致弹层立即消失
  settingsModalTab.value = 'ai'
  markDialogOpen()
  aiDialogLoading.value = true
  await fetchAiEntry()
  aiDialogLoading.value = false
}

const applyAiEntryState = (next: number, localFallback = false) => {
  aiEntryClosed.value = next
  localStorage.setItem('aiEntryClose', String(next))
  window.dispatchEvent(
    new CustomEvent('dy-ai-entry-change', { detail: { isClose: !!next } })
  )
  if (localFallback) {
    Toast.error('服务异常，已保存到本地')
  } else {
    Toast.success('设置成功')
  }
}

const toggleAiEntry = async () => {
  if (aiSwitching.value || aiDialogLoading.value) return
  const prev = aiEntryClosed.value
  // 网页端逻辑：Q 为 ai_entry_closed，切换时 0/1 取反，checked = !ai_entry_closed
  const next = prev ? 0 : 1
  aiSwitching.value = true
  try {
    const res: any = await apis.setUserSettings('ai_entry_closed', {
      ai_entry_closed: next
    })
    const code = res?.status_code
    if (code === undefined || code === 0) {
      applyAiEntryState(next)
    } else {
      applyAiEntryState(next, true)
    }
  } catch {
    applyAiEntryState(next, true)
  } finally {
    aiSwitching.value = false
  }
}

const closeSettingsModal = () => {
  settingsModalTab.value = null
  markDialogClosed()
}

const openShortcut = () => {
  emit('close')
  openShortcutPanel()
}

const openHelp = () => {
  emit('close')
  window.open('https://www.douyin.com/help', '_blank', 'noopener')
}

const openService = () => {
  showServiceDialog.value = true
  markDialogOpen()
}

const closeServiceDialog = () => {
  showServiceDialog.value = false
  markDialogClosed()
}

const goHelpCenter = () => {
  closeServiceDialog()
  window.open('https://www.douyin.com/help', '_blank', 'noopener')
}

const openPrivacyDialog = () => {
  settingsModalTab.value = 'privacy'
  markDialogOpen()
}

const openNotificationDialog = () => {
  settingsModalTab.value = 'notification'
  markDialogOpen()
}

onMounted(() => {
  fetchLandingMode()
})

onBeforeUnmount(() => {
  if (submenuTimer) clearTimeout(submenuTimer)
})
</script>

<template>
  <Teleport to="body">
    <div
      class="coopPanel yJZaNoTp settings-panel"
      @mouseenter="emit('mouseenter')"
      @mouseleave="emit('mouseleave')"
    >
      <!-- 默认首页设置 -->
      <div
        class="yK8mjWlq skLZFnhW"
        @mouseenter="openSubmenu('landing')"
        @mouseleave="delayCloseSubmenu"
      >
        <a
          class="RZuwF26I PDdIhG_m ALink-a"
          :class="{ x5kuulEz: activeSubmenu === 'landing' }"
          @click.prevent="openSubmenu('landing')"
        >
          <div class="e3eHvPaX">
            <svg
              width="24"
              height="24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <rect
                x="6"
                y="7"
                width="13"
                height="11"
                rx="2"
                stroke="currentColor"
                stroke-width="1.5"
              />
              <path
                d="M14.75 12.067a.5.5 0 0 1 0 .866l-3 1.732a.5.5 0 0 1-.75-.433v-3.464a.5.5 0 0 1 .75-.433l3 1.732z"
                fill="currentColor"
              />
            </svg>
            <span>默认首页设置</span>
          </div>
          <svg
            width="12"
            height="12"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
          >
            <path
              fill-rule="evenodd"
              clip-rule="evenodd"
              d="M6.383 22.761a1.01 1.01 0 0 1-.136-1.453l8.283-9.628-8.26-8.962a1.009 1.009 0 0 1 .086-1.456 1.089 1.089 0 0 1 1.503.082l8.87 9.625c.352.382.362.955.024 1.347L7.883 22.63a1.088 1.088 0 0 1-1.5.132z"
              fill="#2F3035"
            />
          </svg>
        </a>
        <div
          class="AizOe7Qc ASNnyl5Q"
          :class="{ AV2Fzvx4: activeSubmenu === 'landing' }"
          style="top: -12px"
          @mouseenter="openSubmenu('landing')"
          @mouseleave="delayCloseSubmenu"
        >
          <div class="RTbsUGJw">
            <div class="yK8mjWlq skLZFnhW">
              <div class="FO8ulC5z">启动时，默认进入：</div>
            </div>
            <div
              v-for="item in landingModes"
              :key="item.value"
              class="yK8mjWlq skLZFnhW"
            >
              <a
                class="RZuwF26I PDdIhG_m ALink-a"
                @click.prevent="changeLandingMode(item.value)"
              >
                <div class="e3eHvPaX">
                  <svg
                    v-if="landingMode !== item.value"
                    width="24"
                    height="24"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <rect
                      x="4.75"
                      y="4.75"
                      width="14.5"
                      height="14.5"
                      rx="7.25"
                      stroke="currentColor"
                      stroke-width="1.5"
                    />
                  </svg>
                  <svg
                    v-else
                    width="24"
                    height="24"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <rect
                      x="6.5"
                      y="6.5"
                      width="11"
                      height="11"
                      rx="5.5"
                      fill="var(--color-bg-b1-white)"
                      stroke="#FE2C55"
                      stroke-width="5"
                    />
                  </svg>
                  <span>{{ item.label }}</span>
                </div>
              </a>
            </div>
          </div>
        </div>
      </div>

      <!-- 深浅模式 -->
      <div class="yK8mjWlq skLZFnhW">
        <a class="RZuwF26I mpwIqhkB PDdIhG_m ALink-a" @click.prevent>
          <div class="jxPCM_VJ">
            <div class="e3eHvPaX">
              <svg
                width="24"
                height="24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M16.876 12.58l-.567-.492a.75.75 0 0 0-.183.491h.75zm2.244-2.593l.567.49a.75.75 0 0 0-.007-.99l-.56.5zm-3.548-3.981l.56-.5a.75.75 0 0 0-1.243.19l.683.31zm-7 0l.701-.267a.75.75 0 0 0-1.248-.246l.547.513zM4.84 9.99l-.547-.513a.75.75 0 0 0-.015 1.01l.562-.497zm2.299 2.603h.75a.75.75 0 0 0-.188-.496l-.562.496zm8.737 5.564v-.75.75zm1-1h-.75.75zM8.14 18.92l7.737-.012-.003-1.5-7.736.012.002 1.5zm9.484-1.762V12.58h-1.5v4.578h1.5zm-.182-4.087l2.244-2.592-1.134-.982-2.244 2.592 1.134.982zm2.237-3.582l-3.548-3.981-1.12.998 3.548 3.98 1.12-.997zM8.025 5.493L4.293 9.477l1.095 1.025L9.12 6.518 8.025 5.493zm-3.747 4.993l2.299 2.604 1.124-.993-2.299-2.604-1.124.993zm2.111 2.107v4.575h1.5v-4.574h-1.5zm9.183-6.587l-.683-.31v-.001l.001-.001v-.002l.002-.001-.003.006a2.446 2.446 0 0 1-.132.223 3.264 3.264 0 0 1-.499.586c-.453.42-1.172.85-2.262.85v1.5c1.534 0 2.604-.621 3.282-1.25.335-.311.574-.622.73-.858a3.916 3.916 0 0 0 .246-.43v-.001l.001-.001-.683-.31zm-3.576 1.35c-1.088 0-1.76-.426-2.168-.832a2.858 2.858 0 0 1-.537-.747 1.115 1.115 0 0 1-.02-.044v.002l.001.002.001.001-.7.268-.702.267a.038.038 0 0 0 .001.002 1.544 1.544 0 0 1 .019.046l.042.094a4.358 4.358 0 0 0 .838 1.173c.647.644 1.686 1.268 3.224 1.268v-1.5zm3.882 11.551a1.75 1.75 0 0 0 1.747-1.75h-1.5a.25.25 0 0 1-.25.25l.003 1.5zm-7.74-1.488a.25.25 0 0 1-.25-.25h-1.5a1.75 1.75 0 0 0 1.753 1.75l-.002-1.5z"
                  fill="currentColor"
                />
              </svg>
              <span>深浅模式</span>
            </div>
            <div
              class="V77CTVy8"
              :class="{ SnvZMKHA: themeMode === 'light' }"
              title="浅色模式"
              @click.stop="switchTheme('light')"
            >
              <svg
                width="24"
                height="24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M17.004 12.212a.6.6 0 0 1 0-1.2h1.2a.6.6 0 1 1 0 1.2h-1.2zM15.954 8.489a.6.6 0 1 1-.848-.849l.848-.848a.6.6 0 1 1 .849.848l-.849.849zM15.11 15.558a.6.6 0 0 1 .85-.849l.848.849a.6.6 0 1 1-.849.848l-.848-.848zM7.191 7.638a.6.6 0 0 1 .849-.848l.848.848a.6.6 0 1 1-.848.849l-.849-.849zM8.038 16.405a.6.6 0 0 1-.848-.849l.848-.848a.6.6 0 1 1 .849.848l-.849.849zM5.8 12.212a.6.6 0 0 1 0-1.2H7a.6.6 0 1 1 0 1.2H5.8zM11.41 5.396a.6.6 0 1 1 1.2 0v1.2a.6.6 0 0 1-1.2 0v-1.2zM11.41 16.6a.6.6 0 0 1 1.2 0v1.2a.6.6 0 0 1-1.2 0v-1.2z"
                  fill="currentColor"
                />
                <path
                  fill-rule="evenodd"
                  clip-rule="evenodd"
                  d="M14.4 11.6a2.4 2.4 0 1 0-4.8 0 2.4 2.4 0 0 0 4.8 0zm1.2 0a3.6 3.6 0 1 0-7.2 0 3.6 3.6 0 0 0 7.2 0z"
                  fill="currentColor"
                />
              </svg>
            </div>
            <div
              class="V77CTVy8"
              :class="{ SnvZMKHA: themeMode === 'dark' }"
              title="深色模式"
              @click.stop="switchTheme('dark')"
            >
              <svg
                width="24"
                height="24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <mask id="theme-dark_svg__a" fill="#fff">
                  <path
                    fill-rule="evenodd"
                    clip-rule="evenodd"
                    d="M6.53 14.247A6.004 6.004 0 0 0 12.101 6a6.004 6.004 0 1 1-5.889 8.239c.106.005.211.008.318.008z"
                  />
                </mask>
                <path
                  d="M12.101 6l.063-1.198-1.879-.098.703 1.745L12.101 6zm-5.889 8.239l.063-1.198-1.879-.098.703 1.745 1.113-.449zm5.122-5.996a4.804 4.804 0 0 1-4.804 4.804v2.4a7.204 7.204 0 0 0 7.204-7.204h-2.4zm-.346-1.794c.223.552.346 1.157.346 1.794h2.4c0-.95-.184-1.858-.52-2.692l-2.226.898zm1.05.75a4.804 4.804 0 0 1 4.55 4.797h2.4a7.204 7.204 0 0 0-6.824-7.194l-.125 2.396zm4.55 4.797a4.804 4.804 0 0 1-4.805 4.804v2.4a7.204 7.204 0 0 0 7.205-7.204h-2.4zM11.783 16.8a4.806 4.806 0 0 1-4.458-3.01l-2.226.898a7.206 7.206 0 0 0 6.684 4.512v-2.4zM6.53 13.047c-.086 0-.17-.002-.255-.006l-.125 2.396c.126.007.253.01.38.01v-2.4z"
                  fill="currentColor"
                  mask="url(#theme-dark_svg__a)"
                />
              </svg>
            </div>
          </div>
        </a>
      </div>

      <!-- 通用设置 -->
      <div
        class="yK8mjWlq skLZFnhW"
        @mouseenter="openSubmenu('general')"
        @mouseleave="delayCloseSubmenu"
      >
        <a
          class="RZuwF26I PDdIhG_m ALink-a"
          :class="{ x5kuulEz: activeSubmenu === 'general' }"
          @click.prevent="openSubmenu('general')"
        >
          <div class="e3eHvPaX">
            <SvgIcon icon="setting-general" class="panel-svg-icon" />
            <span>通用设置</span>
          </div>
          <svg
            width="12"
            height="12"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
          >
            <path
              fill-rule="evenodd"
              clip-rule="evenodd"
              d="M6.383 22.761a1.01 1.01 0 0 1-.136-1.453l8.283-9.628-8.26-8.962a1.009 1.009 0 0 1 .086-1.456 1.089 1.089 0 0 1 1.503.082l8.87 9.625c.352.382.362.955.024 1.347L7.883 22.63a1.088 1.088 0 0 1-1.5.132z"
              fill="#2F3035"
            />
          </svg>
        </a>
        <div
          class="AizOe7Qc ASNnyl5Q"
          :class="{ AV2Fzvx4: activeSubmenu === 'general' }"
          style="top: -12px"
          @mouseenter="openSubmenu('general')"
          @mouseleave="delayCloseSubmenu"
        >
          <div class="RTbsUGJw">
            <div class="yK8mjWlq skLZFnhW">
              <a class="RZuwF26I PDdIhG_m ALink-a" @click.prevent="openPrivacyDialog">
                <div class="e3eHvPaX">
                  <SvgIcon icon="setting-privacy" class="panel-svg-icon" />
                  <span>隐私设置</span>
                </div>
              </a>
            </div>
            <div class="yK8mjWlq skLZFnhW">
              <a class="RZuwF26I PDdIhG_m ALink-a" @click.prevent="openNotificationDialog">
                <div class="e3eHvPaX">
                  <SvgIcon
                    icon="setting-notification"
                    class="panel-svg-icon"
                  />
                  <span>通知设置</span>
                </div>
              </a>
            </div>
          </div>
        </div>
      </div>

      <!-- AI设置 -->
      <div class="yK8mjWlq skLZFnhW">
        <a class="RZuwF26I PDdIhG_m ALink-a" @click.prevent="openAiDialog">
          <div class="e3eHvPaX">
            <svg
              width="24"
              height="24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <mask id="theme-dark_svg__b" fill="#fff">
                <path
                  fill-rule="evenodd"
                  clip-rule="evenodd"
                  d="M6.53 14.247A6.004 6.004 0 0 0 12.101 6a6.004 6.004 0 1 1-5.889 8.239c.106.005.211.008.318.008z"
                />
              </mask>
              <path
                d="M12.101 6l.063-1.198-1.879-.098.703 1.745L12.101 6zm-5.889 8.239l.063-1.198-1.879-.098.703 1.745 1.113-.449zm5.122-5.996a4.804 4.804 0 0 1-4.804 4.804v2.4a7.204 7.204 0 0 0 7.204-7.204h-2.4zm-.346-1.794c.223.552.346 1.157.346 1.794h2.4c0-.95-.184-1.858-.52-2.692l-2.226.898zm1.05.75a4.804 4.804 0 0 1 4.55 4.797h2.4a7.204 7.204 0 0 0-6.824-7.194l-.125 2.396zm4.55 4.797a4.804 4.804 0 0 1-4.805 4.804v2.4a7.204 7.204 0 0 0 7.205-7.204h-2.4zM11.783 16.8a4.806 4.806 0 0 1-4.458-3.01l-2.226.898a7.206 7.206 0 0 0 6.684 4.512v-2.4zM6.53 13.047c-.086 0-.17-.002-.255-.006l-.125 2.396c.126.007.253.01.38.01v-2.4z"
                fill="currentColor"
                mask="url(#theme-dark_svg__b)"
              />
            </svg>
            <span>AI设置</span>
          </div>
        </a>
      </div>

      <!-- 键盘快捷键 -->
      <div class="yK8mjWlq skLZFnhW">
        <a class="RZuwF26I PDdIhG_m ALink-a" @click.prevent="openShortcut">
          <div class="e3eHvPaX">
            <svg
              width="24"
              height="24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M11.633 4.624c.8.059 1.501.442 1.978 1.01.43.509.677 1.168.652 1.876l-.003.069c-.01.179-.04.354-.082.522l-.074.282 1.238-.318.072-.017c1.5-.345 3.04.516 3.444 1.977l.033.116c.157.685.04 1.37-.279 1.948l-.02-.049a1.499 1.499 0 0 0-.99-.859c.07-.239.083-.497.023-.757l-.012-.047a1.55 1.55 0 0 0-1.836-1.105h-.005l-4.734 1.207c-.01.003-.02 0-.027-.006A.03.03 0 0 1 11 10.45l.009-.13.086-1.41c.206.045.43.05.664-.004.613-.144 1.097-.635 1.194-1.256a1.494 1.494 0 0 0-.19-.994l-.036-.058a1.55 1.55 0 0 0-1.17-.704l-.047-.004A1.547 1.547 0 0 0 9.874 7.27v.006l-.297 4.802a.03.03 0 0 1-.033.026l-.008-.002-.104-.04-1.356-.523c.107-.18.18-.386.2-.623l.003-.058a1.539 1.539 0 0 0-.796-1.421l-.052-.027-.067-.032a1.564 1.564 0 0 0-.95-.096l-.065.014c-.467.118-.871.445-1.06.92a1.522 1.522 0 0 0 .824 1.96l.006.002 4.55 1.763c.02.008.023.03.013.043l-.072.086-.924 1.108a1.472 1.472 0 0 0-.498-.361l-.043-.019-.055-.021a1.59 1.59 0 0 0-1.617.305l-.043.04a1.517 1.517 0 0 0 .118 2.259 1.57 1.57 0 0 0 2.145-.169h.002l.002-.002 3.11-3.715a.034.034 0 0 1 .025-.011c.008 0 .015.003.02.008l.003.006.06.092.54.833c-.409.881-.847 1.752-1.317 2.596h-.001l-.294.526a2.848 2.848 0 0 1-.156-.318l-.109-.267-.812.972c-.983 1.177-2.74 1.405-3.958.493l-.058-.045a2.78 2.78 0 0 1-1.052-1.938l-.006-.071a2.762 2.762 0 0 1 1.02-2.325l.226-.187-1.193-.46c-1.464-.563-2.228-2.178-1.674-3.616a2.82 2.82 0 0 1 1.617-1.61 2.886 2.886 0 0 1 2.564.234l.248.154.076-1.258v.001a2.863 2.863 0 0 1 2.979-2.684l.078.005zm4.7 9.45l-.105.261.105-.261zm-1.762-3.152c.02.208.086.417.21.62l.024.036c-.1.1-.185.217-.254.346l-.057.117-.402.945-1.057-1.633-.003-.006a.026.026 0 0 1 .02-.034l.11-.028 1.41-.363z"
                fill="currentColor"
              />
              <path
                d="M17.733 13.85a41.154 41.154 0 0 0 1.909 3.898l.419.753-.964.487-.516-.974c-.06-.113-.123-.233-.203-.39l-.016-.03-.033-.009a7.014 7.014 0 0 0-3.57.001l-.033.01-.016.03c-.08.156-.144.276-.203.388l-.516.974-.964-.486.42-.754a41.245 41.245 0 0 0 1.909-3.897l.519-1.223c.444.08.894.08 1.338 0l.52 1.222zm4.399-1.312a3.444 3.444 0 0 0-.16.83c-.02.31-.03.624-.03.935v2.746c0 .311.01.626.03.935.018.28.072.559.16.83H20.7a3.46 3.46 0 0 0 .16-.83c.02-.312.03-.627.03-.935v-2.746c0-.308-.01-.622-.03-.934a3.46 3.46 0 0 0-.16-.831h1.432zm-5.905 1.796a41.06 41.06 0 0 1-.881 2.004l-.062.13.142-.02a8.087 8.087 0 0 1 2.236 0l.142.02-.062-.13a41.06 41.06 0 0 1-.882-2.004l-.316-.775-.317.776z"
                fill="currentColor"
              />
            </svg>
            <span>键盘快捷键</span>
          </div>
        </a>
      </div>

      <!-- 常见问题 -->
      <div class="yK8mjWlq skLZFnhW">
        <a class="RZuwF26I PDdIhG_m ALink-a" @click.prevent="openHelp">
          <div class="e3eHvPaX">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              width="1em"
              height="1em"
              class="Vlz6TySM"
            >
              <path
                fill-rule="evenodd"
                clip-rule="evenodd"
                d="M6.95996 5.20996C5.44118 5.20996 4.20996 6.44118 4.20996 7.95996V15.96C4.20996 17.4787 5.44118 18.71 6.95996 18.71H16.96C18.4787 18.71 19.71 17.4787 19.71 15.96V7.95996C19.71 6.44118 18.4787 5.20996 16.96 5.20996H6.95996ZM5.70996 7.95996C5.70996 7.26961 6.26961 6.70996 6.95996 6.70996H16.96C17.6503 6.70996 18.21 7.26961 18.21 7.95996V15.96C18.21 16.6503 17.6503 17.21 16.96 17.21H6.95996C6.26961 17.21 5.70996 16.6503 5.70996 15.96V7.95996ZM8.70996 14C8.29575 14 7.95996 14.3358 7.95996 14.75C7.95996 15.1642 8.29575 15.5 8.70996 15.5H15.21C15.6242 15.5 15.96 15.1642 15.96 14.75C15.96 14.3358 15.6242 14 15.21 14H8.70996ZM8.19922 9.0498C8.19922 8.63559 8.53501 8.2998 8.94922 8.2998H10.3292C10.7434 8.2998 11.0792 8.63559 11.0792 9.0498C11.0792 9.46402 10.7434 9.7998 10.3292 9.7998H8.94922C8.53501 9.7998 8.19922 9.46402 8.19922 9.0498ZM13.2695 8.2998C12.8553 8.2998 12.5195 8.63559 12.5195 9.0498C12.5195 9.46402 12.8553 9.7998 13.2695 9.7998H14.6495C15.0637 9.7998 15.3995 9.46402 15.3995 9.0498C15.3995 8.63559 15.0637 8.2998 14.6495 8.2998H13.2695ZM12.5195 11.9297C12.5195 11.5155 12.8553 11.1797 13.2695 11.1797H14.6495C15.0637 11.1797 15.3995 11.5155 15.3995 11.9297C15.3995 12.3439 15.0637 12.6797 14.6495 12.6797H13.2695C12.8553 12.6797 12.5195 12.3439 12.5195 11.9297ZM8.94922 11.1797C8.53501 11.1797 8.19922 11.5155 8.19922 11.9297C8.19922 12.3439 8.53501 12.6797 8.94922 12.6797H10.3292C10.7434 12.6797 11.0792 12.3439 11.0792 11.9297C11.0792 11.5155 10.7434 11.1797 10.3292 11.1797H8.94922Z"
                fill="currentColor"
              />
            </svg>
            <span>常见问题</span>
          </div>
        </a>
      </div>

      <!-- 我的客服 -->
      <div class="yK8mjWlq skLZFnhW">
        <a class="RZuwF26I PDdIhG_m ALink-a" @click.prevent="openService">
          <div class="e3eHvPaX">
            <svg
              width="24"
              height="24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                fill-rule="evenodd"
                clip-rule="evenodd"
                d="M12 18.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zm0 1.5a8 8 0 1 0 0-16 8 8 0 0 0 0 16zm.435-11.994c-1.44-.167-2.208.368-2.617.874-.127.154-.31.465-.372.66l-.003.01c-.028.079-.203.568-.029.746.144.148.35.155.516.16l.098.004c.146.011.537-.033.592-.237.076-.285.249-.746.68-1.017.506-.317 1.138-.164 1.477.037.446.263.552.87.33 1.195-.116.17-.338.354-.595.566-.248.206-.529.439-.777.71-.49.538-.479 1.247-.45 1.704h1.266l-.003-.083c-.005-.134-.014-.341.043-.557.074-.28.265-.443.593-.72.176-.15.39-.33.646-.581.73-.713.732-1.074.734-1.451l.001-.118c.01-.379-.411-1.703-2.13-1.902zm-.45 8.107a.882.882 0 1 0 0-1.764.882.882 0 0 0 0 1.764z"
                fill="currentColor"
              />
            </svg>
            <span>我的客服</span>
          </div>
        </a>
      </div>
    </div>
  </Teleport>

  <Teleport to="body">
    <div
      v-if="settingsModalTab"
      class="semi-modal-mask settings-douyin-mask"
      @click.self="closeSettingsModal"
    >
      <div class="semi-modal semi-modal-centered semi-modal-small settings-douyin-modal">
        <div class="semi-modal-content oqBuYZKf settings-douyin-modal__content">
          <div class="semi-modal-body">
            <div class="pJxRv2G7 settings-douyin-modal__inner" data-bytereplay-mask="strict">
              <div class="JOp5M6Ty settings-douyin-modal__header">
                <span class="h4GQtMFX">设置</span>
                <svg
                  width="36"
                  height="36"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  class="vk7_TgNC settings-douyin-modal__close"
                  role="button"
                  aria-label="关闭"
                  @click="closeSettingsModal"
                >
                  <path
                    d="M22.133 23.776a1.342 1.342 0 1 0 1.898-1.898l-4.112-4.113 4.112-4.112a1.342 1.342 0 0 0-1.898-1.898l-4.112 4.112-4.113-4.112a1.342 1.342 0 1 0-1.898 1.898l4.113 4.112-4.113 4.113a1.342 1.342 0 0 0 1.898 1.898l4.113-4.113 4.112 4.113z"
                    fill="currentColor"
                  />
                </svg>
              </div>
              <div class="_RsREdqQ settings-douyin-modal__main">
                <ul class="DwfRm6tQ settings-douyin-modal__tabs">
                  <li
                    v-for="tab in settingsModalTabOptions"
                    :key="tab.key"
                    class="OvjIz407 settings-douyin-modal__tab"
                    :class="{ O36OwLyO: settingsModalTab === tab.key }"
                    @click="switchSettingsTab(tab.key)"
                  >
                    <svg
                      v-if="tab.key === 'ai'"
                      width="36"
                      height="36"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      class="Oq0hkHT_"
                      viewBox="0 0 36 36"
                    >
                      <path
                        d="M15.407 8.159l.105.006A3.804 3.804 0 0 1 18.15 9.51a3.67 3.67 0 0 1 .869 2.502l-.004.092a3.612 3.612 0 0 1-.11.696l-.097.376 1.65-.424.095-.022c2-.461 4.054.687 4.592 2.636l.044.154c.21.914.056 1.832-.37 2.602l-.029-.069a1.997 1.997 0 0 0-1.32-1.145c.094-.32.111-.664.031-1.01l-.016-.063c-.28-1.065-1.368-1.71-2.447-1.473h-.008l-6.312 1.61h-.001c-.012.003-.024 0-.034-.009a.04.04 0 0 1-.014-.03l.012-.174.113-1.88c.275.06.573.067.886-.006.817-.19 1.462-.846 1.591-1.674a1.992 1.992 0 0 0-.253-1.326l-.047-.077a2.067 2.067 0 0 0-1.56-.938l-.063-.006c-1.112-.065-2.074.754-2.181 1.839v.008l-.396 6.403c-.002.02-.023.039-.044.035l-.011-.003-.14-.054-1.806-.698c.142-.239.24-.514.265-.83l.006-.077a2.053 2.053 0 0 0-1.062-1.895l-.07-.037-.089-.04a2.085 2.085 0 0 0-1.266-.13l-.088.02a2.052 2.052 0 0 0-1.414 1.227c-.41 1.024.087 2.176 1.1 2.612l.008.003 6.067 2.35c.026.01.03.041.016.058l-.095.114-1.233 1.478a1.96 1.96 0 0 0-.663-.482l-.058-.024-.073-.03c-.734-.27-1.578-.123-2.156.408l-.057.055a2.023 2.023 0 0 0 .157 3.012c.863.696 2.127.589 2.86-.226l.004-.002.002-.003 4.145-4.952a.044.044 0 0 1 .034-.015c.01 0 .02.005.026.01l.006.009.079.124.721 1.113a52.76 52.76 0 0 1-1.758 3.458h-.001l-.392.701a3.818 3.818 0 0 1-.207-.424l-.146-.357-1.083 1.297c-1.31 1.57-3.652 1.874-5.278.658l-.076-.06A3.706 3.706 0 0 1 7.6 23.92l-.008-.093a3.683 3.683 0 0 1 1.36-3.1l.3-.25-1.59-.612c-1.953-.752-2.97-2.905-2.231-4.822a3.76 3.76 0 0 1 2.154-2.148 3.846 3.846 0 0 1 3.419.313l.33.205.101-1.677c.122-2.056 1.888-3.675 3.972-3.577zm4.022 8.404c.027.276.115.555.28.826l.032.048c-.132.135-.248.29-.34.462l-.075.156-.536 1.259-1.41-2.177-.003-.007a.037.037 0 0 1 .027-.046l.146-.038 1.879-.483z"
                        fill="currentColor"
                      />
                      <path
                        d="M23.645 20.466a54.872 54.872 0 0 0 2.544 5.197l.559 1.005-1.285.648-.688-1.298c-.08-.15-.163-.31-.27-.518l-.022-.041-.044-.012a9.342 9.342 0 0 0-2.625-.303c-.72.019-1.439.12-2.135.304l-.045.011-.02.041c-.108.209-.192.369-.271.518l-.688 1.298-1.285-.648.56-1.004a54.978 54.978 0 0 0 2.544-5.197l.693-1.63a5 5 0 0 0 1.783 0l.695 1.63zm5.865-1.75a4.584 4.584 0 0 0-.213 1.109c-.027.411-.041.83-.041 1.245v3.662c0 .415.013.835.04 1.246.025.373.097.746.214 1.108H27.6c.116-.362.188-.735.212-1.108.027-.416.041-.836.041-1.246V21.07c0-.41-.013-.83-.04-1.245a4.613 4.613 0 0 0-.213-1.109h1.91zm-7.873 2.397a54.66 54.66 0 0 1-1.176 2.67l-.082.173.188-.027a10.796 10.796 0 0 1 2.982 0l.19.027-.082-.172a54.854 54.854 0 0 1-1.176-2.671l-.422-1.035-.422 1.035z"
                        fill="currentColor"
                      />
                    </svg>
                    <SvgIcon
                      v-else
                      :icon="tab.icon"
                      class="Oq0hkHT_ settings-modal-tab-icon"
                    />
                    <span>{{ tab.label }}</span>
                  </li>
                </ul>
                <div class="R3yB7JeR settings-douyin-modal__pane">
                  <div class="Qx_P4Xdq settings-douyin-modal__pane-title">{{ settingsModalTitle }}</div>

                  <!-- AI 设置 -->
                  <template v-if="settingsModalTab === 'ai'">
                    <div class="bv8Wd9LA settings-douyin-modal__row">
                      <span class="xiNSIYaC settings-douyin-modal__row-label">头像上方【AI抖音】入口状态</span>
                      <button
                        type="button"
                        class="KpFqJEGU semi-switch semi-switch-large settings-douyin-switch"
                        :class="{ 'semi-switch-checked': !aiEntryClosed }"
                        role="switch"
                        :aria-checked="!aiEntryClosed"
                        :aria-label="aiEntryClosed ? '点击打开' : '点击关闭'"
                        :disabled="aiSwitching || aiDialogLoading"
                        @click="toggleAiEntry"
                      >
                        <span class="semi-switch-knob" aria-hidden="true" />
                      </button>
                    </div>
                    <img
                      class="ai-setting-preview"
                      :src="aiSettingPreview"
                      width="340"
                      height="200"
                      alt="AI 抖音入口示意"
                    />
                  </template>

                  <!-- 隐私设置 -->
                  <div v-else-if="settingsModalTab === 'privacy'" class="settings-modal-rows">
                    <div class="settings-modal-row">
                      <div class="settings-modal-row__info">
                        <div class="settings-modal-row__label">展示在线状态</div>
                        <div class="settings-modal-row__desc">开启后，互关好友可以在私信、通知、分享等页面看到你的活跃状态。</div>
                      </div>
                      <button
                        type="button"
                        class="KpFqJEGU semi-switch semi-switch-large settings-douyin-switch"
                        :class="{ 'semi-switch-checked': privacySettings.showOnline }"
                        role="switch"
                        :aria-checked="privacySettings.showOnline"
                        @click="togglePrivacy('showOnline')"
                      ><span class="semi-switch-knob" /></button>
                    </div>
                    <div class="settings-modal-row">
                      <div class="settings-modal-row__info">
                        <div class="settings-modal-row__label">私密账号</div>
                        <div class="settings-modal-row__desc">开启后，仅互关好友可以查看你的作品和喜欢内容。</div>
                      </div>
                      <button
                        type="button"
                        class="KpFqJEGU semi-switch semi-switch-large settings-douyin-switch"
                        :class="{ 'semi-switch-checked': privacySettings.privateAccount }"
                        role="switch"
                        :aria-checked="privacySettings.privateAccount"
                        @click="togglePrivacy('privateAccount')"
                      ><span class="semi-switch-knob" /></button>
                    </div>
                    <div class="settings-modal-row">
                      <div class="settings-modal-row__info">
                        <div class="settings-modal-row__label">隐藏我的喜欢列表</div>
                        <div class="settings-modal-row__desc">开启后，其他人无法在你的主页查看喜欢的内容。</div>
                      </div>
                      <button
                        type="button"
                        class="KpFqJEGU semi-switch semi-switch-large settings-douyin-switch"
                        :class="{ 'semi-switch-checked': privacySettings.hideLikes }"
                        role="switch"
                        :aria-checked="privacySettings.hideLikes"
                        @click="togglePrivacy('hideLikes')"
                      ><span class="semi-switch-knob" /></button>
                    </div>
                  </div>

                  <!-- 通知设置 -->
                  <div v-else class="settings-modal-rows">
                    <div class="settings-modal-row">
                      <div class="settings-modal-row__info">
                        <div class="settings-modal-row__label">私信通知</div>
                        <div class="settings-modal-row__desc">接收新私信消息提醒。</div>
                      </div>
                      <button
                        type="button"
                        class="KpFqJEGU semi-switch semi-switch-large settings-douyin-switch"
                        :class="{ 'semi-switch-checked': notificationSettings.message }"
                        role="switch"
                        :aria-checked="notificationSettings.message"
                        @click="toggleNotification('message')"
                      ><span class="semi-switch-knob" /></button>
                    </div>
                    <div class="settings-modal-row">
                      <div class="settings-modal-row__info">
                        <div class="settings-modal-row__label">点赞通知</div>
                        <div class="settings-modal-row__desc">作品被点赞时通知我。</div>
                      </div>
                      <button
                        type="button"
                        class="KpFqJEGU semi-switch semi-switch-large settings-douyin-switch"
                        :class="{ 'semi-switch-checked': notificationSettings.like }"
                        role="switch"
                        :aria-checked="notificationSettings.like"
                        @click="toggleNotification('like')"
                      ><span class="semi-switch-knob" /></button>
                    </div>
                    <div class="settings-modal-row">
                      <div class="settings-modal-row__info">
                        <div class="settings-modal-row__label">评论通知</div>
                        <div class="settings-modal-row__desc">作品收到评论或回复时通知我。</div>
                      </div>
                      <button
                        type="button"
                        class="KpFqJEGU semi-switch semi-switch-large settings-douyin-switch"
                        :class="{ 'semi-switch-checked': notificationSettings.comment }"
                        role="switch"
                        :aria-checked="notificationSettings.comment"
                        @click="toggleNotification('comment')"
                      ><span class="semi-switch-knob" /></button>
                    </div>
                    <div class="settings-modal-row">
                      <div class="settings-modal-row__info">
                        <div class="settings-modal-row__label">关注通知</div>
                        <div class="settings-modal-row__desc">有新粉丝关注时通知我。</div>
                      </div>
                      <button
                        type="button"
                        class="KpFqJEGU semi-switch semi-switch-large settings-douyin-switch"
                        :class="{ 'semi-switch-checked': notificationSettings.follow }"
                        role="switch"
                        :aria-checked="notificationSettings.follow"
                        @click="toggleNotification('follow')"
                      ><span class="semi-switch-knob" /></button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Teleport>

  <Teleport to="body">
    <div
      v-if="showServiceDialog"
      class="settings-dialog-mask"
      @click.self="closeServiceDialog"
    >
      <div class="settings-dialog service-dialog" role="dialog" aria-modal="true">
        <div class="settings-dialog__title">我的客服</div>
        <div class="service-dialog__desc">
          可前往抖音帮助中心查看常见问题，或联系在线客服。
        </div>
        <button type="button" class="service-dialog__btn" @click="goHelpCenter">
          前往帮助中心
        </button>
      </div>
    </div>
  </Teleport>
</template>

<style lang="scss" scoped>
.coopPanel {
  z-index: 999;
  user-select: none;
  background: var(--color-bg-b1-white);
  color: var(--color-text-t3);
  border-radius: 12px;
  padding: 12px 0;
  font-family:
    PingFang SC,
    DFPKingGothicGB-Regular,
    sans-serif;
  font-size: 14px;
  font-weight: 400;
  line-height: 22px;
  position: fixed;
  left: 8px;
  box-shadow: 0 0 24px rgba(0, 0, 0, 0.1);
}
.settings-panel {
  bottom: 54px;
}
.coopPanel.yJZaNoTp {
  min-width: 204px;
}
.coopPanel :deep(.skLZFnhW:not(:last-child)) {
  height: 41px;
}
.coopPanel :deep(.PDdIhG_m) {
  height: 39px;
  width: 180px;
  cursor: pointer;
  color: var(--color-text-t3);
  border-radius: 10px;
  justify-content: space-between;
  align-items: center;
  margin: 0 12px;
  padding: 9px 6px 9px 8px;
  display: flex;
  box-sizing: border-box;
  text-decoration: none;
}
.coopPanel :deep(.PDdIhG_m > svg path) {
  fill: var(--color-text-t3);
}
.coopPanel :deep(.PDdIhG_m.x5kuulEz),
.coopPanel :deep(.PDdIhG_m:hover) {
  color: var(--color-text-t0);
  background: var(--color-fill-hover);
  transition: background 0.2s ease-in;
}
.coopPanel :deep(.PDdIhG_m.x5kuulEz > svg path),
.coopPanel :deep(.PDdIhG_m:hover > svg path) {
  fill: var(--color-text-t0);
  opacity: 1;
}
.coopPanel :deep(.PDdIhG_m.x5kuulEz .panel-svg-icon),
.coopPanel :deep(.PDdIhG_m:hover .panel-svg-icon) {
  color: var(--color-text-t0);
}
.coopPanel :deep(.e3eHvPaX) {
  align-items: center;
  gap: 4px;
  display: flex;
}
.panel-svg-icon {
  font-size: 24px;
  width: 24px;
  height: 24px;
  color: var(--color-text-t3);
}
.coopPanel :deep(.AizOe7Qc) {
  visibility: hidden;
  position: absolute;
  top: -12px;
  left: calc(100% + 4px);
}
.coopPanel :deep(.AizOe7Qc .RTbsUGJw) {
  width: 204px;
  box-sizing: border-box;
}
.coopPanel :deep(.AV2Fzvx4) {
  visibility: visible;
}
.coopPanel :deep(.RTbsUGJw) {
  background: var(--color-bg-b1-white);
  color: var(--color-text-t3);
  border-radius: 12px;
  padding: 12px 0;
  position: relative;
  box-shadow: 0 0 24px rgba(0, 0, 0, 0.1);
}
.coopPanel :deep(.RTbsUGJw:before) {
  content: '';
  width: 6px;
  height: 100%;
  opacity: 0;
  position: absolute;
  top: 0;
  left: -6px;
}
.coopPanel :deep(.FO8ulC5z) {
  color: var(--color-text-t0);
  margin: 0 12px;
  padding: 9px 6px 9px 12px;
}
.coopPanel :deep(.jxPCM_VJ) {
  width: 100%;
  gap: 8px;
  display: flex;
}
.coopPanel :deep(.jxPCM_VJ :first-child) {
  margin-right: auto;
}
.mpwIqhkB:hover :deep(.V77CTVy8.SnvZMKHA) {
  background: var(--color-bg-b1);
}
.coopPanel :deep(.V77CTVy8) {
  color: var(--color-text-t3);
  border-radius: 24px;
  position: relative;
  width: 24px;
  height: 24px;
  flex: 0 0 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.coopPanel :deep(.V77CTVy8:hover),
.coopPanel :deep(.V77CTVy8.SnvZMKHA) {
  color: var(--color-text-t0);
}
.coopPanel :deep(.V77CTVy8.SnvZMKHA) {
  background: var(--color-bg-b2);
}
.coopPanel :deep(.V77CTVy8:hover) {
  background: var(--color-bg-b1);
}
.coopPanel :deep(.Vlz6TySM) {
  font-size: 24px;
}
.coopPanel :deep(.yK8mjWlq) {
  position: relative;
}


/* 与抖音网页端一致的设置弹窗（680x640） */
.settings-douyin-mask {
  position: fixed;
  inset: 0;
  z-index: 1000;
  background: rgba(0, 0, 0, 0.8);
  display: flex;
  align-items: center;
  justify-content: center;
}
.settings-douyin-modal {
  width: 680px;
  height: 640px;
  max-width: calc(100vw - 32px);
  max-height: calc(100vh - 32px);
}
.settings-douyin-modal__content {
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  background: var(--color-bg-b1-white);
  color: var(--color-text-t0);
  border-radius: 16px;
  border: 1px solid var(--color-fill-hover);
  overflow: hidden;
}
.settings-douyin-modal__content .semi-modal-body {
  height: 100%;
}
.settings-douyin-modal__inner {
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  background: var(--color-bg-b1-white);
  color: var(--color-text-t0);
  overflow: hidden;
}
.settings-douyin-modal__header {
  width: 100%;
  height: 65px;
  box-sizing: border-box;
  padding: 14px 20px 14px 32px;
  border-bottom: 1px solid var(--color-fill-hover);
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.settings-douyin-modal__header > span {
  font-size: 24px;
  font-weight: 400;
  line-height: 34px;
  color: var(--color-text-t0);
}
.settings-douyin-modal__close {
  width: 36px;
  height: 36px;
  flex: 0 0 36px;
  cursor: pointer;
  color: var(--color-text-t0);
}
.settings-douyin-modal__close:hover {
  opacity: 0.72;
}
.settings-douyin-modal__main {
  width: 100%;
  height: calc(100% - 65px);
  display: flex;
}
.settings-douyin-modal__tabs {
  width: 211px;
  flex: 0 0 211px;
  height: 100%;
  box-sizing: border-box;
  margin: 0;
  padding: 24px 0 0 24px;
  border-right: 1px solid var(--color-fill-hover);
  list-style: none;
  display: flex;
  flex-direction: column;
  background: var(--color-bg-b1-white);
}
.settings-douyin-modal__tab {
  width: 163px;
  height: 60px;
  box-sizing: border-box;
  margin: 0 0 4px;
  padding: 17px 22px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  font-size: 16px;
  font-weight: 400;
  line-height: 24px;
  color: var(--color-text-t0);
  background: transparent;
  cursor: pointer;
}
.settings-douyin-modal__tab:hover,
.settings-douyin-modal__tab.O36OwLyO {
  background: var(--color-fill-hover);
}
.settings-douyin-modal__tab > svg,
.settings-douyin-modal__tab > .settings-modal-tab-icon {
  width: 36px;
  height: 36px;
  font-size: 36px;
  flex: 0 0 36px;
  margin-right: 10px;
  color: currentColor;
}
.settings-douyin-modal__pane {
  flex: 0 0 404px;
  width: 404px;
  min-width: 0;
  height: 100%;
  box-sizing: border-box;
  padding: 36px 32px;
  position: relative;
  overflow-y: auto;
}
.settings-douyin-modal__pane-title {
  width: 340px;
  max-width: 100%;
  height: 32px;
  margin: 0 0 36px;
  font-size: 24px;
  font-weight: 600;
  line-height: 32px;
  color: var(--color-text-t0);
}
.settings-douyin-modal__row {
  width: 340px;
  max-width: 100%;
  height: 24px;
  margin: 0 0 31px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.settings-douyin-modal__row-label {
  font-size: 16px;
  font-weight: 400;
  line-height: 24px;
  color: var(--color-text-t1);
}
.settings-douyin-switch {
  position: relative;
  width: 40px;
  height: 24px;
  flex: 0 0 40px;
  box-sizing: border-box;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 16px;
  background: rgba(var(--neutral-600), 1);
  cursor: pointer;
  transition: background-color 0.2s cubic-bezier(0.4, 0, 1, 1);
}
.settings-douyin-switch.semi-switch-checked {
  background: var(--color-primary);
}
.settings-douyin-switch:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.settings-douyin-switch .semi-switch-knob {
  position: absolute;
  top: 50%;
  left: 2px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #fff;
  transform: translate(0, -50%);
  transition: transform 0.2s ease-in-out;
}
.settings-douyin-switch.semi-switch-checked .semi-switch-knob {
  transform: translate(16px, -50%);
}
.ai-setting-preview {
  display: block;
  width: 340px;
  height: 200px;
  max-width: 100%;
  object-fit: contain;
}
.settings-modal-rows {
  width: 340px;
  max-width: 100%;
  display: flex;
  flex-direction: column;
}
.settings-modal-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 0;
  border-top: 1px solid var(--color-line-l3);
}
.settings-modal-row:first-child {
  padding-top: 0;
  border-top: none;
}
.settings-modal-row__label {
  font-size: 16px;
  line-height: 24px;
  color: var(--color-text-t1);
}
.settings-modal-row__desc {
  margin-top: 2px;
  font-size: 12px;
  line-height: 18px;
  color: var(--color-text-t3);
}

.settings-dialog-mask {
  position: fixed;
  inset: 0;
  z-index: 1000;
  background: var(--color-mask-m1);
  display: flex;
  align-items: center;
  justify-content: center;
}
.settings-dialog {
  width: 340px;
  max-width: calc(100vw - 32px);
  background: var(--color-bg-b1-white);
  border-radius: 16px;
  padding: 24px;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.18);
  color: var(--color-text-t0);
  box-sizing: border-box;
}
.settings-dialog__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.settings-dialog__header .settings-dialog__title {
  margin-bottom: 0;
}
.settings-dialog__close {
  border: none;
  background: transparent;
  color: var(--color-text-t3);
  font-size: 24px;
  line-height: 24px;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.settings-dialog__close:hover {
  color: var(--color-text-t0);
  background: var(--color-fill-hover);
}
.setting-manage-dialog {
  width: 400px;
}
.setting-list {
  display: flex;
  flex-direction: column;
}
.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 0;
  border-top: 1px solid var(--color-line-l3);
}
.setting-row:first-child {
  border-top: none;
  padding-top: 4px;
}
.setting-row__label {
  font-size: 14px;
  line-height: 22px;
  color: var(--color-text-t0);
}
.setting-row__desc {
  margin-top: 2px;
  font-size: 12px;
  line-height: 18px;
  color: var(--color-text-t3);
}
.settings-dialog__title {
  font-size: 18px;
  font-weight: 600;
  line-height: 24px;
  margin-bottom: 20px;
}
.ai-setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.ai-setting-desc {
  font-size: 14px;
  line-height: 22px;
  color: var(--color-text-t1);
}
.dy-switch {
  position: relative;
  width: 44px;
  height: 24px;
  flex: 0 0 44px;
  border: none;
  border-radius: 12px;
  background: var(--color-fill-hover-alpha10);
  cursor: pointer;
  padding: 0;
  transition: background 0.2s ease;
}
.dy-switch.is-checked {
  background: var(--color-primary);
}
.dy-switch:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.dy-switch__thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
  transition: transform 0.2s ease;
}
.dy-switch.is-checked .dy-switch__thumb {
  transform: translateX(20px);
}
.service-dialog__desc {
  font-size: 14px;
  line-height: 22px;
  color: var(--color-text-t3);
  margin-bottom: 20px;
}
.service-dialog__btn {
  width: 100%;
  height: 40px;
  border: none;
  border-radius: 8px;
  background: var(--color-primary);
  color: #fff;
  font-size: 15px;
  cursor: pointer;
}
</style>