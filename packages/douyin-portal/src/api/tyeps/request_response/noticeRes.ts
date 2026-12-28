/**
 * 通知分组
 * 700 全部 / 401 新粉丝 / 601 @我的 / 2 评论 / 3 点赞 / 520 弹幕
 */
export type NoticeGroup =
  | 'all'
  | 'fans'
  | 'mentions'
  | 'comments'
  | 'diggs'
  | 'danmaku'
  | number
  | string

/**
 * 获取通知列表参数
 */
export interface INoticeListParams {
  /** 通知分组，默认 700；支持 all/fans/mentions/comments/diggs/danmaku */
  notice_group?: NoticeGroup
  /** 每页数量，默认 10 */
  count?: number
  /** 翻页游标（毫秒时间戳），首次传 0 */
  min_time?: number
  /** 翻页游标（毫秒时间戳），首次传 0 */
  max_time?: number
  /** 是否只取新通知，默认 1 */
  is_new_notice?: number
  /** 是否标记为已读，默认 1；传 0 可避免标记已读 */
  is_mark_read?: number
}

/**
 * 单条通知
 */
export interface INoticeItem {
  nid?: number
  nid_str?: string
  notice_id?: string
  type?: number
  content?: string
  create_time?: number
  user?: Record<string, any>
  aweme?: Record<string, any>
  [key: string]: unknown
}

/**
 * 获取通知列表响应
 */
export interface INoticeListRes {
  status_code?: number
  status_msg?: string
  notice_list?: INoticeItem[]
  notice_list_v2?: INoticeItem[]
  has_more?: number | boolean
  min_time?: number
  max_time?: number
  total?: number
  [key: string]: unknown
}

/**
 * 获取通知未读数参数
 */
export interface INoticeCountParams {
  /** 是否只取新通知，默认 1 */
  is_new_notice?: number
  /** 是否需要社交计数，默认 1 */
  need_social_count?: number
}

/**
 * 获取通知未读数响应（各分区未读数）
 */
export interface INoticeCountRes {
  status_code?: number
  status_msg?: string
  comment_count?: number
  digg_count?: number
  follower_count?: number
  mention_count?: number
  danmaku_count?: number
  total?: number
  [key: string]: unknown
}

/**
 * 单条通知详情响应
 */
export interface INoticeDetailRes {
  status_code?: number
  status_msg?: string
  notice?: INoticeItem
  aweme?: Record<string, any>
  comments?: Record<string, any>[]
  user_list?: Record<string, any>[]
  [key: string]: unknown
}

/**
 * 点赞通知下的点赞用户列表参数
 * 注意：后端参数名是 notice_id，不是 notice_id_str
 */
export interface INoticeDiggListParams {
  /** 点赞通知 ID（取自通知列表的 nid_str） */
  notice_id: string
  /** 每页数量，默认 20 */
  count?: number
  /** 翻页游标，首次传 0 */
  max_time?: number
  /** 翻页游标，首次传 0 */
  min_time?: number
  /** 是否只取新通知，默认 1 */
  is_new_notice?: number
  /** 是否标记为已读，默认 1 */
  is_mark_read?: number
}

/**
 * 点赞通知下的点赞用户列表响应
 */
export interface INoticeDiggListRes {
  status_code?: number
  status_msg?: string
  user_list?: Record<string, any>[]
  has_more?: number | boolean
  total?: number
  max_time?: number
  min_time?: number
  [key: string]: unknown
}

/**
 * 删除通知响应
 */
export interface INoticeDelRes {
  status_code?: number
  status_msg?: string
  [key: string]: unknown
}