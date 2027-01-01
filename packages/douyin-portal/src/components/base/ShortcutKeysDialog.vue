<script setup lang="ts">
import { onMounted, onBeforeUnmount } from 'vue'
import { useShortcutPanel } from '@/composables/useShortcutPanel'
import DyDialog from './dy-dialog/DyDialog.vue'
import ShortcutKeys from './ShortcutKeys.vue'

const { isShowShortcutPanel, openShortcutPanel, closeShortcutPanel } =
  useShortcutPanel()

// 全局快捷键：? 呼出快捷键列表，ESC 关闭（与抖音网页版一致）
const handleKeydown = (event: KeyboardEvent) => {
  if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) {
    return
  }
  const target = event.target as HTMLElement | null
  if (
    target &&
    (target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.tagName === 'SELECT' ||
      target.isContentEditable)
  ) {
    return
  }
  if (event.key === '?') {
    event.preventDefault()
    openShortcutPanel()
  } else if (event.key === 'Escape' && isShowShortcutPanel.value) {
    event.preventDefault()
    closeShortcutPanel()
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <DyDialog
    v-model="isShowShortcutPanel"
    dialogTitle="键盘快捷键"
    @close="closeShortcutPanel"
  >
    <ShortcutKeys />
  </DyDialog>
</template>