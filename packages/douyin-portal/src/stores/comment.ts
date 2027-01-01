import apis from '@/api/apis'
import type { IComments } from '@/api/types/request-response/commentListRes'
import { defineStore } from 'pinia'

export const commentStore = defineStore('comment', {
  state: () => ({
    comments: [] as IComments[]
  }),
  actions: {
    // 获取视频评论列表
    async getVideoCommentList(vid: number) {
      const res = await apis.getCommentList(String(vid), 0, 20)
      this.comments = res.comments ?? []
      return {
        code: String(res.status_code),
        msg: '',
        list: this.comments
      }
    }
  }
})