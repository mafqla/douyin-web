/**
 * 通知分组
 * 960 全部 / 961 推荐 / 401 新粉丝 / 601 @我的 / 2 评论 / 3 点赞 / 520 弹幕
 */
export type NoticeGroup =
  | 'all'
  | 'recommend'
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
  /** 通知分组，默认 960；支持 all/recommend/fans/mentions/comments/diggs/danmaku */
  notice_group?: NoticeGroup
  /** 每页数量，默认 10 */
  count?: number
  /** 翻页游标（秒级时间戳），取上一页最后一条通知的 create_time - 1 */
  min_time?: number
  /** 翻页游标（秒级时间戳），加载更早的通知时传上一页最后一条通知的 create_time - 1 */
  max_time?: number
  /** 是否只取新通知，默认 1 */
  is_new_notice?: number
  /** 是否标记为已读，默认 1；传 0 可避免标记已读 */
  is_mark_read?: number
}

/**
 * 通知里的用户信息（节选常用字段）
 */
export interface INoticeUser {
  uid?: string
  sec_uid?: string
  nickname?: string
  unique_id?: string
  avatar_300x300?: { url_list?: string[] }
  avatar_thumb?: { url_list?: string[] }
  avatar_168x168?: { url_list?: string[] }
  [key: string]: unknown
}

/**
 * 单条通知
 */
export interface INoticeItem {
  nid?: number
  nid_str?: string
  notice_id?: string
  /** 通知类型：31 评论 / 41 点赞 / 33 粉丝 / 9009 弹幕（互动通知） */
  type?: number
  create_time?: number
  has_read?: boolean
  aweme_id?: string
  user_id?: number
  /** 评论类通知（type=31） */
  comment?: Record<string, any>
  /** 点赞类通知（type=41） */
  digg?: Record<string, any>
  /** 粉丝类通知（type=33） */
  follow?: Record<string, any>
  /** 互动通知（弹幕等，type=9009） */
  interactive_notice?: Record<string, any>
  general_notice?: Record<string, any>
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
 * 单个分组的未读数
 */
export interface INoticeCountItem {
  /** 分组 ID：960 全部 / 961 推荐 / 401 粉丝 / 601 @我的 / 2 评论 / 3 点赞 / 520 弹幕等 */
  group: number
  /** 未读条数 */
  count: number
  /** 红点数 */
  dot_count?: number
  latest_time?: number
  show_type?: number
  interactive_show_type?: number
  [key: string]: unknown
}

/**
 * 分组与通知类型的映射
 */
export interface INoticeInteractiveGroup {
  group: number
  type: number
}

/**
 * 获取通知未读数响应（各分区未读数）
 */
export interface INoticeCountRes {
  status_code?: number
  status_msg?: string
  /** 各分组未读数列表（后端实际返回结构） */
  notice_count?: INoticeCountItem[]
  /** 分组与通知类型映射 */
  interactive_group?: INoticeInteractiveGroup[]
  /** 兼容旧字段 */
  comment_count?: number
  digg_count?: number
  follower_count?: number
  mention_count?: number
  danmaku_count?: number
  total?: number
  [key: string]: unknown
}

/**
 * 获取单条/批量通知详情参数
 * 网页端新格式：id_list = [{ notice_id_str, type }]，也兼容旧参数 notice_id_str
 */
export interface INoticeDetailParams {
  id_list?:
    | Array<{ notice_id_str: string; type?: number }>
    | Array<Record<string, any>>
    | string
  notice_id_str?: string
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
  /** 通知类型，默认 0 */
  notice_type?: number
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

/**
 * 作品通知下的点赞用户列表参数（favorite/list）
 */
export interface IFavoriteListParams {
  /** 作品 ID（取自通知列表的 aweme_id） */
  item_id: string
  /** 每页数量，默认 50 */
  count?: number
  /** 翻页游标，首次传 0 */
  min_cursor?: number
  /** 翻页游标，首次传 0 */
  max_cursor?: number
}

/**
 * 作品通知下的点赞用户列表响应（favorite/list）
 */
export interface IFavoriteListRes {
  status_code?: number
  status_msg?: string
  user_list?: Record<string, any>[]
  has_more?: number | boolean
  min_cursor?: number
  max_cursor?: number
  favorite_list_text?: string
  [key: string]: unknown
}