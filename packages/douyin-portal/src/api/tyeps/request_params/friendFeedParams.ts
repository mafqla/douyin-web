import type { IAwemeInfo } from '../common/aweme'

/**
 * @description 朋友页视频流请求参数（与抖音网页版 /friend 一致）
 */
export interface IFriendFeedParams {
  /** 游标，首次 0，之后取响应 cursor */
  cursor: number | string
  /** 首次 1，之后取响应 level */
  level: number | string
  /** 0 刷新 / 2 加载更多 */
  pull_type: number | string
  /** 可选，刷新类型 */
  refresh_type?: number | string
  /** 可选，当前停留作品 id */
  aweme_ids?: string
  /** 可选，当前直播 room id */
  room_ids?: string
  /** 可选，最近看过的作品 id */
  recent_gids?: string
}

export interface IFriendFeedItem {
  /** 1 普通作品，3 直播卡片 */
  feed_type?: number
  aweme?: IAwemeInfo & Record<string, any>
  cell_room?: Record<string, any>
  [key: string]: any
}

export interface IFriendFeedLastView {
  index?: number
  msg?: string
  isAlreadyClosed?: boolean
  [key: string]: any
}

export interface IFriendFeedRes {
  status_code: number
  status_msg?: string
  cursor?: number
  level?: number
  has_more?: boolean | number
  data?: IFriendFeedItem[]
  last_view?: IFriendFeedLastView
  log_pb?: Record<string, any>
  friend_update_count?: number
  [key: string]: any
}
