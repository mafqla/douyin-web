/**
 * 私信（IM）会话列表请求参数
 * 接口: /aweme/v1/web/im/conversations/
 */
export interface IImConversationsParams {
  /** 数量，后端默认 50，最大 100 */
  count?: number
  /** 初始化游标（微秒时间戳），不传时由后端使用当前时间 */
  cursor_us?: string
}

/**
 * 发起群聊可选联系人请求参数
 * 接口: /aweme/v1/web/im/contacts/
 */
export interface IImContactsParams {
  /** 数量，后端默认 50 */
  count?: number
  /** 按昵称 / 抖音号搜索 */
  keyword?: string
  /** 翻页最大时间戳 */
  max_time?: number | string
  /** 翻页最小时间戳 */
  min_time?: number | string
}

/**
 * 会话历史消息请求参数
 * 接口: /aweme/v1/web/im/messages/
 */
export interface IImMessagesParams {
  conversation_id: string
  conversation_short_id: string
  conversation_type?: number
  /** 游标，0 表示最新一页，翻页时传上一页 next_cursor */
  cursor?: string | number
  /** 每页数量，默认 50，最大 100 */
  count?: number
}

export interface IImSendMessageParams {
  conversation_id: string
  conversation_short_id: string
  conversation_type?: number
  ticket?: string
  text: string
}