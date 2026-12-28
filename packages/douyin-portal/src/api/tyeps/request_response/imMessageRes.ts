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