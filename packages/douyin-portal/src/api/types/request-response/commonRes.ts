/**
 * 通用接口响应结构（大部分抖音 Web 接口的公共字段）
 */
export interface ICommonRes {
  /** 状态码，0 表示成功 */
  status_code?: number
  /** 状态描述 */
  status_msg?: string
  /** 附加信息 */
  extra?: Record<string, any>
  /** 日志信息 */
  log_pb?: Record<string, any>
  [key: string]: any
}

/**
 * 话题（挑战）信息
 */
export interface IChallengeInfo {
  cid?: string
  cha_name?: string
  desc?: string
  user_count?: number
  view_count?: number
  [key: string]: any
}

/**
 * 视频弹幕列表响应
 */
export interface IDanmakuListRes extends ICommonRes {
  /** 弹幕列表 */
  danmaku_list?: Record<string, any>[]
  /** 是否有更多 */
  has_more?: number | boolean
  /** 下一页游标 */
  cursor?: number | string
  /** 弹幕总数 */
  total?: number
  /** 当前分段开始时间（毫秒） */
  start_time?: number
  /** 当前分段结束时间（毫秒） */
  end_time?: number
}

/**
 * 短剧 / 系列信息
 */
export interface ISeriesInfo {
  series_id?: string
  series_name?: string
  desc?: string
  cover?: string
  [key: string]: any
}

/**
 * 短剧收藏列表响应
 */
export interface ISeriesCollectionsRes extends ICommonRes {
  series_list?: ISeriesInfo[]
  has_more?: number | boolean
  cursor?: number | string
}

/**
 * 短剧 / 系列详情响应
 */
export interface ISeriesDetailRes extends ICommonRes {
  series_info?: ISeriesInfo
}

/**
 * 短剧 / 系列视频列表响应
 */
export interface ISeriesAwemeRes extends ICommonRes {
  aweme_list?: Record<string, any>[]
  has_more?: number | boolean
  cursor?: number | string
}

/**
 * 音乐下的视频列表响应
 */
export interface IMusicAwemeRes extends ICommonRes {
  aweme_list?: Record<string, any>[]
  has_more?: number | boolean
  cursor?: number | string
}