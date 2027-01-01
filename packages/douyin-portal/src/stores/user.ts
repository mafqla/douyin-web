import { defineStore } from 'pinia'
import { videoStore } from './videos'
import apis from '@/api/apis'
import type { IUserDetailRes } from '@/api/types/request-response/userDetailRes'

export const userStore = defineStore('user', {
  state: () => ({
    token: localStorage.getItem('token') || '',
    routerKey: 'updated',
    userInfo: {} as IUserDetailRes,
    isLogin: false,
    isLoading: true,
    loginDialogVisible: false
  }),

  actions: {
    openLoginDialog() {
      this.loginDialogVisible = true
    },

    closeLoginDialog() {
      this.loginDialogVisible = false
    },

    // 获取用户信息
    async getUserInfo() {
      const user_info = await apis.getUserInfo()
      // console.log(user_info)
      this.userInfo = user_info
      this.isLoading = false
    },

    /**
     * 重新获取登录态（扫码 / 短信登录成功后，或应用启动时调用）
     * @returns {Promise<boolean>} 是否已登录
     */
    async refreshLoginState(): Promise<boolean> {
      try {
        const user_info = await apis.getUserInfo()
        if (user_info?.status_code === 0 && user_info.user) {
          this.userInfo = user_info
          this.isLogin = true
          this.isLoading = false
          return true
        }
      } catch (error) {
        console.error('获取登录态失败:', error)
      }
      this.userInfo = {} as IUserDetailRes
      this.isLogin = false
      this.isLoading = false
      return false
    },

    logout() {
      // 清空用户信息为空对象
      this.userInfo = {} as IUserDetailRes
      this.token = ''
      this.isLogin = false
      // 清空本地存储
      localStorage.clear()
      this.routerKey = ''
      videoStore().$reset()
    }
  },
  persist: {
    key: 'pinia-state',
    pick: ['userInfo'],
    storage: localStorage
  }
})