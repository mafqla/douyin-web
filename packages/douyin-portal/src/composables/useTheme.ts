/**
 * @description 主题切换
 */

import { settingStore } from '@/stores/setting'
import { ref, watchEffect } from 'vue'

export type ThemeMode = 'light' | 'dark'

const getInitialTheme = (): ThemeMode => {
  try {
    const saved = localStorage.getItem('theme')
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    // 忽略非法存储值
  }
  return 'light'
}

// 多个组件共用同一份主题状态，避免设置面板和 App 各自维护一份 ref
const theme = ref<ThemeMode>(getInitialTheme())

const applyTheme = (value: ThemeMode) => {
  const root = document.documentElement
  if (value === 'dark') {
    root.setAttribute('dark', 'true')
    root.classList.add('dark')
  } else {
    root.removeAttribute('dark')
    root.classList.remove('dark')
  }
}

const useTheme = () => {
  const setTheme = (value: ThemeMode) => {
    theme.value = value
    try {
      localStorage.setItem('theme', value)
    } catch {
      // 忽略存储异常
    }
  }

  const toggleTheme = () => {
    setTheme(theme.value === 'light' ? 'dark' : 'light')
  }

  const switchTheme = (value: string) => {
    if (value === 'light' || value === 'dark') {
      setTheme(value)
    }
  }

  watchEffect(() => {
    settingStore().theme = theme.value
    applyTheme(theme.value)
  })

  return {
    theme,
    toggleTheme,
    switchTheme
  }
}

export default useTheme
