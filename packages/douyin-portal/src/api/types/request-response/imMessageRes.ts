/**
 * 私信（IM）会话列表响应类型
 * 接口: /aweme/v1/web/im/conversations/
 */
export interface IImConversation {
  conversation_id: string
  conversation_short_id: string
  conversation_type: number
  peer_uid: string
  peer_sec_uid: string
  ticket?: string
  is_self?: boolean
  last_message: string
  last_msg_type: number
  last_sender_uid: string
  /** 最后一条消息时间（秒） */
  last_time: number
  nickname: string
  avatar: string
  unique_id: string
  short_id: string
  unread_count: number
}

export interface IImConversationsRes {
  status_code: number
  status_msg?: string
  self_uid?: string
  conversations: IImConversation[]
  has_more?: boolean
}

/**
 * 发起群聊可选联系人响应类型
 * 接口: /aweme/v1/web/im/contacts/
 */
export interface IImContact {
  uid: string
  sec_uid: string
  nickname: string
  avatar: string
  unique_id: string
  short_id: string
  follow_status?: number
  follower_status?: number
}

export interface IImContactsRes {
  status_code: number
  status_msg?: string
  users: IImContact[]
  has_more?: boolean
  max_time?: number
}

/**
 * 发起单聊（创建会话）响应类型
 * 接口: /aweme/v1/web/im/conversation/create/
 */
export interface IImCreatedConversation {
  conversation_id: string
  conversation_short_id: string
  conversation_type: number
  ticket: string
}

export interface IImCreateConversationRes {
  status_code: number
  status_msg?: string
  conversation?: IImCreatedConversation
}

/**
 * 聊天消息卡片（分享视频 / 图文）
 */
export interface IImMessageCard {
  item_id?: string
  title?: string
  author?: string
  cover?: string
  avatar?: string
  author_sec_uid?: string
}

/**
 * 会话历史消息
 * 接口: /aweme/v1/web/im/messages/
 */
export interface IImMessage {
  message_id: string
  index: string
  seq: number
  msg_type: number
  sender_uid: string
  sender_sec_uid: string
  text: string
  content?: string
  card?: IImMessageCard
  image?: string
  /** 消息时间（秒） */
  create_time: number
  is_self: boolean
}

export interface IImMessagesRes {
  status_code: number
  status_msg?: string
  self_uid?: string
  conversation_id?: string
  messages: IImMessage[]
  next_cursor?: string
  has_more?: boolean
}

export interface IImSendMessageRes {
  status_code: number
  status_msg?: string
  message?: IImMessage
}