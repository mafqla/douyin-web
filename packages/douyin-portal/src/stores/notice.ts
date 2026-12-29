import { defineStore } from 'pinia'
import apis from '@/api/apis'

interface NoticeState {
  /** 各分组未读条数：group -> count */
  counts: Record<number, number>
  /** 各分组红点数：group -> dot_count */
  dotCounts: Record<number, number>
  loading: boolean
}

export const noticeStore = defineStore('notice', {
  state: (): NoticeState => ({
    counts: {},
    dotCounts: {},
    loading: false
  }),

  getters: {
    /** 全部未读通知总数（用于顶部通知图标红点） */
    unreadTotal: (state) =>
      Object.values(state.counts).reduce(
        (sum, count) => sum + (Number(count) || 0),
        0
      )
  },

  actions: {
    /** 用接口或 WebSocket 返回的分组计数更新未读数 */
    applyCounts(
      list: Array<{ group: number; count?: number; dot_count?: number }>
    ) {
      if (!Array.isArray(list)) return
      const counts: Record<number, number> = {}
      const dotCounts: Record<number, number> = {}
      list.forEach((item) => {
        counts[item.group] = Number(item.count) || 0
        dotCounts[item.group] = Number(item.dot_count) || 0
      })
      this.counts = counts
      this.dotCounts = dotCounts
    },

    /** 拉取各分组未读数 */
    async refreshCount() {
      if (this.loading) return
      this.loading = true
      try {
        const res = await apis.getNoticeCount({
          is_new_notice: 1,
          need_social_count: 1
        })
        if (res?.status_code === 0 && Array.isArray(res.notice_count)) {
          this.applyCounts(res.notice_count)
        }
      } catch (error) {
        console.error('获取通知未读数失败:', error)
      } finally {
        this.loading = false
      }
    },

    /** 退出登录时清空未读数 */
    reset() {
      this.counts = {}
      this.dotCounts = {}
    }
  }
})