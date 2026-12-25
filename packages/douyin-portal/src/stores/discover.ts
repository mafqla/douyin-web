import { defineStore } from 'pinia'

export const discoverStore = defineStore('discover', {
  state: () => ({
    categoriesList: [],
    hotHeight: 0,
    listHeight: [] as number[]
  }),

  actions: {
    // 获取分类视频列表
    // 原 legacy service 的 /video/getVideosByTag 接口已移除，当前 api 层暂无对应接口
    async getCategoriesList(
      _currentPage: any,
      _pageSize: any,
      _categoriesName: any
    ) {
      this.categoriesList = []
    }
  }
  // persist: {
  //   enabled: true
  // }
})