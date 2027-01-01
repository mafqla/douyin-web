<template>
  <router-view></router-view>
</template>

<script setup lang="ts">
import useTheme from '@/composables/useTheme'
import {} from 'vue'
import { userStore } from './stores/user'
useTheme()

const user = userStore()
// 获取用户信息 / 登录态
const get_user_info = async () => {
  const loggedIn = await user.refreshLoginState()
  if (!loggedIn) {
    user.openLoginDialog()
  }
}
onMounted(() => {
  get_user_info()
})
</script>
<style lang="scss" scoped></style>