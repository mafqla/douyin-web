export interface IFriendRecommendParams {
  /** 当前登录用户 uid */
  uid: string
  /** 游标，首次 0 */
  cursor: number | string
  /** 每页数量，网页端为 12 */
  count: number | string
}

export interface IFriendRecommendUserRaw {
  uid: string
  sec_uid?: string
  nickname?: string
  avatar_thumb?: {
    url_list?: string[]
    [key: string]: any
  }
  recommend_reason?: string
  follow_status?: number
  follower_status?: number
  random_id?: string
  randomId?: string
  [key: string]: any
}

export interface IFriendRecommendRes {
  status_code: number
  status_msg?: string
  user_list?: IFriendRecommendUserRaw[]
  cursor?: number
  has_more?: boolean
  [key: string]: any
}

export interface IFriendRecommendUserView {
  uid: string
  secUid: string
  nickname: string
  avatar: string
  recommendReason: string
  followStatus: number
  followerStatus: number
  randomId: string
}
