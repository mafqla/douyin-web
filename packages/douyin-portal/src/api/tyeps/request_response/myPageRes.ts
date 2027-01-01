import type { IAwemeInfo } from '../common/aweme'

/**
 * @description 我的页 - 推荐列表响应（/familiar/recommend/feed/）
 */
export interface IUserRecommendRes {
  status_code: number
  status_msg?: string
  aweme_list: IAwemeInfo[]
  max_cursor: number
  min_cursor?: number
  has_more: boolean | number
  total?: number
  /** 被隐藏或删除的作品提示，例如「由于被隐藏或删除，2个作品不可见」 */
  invalid_item_text?: string
  invalid_item_count?: number
}

/**
 * @description 我的页 - 预约记录（上游字段随预约类型变化，保留常见字段并允许扩展）
 */
export interface IAppointmentItem {
  appointment_id?: string | number
  appointment_type?: number
  title?: string
  name?: string
  desc?: string
  description?: string
  cover?: string | { url_list?: string[] }
  cover_url?: string
  status?: number
  status_text?: string
  appointment_time?: number
  [key: string]: any
}

export interface IUserAppointmentRes {
  status_code: number
  status_msg?: string
  appointment_list: IAppointmentItem[]
}

/**
 * @description AI 笔记关联的视频作品信息（结构接近 IAwemeInfo）
 */
export interface IAiNoteRelatedItem {
  aweme_id: string
  desc?: string
  author?: {
    nickname?: string
    [key: string]: any
  }
  video?: {
    cover?: { url_list?: string[] }
    duration?: number
    [key: string]: any
  }
  statistics?: Record<string, any>
  [key: string]: any
}

export interface IAiNoteItem {
  note_id: string | number
  title?: string
  description?: string
  draft?: string
  is_running?: boolean
  create_time: number
  modify_time: number
  related_item_info?: IAiNoteRelatedItem | null
}

export interface IAiNoteListRes {
  status_code: number
  status_msg?: string
  ai_note_list: IAiNoteItem[]
  has_more: boolean
}
