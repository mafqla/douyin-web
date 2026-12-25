import { defineStore } from 'pinia'

// 以下两个类型原先位于 legacy service/videos/videosType.ts，随 service 层移除后内联到此
export interface IVideoList {
  id: number
  title: string
  videosCover: string
  description: string
  videosTime: string
  videosAddress: string
  uploadTime: string
  playCount: 0
  likeCount: 0
  collectCount: 0
  dislikeCount: 0
  commentCount: 0
  status: 0

  isTop: boolean
  isAttention: number
  isLike: boolean
  isDislike: boolean
  isCollect: boolean
  userId: number
  userName: string
  userAvatar: string
}

/**
 * 跟据参数获取视频
 * @param showTab
 * @param page
 * @param size
 * @param userId
 */
export interface IVideoParams {
  showTab: string
  page: number
  size: number
  userId?: number
}

interface IEmpty {
  post: boolean
  like: boolean
  collect: boolean
  record: boolean
}

interface VideoStoreState {
  videos: Array<any> // Define the type for your video data
  translateY: number
  userPostVideos: Array<IVideoList> // Define the type for user videos
  userLikeVideos: Array<IVideoList> // Define the type for user videos
  userCollectVideos: Array<IVideoList> // Define the type for user videos
  userRecordVideos: Array<IVideoList> // Define the type for user videos
  loading: boolean // Define the type for loading
  bottomLoading: boolean // Define the type for bottomLoading
  isEmpty: IEmpty
  postCount: number
  likeCount: number
  collectCount: number
}

export const videoStore = defineStore('videos', {
  //获取视频列表
  state: (): VideoStoreState => ({
    videos: [],
    translateY: 0,
    userPostVideos: [],
    userLikeVideos: [],
    userCollectVideos: [],
    userRecordVideos: [],
    loading: true,
    bottomLoading: true,
    isEmpty: {
      post: false,
      like: false,
      collect: false,
      record: false
    },

    postCount: 0,
    likeCount: 0,
    collectCount: 0
  })
  // 原基于 legacy service 层的视频接口（/video/self、/video/getVideosByCursor 等）已移除，
  // 当前 api 层暂无对应接口，相关 action 已删除；state 保留供 $reset() 使用
})