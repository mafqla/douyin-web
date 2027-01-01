import { ref } from 'vue'

// 键盘快捷键列表弹窗的显示状态（全局共享，? 呼出 / ESC 关闭）
const isShowShortcutPanel = ref(false)

export const useShortcutPanel = () => {
  const openShortcutPanel = () => {
    isShowShortcutPanel.value = true
  }
  const closeShortcutPanel = () => {
    isShowShortcutPanel.value = false
  }
  const toggleShortcutPanel = () => {
    isShowShortcutPanel.value = !isShowShortcutPanel.value
  }
  return {
    isShowShortcutPanel,
    openShortcutPanel,
    closeShortcutPanel,
    toggleShortcutPanel
  }
}