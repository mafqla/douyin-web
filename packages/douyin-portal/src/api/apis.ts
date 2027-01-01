import request from './request'
import type { IMixInfo } from './types/common/mix'
import type {
  IFollowerParams,
  IFollowingParams
} from './types/request-params/followParams'
import type { searchParams } from './types/request-params/searchParams'
import type { IUserHomeSearchParams } from './types/request-params/userHomeSearchParams'
import type { IuserLikeParams } from './types/request-params/userLikeParams'
import type { IuserPostParams } from './types/request-params/userPostParams'
import type {
  ICommentListRes,
  ICommentReplyRes
} from './types/request-response/commentListRes'
import type { FooterLinksRes } from './types/request-response/footerLinksRes'
import type { IhomeFeedRes } from './types/request-response/homeFeedRes'
import type { HotSearchRes } from './types/request-response/hotSearchRes'
import type { ILiveRecordRes } from './types/request-response/liveRecordRes'
import type { IrecommendFeedRes } from './types/request-response/recommendFeed'
import type { IRelatedVideoRes } from './types/request-response/relatedVideoRes'
import type {
  SearchLiveResponse,
  SearchResponse,
  SearchUserResponse,
  searchSuggestResponse
} from './types/request-response/searchResponse'
import type { ISearchSugRes } from './types/request-response/searchSugRes'
import type { IUserCollectFloderDetail } from './types/request-response/userCollectFloderDetailRes'
import type { IUserCollectsListRes } from './types/request-response/userCollectsListRes'
import type { IUserCollectMusicRes } from './types/request-response/userCollectMusicRes'
import type { IUserCollectVideo } from './types/request-response/userCollectVideoRes'
import type { IUserDetailRes } from './types/request-response/userDetailRes'
import type { IUserHomeSearchRes } from './types/request-response/userHomeSearchRes'
import type { IUserLikeRes } from './types/request-response/userLikeRes'
import type { IUserPostRes } from './types/request-response/userPostRes'
import type { IUserVisitedListRes } from './types/request-response/userVisitedListRes'
import type { IVideoDetailRes } from './types/request-response/videoDetailRes'
import type { IVideoRecordRes } from './types/request-response/videoRecordRes'
import type { IVsRecordRes } from './types/request-response/vsRecord'
import type { IWatchLaterListRes } from './types/request-response/watchLaterListRes'
import type {
  IUserRecommendRes,
  IUserAppointmentRes,
  IAiNoteListRes
} from './types/request-response/myPageRes'
import type { IImRelationRes } from './types/request-response/imRelationRes'
import type { IImRelationParams } from './types/request-params/imRelationParams'
import type {
  IImConversationsRes,
  IImContactsRes,
  IImCreateConversationRes,
  IImMessagesRes,
  IImSendMessageRes
} from './types/request-response/imMessageRes'
import type {
  IImConversationsParams,
  IImContactsParams,
  IImMessagesParams,
  IImSendMessageParams
} from './types/request-params/imMessageParams'
import type {
  IAtListRes,
  IAtListParams
} from './types/request-response/atListRes'
import type { ISeriesListRes } from './types/request-response/seriesListRes'
import type { IPrivateAwemeRes } from './types/request-response/privateAwemeRes'
import type {
  IFriendFeedParams,
  IFriendFeedRes
} from './types/request-params/friendFeedParams'
import type {
  IFriendRecommendParams,
  IFriendRecommendRes
} from './types/request-params/friendRecommendParams'
import type { IFollowFeedRes } from './types/request-response/followFeedRes'
import type { IFollowFeedParams } from './types/request-params/followFeedParams'
import type { IFollowingListRes } from './types/request-response/followingListRes'
import type { IFollowerListRes } from './types/request-response/followerListRes'
import type { IFollowLiveFeedRes } from './types/request-response/followLiveFeedRes'
import type { IMusicDetailRes } from './types/request-response/musicDetailRes'
import type { IQrcodeParams } from './types/request-params/qrcodeParams'
import type { IQrcodeRes } from './types/request-response/qrcodeRes'
import type {
  IPassportQrcodeRes,
  IPassportCheckQrconnectRes,
  IPassportAccountInfoRes,
  IPassportSendCodeRes,
  IPassportSmsLoginRes
} from './types/request-response/passportRes'
import type {
  INoticeListParams,
  INoticeListRes,
  INoticeCountParams,
  INoticeCountRes,
  INoticeDetailParams,
  INoticeDetailRes,
  INoticeDiggListParams,
  INoticeDiggListRes,
  IFavoriteListParams,
  IFavoriteListRes,
  INoticeDelRes
} from './types/request-response/noticeRes'
import type {
  ICommonRes,
  IChallengeInfo,
  IDanmakuListRes,
  ISeriesCollectionsRes,
  ISeriesDetailRes,
  ISeriesAwemeRes,
  IMusicAwemeRes
} from './types/request-response/commonRes'

import urls from './urls'
import type { IuserLocatePostParams } from './types/request-params/userLocatePostParams'
import type { IUserMixDetailParams } from './types/request-params/userMixDetailParams'
import type { IMixDetailRes } from './types/request-response/mixDetailRes'
import type { IMixListRes } from './types/request-response/mixListRes'
import type { IUserMixDetailRes } from './types/request-response/userMixDetailRes'

export default {
  /**
   * @description 获取首页视频流
   * @param {number} count 数量
   * @param {number} refresh_index 刷新索引
   * @param {string} tag_id 分类标签ID（可选）
   */
  homeFeed: (
    count: number,
    refresh_index: number,
    tag_id?: string
  ): Promise<IhomeFeedRes> => {
    return request.get(urls.home_feed, {
      params: {
        count,
        refresh_index,
        ...(tag_id && { tag_id })
      }
    })
  },
  /**
   * @description 获取推荐页视频
   */
  getRecommendFeed: (
    count: number,
    refresh_index: number
  ): Promise<IrecommendFeedRes> => {
    return request.get(urls.recomend_feed, {
      params: {
        count,
        refresh_index
      }
    })
  },
  /**
   * @description 搜索
   */
  search: (params: searchParams): Promise<SearchResponse> => {
    return request.get(urls.search, {
      params
    })
  },
  /**
   * @description 搜索 - 视频
   */
  searchVideo: (params: searchParams): Promise<SearchResponse> => {
    return request.get(urls.search_video, {
      params
    })
  },
  /**
   * @description 搜索 - 用户
   */
  searchUser: (params: searchParams): Promise<SearchUserResponse> => {
    return request.get(urls.search_user, {
      params
    })
  },
  /**
   * @description 搜索 - 直播
   */
  searchLive: (params: searchParams): Promise<SearchLiveResponse> => {
    return request.get(urls.search_live, {
      params
    })
  },
  /**
   * @description 搜索关键词推荐
   */

  searchSuggest: (
    query?: string,
    from_group_id?: string
  ): Promise<searchSuggestResponse> => {
    return request.get(urls.suggest_words, {
      params: {
        query,
        from_group_id
      }
    })
  },

  /**
   * @description 搜索建议（根据关键词获取搜索建议列表）
   * @param {string} keyword 搜索关键词
   * @returns {Promise<ISearchSugRes>} 搜索建议响应
   */
  getSearchSug: (keyword: string): Promise<ISearchSugRes> => {
    return request.get(urls.search_sug, {
      params: {
        keyword
      }
    })
  },

  /**
   * @description 获取视频详细信息
   */
  getVideoDetail: (aweme_id: string): Promise<IVideoDetailRes> => {
    return request.get(urls.video_detail, {
      params: {
        aweme_id
      }
    })
  },
  /**
   * @description 获取视频相关推荐
   */
  getVideoRelated: (
    aweme_id: string,
    count: string,
    filterGids: string,
    refresh_index: string
  ): Promise<IRelatedVideoRes> => {
    return request.get(urls.video_related, {
      params: {
        aweme_id,
        count,
        filterGids,
        refresh_index
      }
    })
  },

  /**
   * @description 获取评论列表
   */
  getCommentList: (
    aweme_id: string,
    cursor: number,
    count: number
  ): Promise<ICommentListRes> => {
    return request.get(urls.comment_list, {
      params: {
        aweme_id,
        cursor,
        count
      }
    })
  },
  /**
   * @description 获取评论回复
   * @param {Number} item_id  视频id
   * @param {Number} comment_id  评论id
   * @param {Number} cursor 分页游标
   * @param {Number} count 每页数量
   * @returns {Promise<ICommentReplyRes>} 评论回复
   */
  getCommentReply: (
    item_id: string,
    comment_id: string,
    cursor: number,
    count: number
  ): Promise<ICommentReplyRes> => {
    return request.get(urls.comnet_reply, {
      params: {
        item_id,
        comment_id,
        cursor,
        count
      }
    })
  },
  /**
   * @description 底部栏热门链接
   */

  getFooterLinks: (): Promise<FooterLinksRes> => {
    return request.get(urls.footer_link)
  },

  /**
   * @description 获取热搜
   * @param params 可选，榜单参数（board_type / board_sub_type）
   */
  getHotSearch: (params?: {
    board_type?: number
    board_sub_type?: number | string
  }): Promise<HotSearchRes> => {
    return request.get(urls.hot_search, { params })
  },

  /**
   * @description 获取用户信息
   */
  getUserInfo: (): Promise<IUserDetailRes> => {
    return request.get(urls.user_info)
  },
  /**
   * @description 获取其他用户信息
   * @param {String} sec_user_id 用户id
   * @return {Promise<IUserDetailRes>} 用户信息
   */
  getUserOtherInfo: (sec_user_id: string): Promise<IUserDetailRes> => {
    return request.get(urls.user_other_info, {
      params: {
        sec_user_id
      }
    })
  },

  /**
   * @description 获取用户关注列表
   * @return {Promise<IFollowingListRes>} 用户关注列表
   */
  getFollowingList: (params: IFollowingParams): Promise<IFollowingListRes> => {
    return request.get(urls.user_follow, {
      params
    })
  },
  /**
   * @description 获取用户粉丝列表
   * @return {Promise<IFollowerListRes>} 用户粉丝列表
   */
  getFollowerList: (params: IFollowerParams): Promise<IFollowerListRes> => {
    return request.get(urls.user_fans, {
      params
    })
  },
  /**
   * @description 获取用户视频列表
   * @returns {Promise<IUserPostRes>} 用户视频列表
   */
  getUserPost: (params: IuserPostParams): Promise<IUserPostRes> => {
    return request.get(urls.user_post, {
      params
    })
  },
  /**
   * @description 获取用户当前打开的视频列表
   * @return {Promise<IUserCollectVideo>} 用户收藏的视频列表
   */
  getUserLocatePost: (params: IuserLocatePostParams): Promise<IUserPostRes> => {
    return request.get(urls.user_locate_post, {
      params
    })
  },
  /**
   * @description 获取用户点赞的视频列表
   * @return {Promise<IUserLikeRes>} 用户点赞的视频列表
   */
  getUserLike: (params: IuserLikeParams): Promise<IUserLikeRes> => {
    return request.get(urls.user_like, {
      params
    })
  },
  /**
   * @description 获取用户收藏夹列表
   * @param {Number} count 数量
   * @param {String} cursor 分页游标
   * @return {Promise<IUserCollectsListRes>} 用户收藏夹列表
   */
  getUserCollectFloderList: (
    count: number,
    cursor: string
  ): Promise<IUserCollectsListRes> => {
    return request.get(urls.user_collect_folder, {
      params: {
        count,
        cursor
      }
    })
  },
  /**
   * @description 获取用户收藏夹下的视频列表
   * @param {String} collects_id 收藏夹id
   * @param {Number} count 数量
   * @param {String} cursor 分页游标
   * @return {Promise<IUserCollectFloderDetail>} 用户收藏夹下的视频列表
   */ getUserCollectFloderDetail: (
    collects_id: string,
    count: number,
    cursor: string
  ): Promise<IUserCollectFloderDetail> => {
    return request.get(urls.user_collect_folder_detail, {
      params: {
        collects_id,
        count,
        cursor
      }
    })
  },

  /**
   * @description 获取用户收藏的视频列表
   * @param {Number} count 数量
   * @param {Number} cursor 分页游标
   * @return {Promise<IUserCollectVideo>} 用户收藏的视频列表
   */
  getUserCollectVideo: (
    count: number,
    cursor: number
  ): Promise<IUserCollectVideo> => {
    return request.get(urls.user_collect_video, {
      params: {
        count,
        cursor
      }
    })
  },
  /**
   * @description 获取用户合集列表
   * @param {String} sec_user_id 用户id
   * @param {Number} count 数量
   * @param {String} cursor 分页游标
   * @return {Promise<IMixListRes>} 用户合集列表
   */
  getUserMix: (
    sec_user_id: string,
    count: number,
    cursor: string,
    list_scene: number
  ): Promise<IMixListRes> => {
    return request.get(urls.user_mix, {
      params: {
        sec_user_id,
        count,
        cursor,
        list_scene
      }
    })
  },
  /**
   * @description 获取用户创建的合集详细信息（视频列表）
   * @param {IUserMixDetailParams} params 请求参数
   * @return {Promise<IUserMixDetailRes>} 合集详细信息（包含视频列表）
   */
  getUserMixDetail: (
    params: IUserMixDetailParams
  ): Promise<IUserMixDetailRes> => {
    return request.get(urls.user_mix_detail, {
      params
    })
  },
  /**
   * @description 获取合集详情
   * @param {String} mix_id 合集ID
   * @return {Promise<IMixDetailRes>} 合集详情
   */
  getMixDetail: (mix_id: string): Promise<IMixDetailRes> => {
    return request.get(urls.mix_detail, {
      params: {
        mix_id
      }
    })
  },
  /**
   * @description 获取用户观看视频的记录
   * @param {Number} count 数量 20
   * @param {Number} max_cursor 分页游标
   * @param {Number} status 观看进度 不限：-1 未看完：0 已看完：1
   * @param {Number} directory 视频时长 不限：0 小于1分钟：1 1-3分钟：2 3-10分钟：3 10分钟以上：4
   * @param {Number} category 视频分类 不限：0 二次元：1 音乐：2 体育：3 电影：4 游戏：5
   * @return {Promise<IVideoRecordRes>} 用户观看视频的记录
   */
  getUserRecordVideo: (
    count: number,
    max_cursor: number,
    status: number = -1,
    directory: number = 0,
    category: number = 0
  ): Promise<IVideoRecordRes> => {
    return request.get(urls.user_record_video, {
      params: {
        count,
        max_cursor,
        status,
        directory,
        category
      }
    })
  },
  /**
   * @description 获取用户观看影视综的记录
   * @param {Number} count 数量 20
   * @param {Number} cursor 分页游标
   * @return {Promise<IVsRecordRes>} 用户观看影视的记录
   */
  getUserRecordVs: (count: number, cursor: number): Promise<IVsRecordRes> => {
    return request.get(urls.user_record_vs, {
      params: {
        count,
        cursor
      }
    })
  },
  /**
   * @description 获取用户观看直播的记录
   * @param {String} max_time 时间戳
   * @return {Promise<ILiveRecordRes>} 用户观看直播的记录
   */
  getUserRecordLive: (max_time: number): Promise<ILiveRecordRes> => {
    return request.get(urls.user_record_live, {
      params: {
        max_time
      }
    })
  },
  /**
   * @description 获取我的页「推荐」列表（仅互相关注的人可见）
   * @param {Object} params sec_user_id 当前用户 sec_uid、max_cursor 分页游标
   * @return {Promise<IUserRecommendRes>} 推荐作品列表
   */
  getUserRecommendFeed: (params: {
    sec_user_id: string
    max_cursor?: number
    min_cursor?: number
    count?: number
    from?: number
    whale_cut_token?: string
  }): Promise<IUserRecommendRes> => {
    return request.get(urls.user_recommend_list, {
      params: {
        sec_user_id: params.sec_user_id,
        max_cursor: params.max_cursor ?? 0,
        min_cursor: params.min_cursor ?? 0,
        whale_cut_token: params.whale_cut_token ?? '',
        count: params.count ?? 18,
        from: params.from ?? 1
      }
    })
  },
  /**
   * @description 获取我的页「我的预约」列表
   * @return {Promise<IUserAppointmentRes>} 预约列表
   */
  getUserAppointmentList: (): Promise<IUserAppointmentRes> => {
    return request.get(urls.user_appointment_list, {
      params: {
        appointment_type: 100,
        count: -1
      }
    })
  },
  /**
   * @description 获取我的页「AI 笔记」列表
   * @param {Number} offset 偏移量
   * @param {Number} count 每页数量
   * @return {Promise<IAiNoteListRes>} AI 笔记列表
   */
  getAiNoteList: (
    offset: number = 0,
    count: number = 10
  ): Promise<IAiNoteListRes> => {
    return request.get(urls.ai_note_list, {
      params: {
        offset,
        count,
        filter_draft: true
      }
    })
  },
  /**
   * @description 获取用户收藏的音乐列表
   * @param {Number} count 数量
   * @param {Number} cursor 分页游标
   * @return {Promise<IUserCollectMusicRes>} 用户收藏的音乐列表
   */
  getUserCollectMusic: (
    count: number,
    cursor: number
  ): Promise<IUserCollectMusicRes> => {
    return request.get(urls.user_collect_music, {
      params: {
        count,
        cursor
      }
    })
  },
  /**
   * @description 获取用户收藏的合集列表
   * @param {Number} count 数量
   * @param {String} cursor 分页游标
   * @return {Promise<IMixInfo>} 用户收藏的合集列表
   */
  getUserCollectMix: (count: number, cursor: string): Promise<IMixListRes> => {
    return request.get(urls.user_collect_mix, {
      params: {
        count,
        cursor
      }
    })
  },

  /**
   * @description 用户主页搜索（搜索用户喜欢的视频等）
   * @param {IUserHomeSearchParams} params 搜索参数
   * @return {Promise<IUserHomeSearchRes>} 搜索结果
   */
  getUserHomeSearch: (
    params: IUserHomeSearchParams
  ): Promise<IUserHomeSearchRes> => {
    return request.get(urls.user_home_search, {
      params
    })
  },
  /**
   * @description 获取用户访客记录列表
   * @param {Number} count 数量 默认 20
   * @param {String} cursor 游标 初始为空
   * @return {Promise<IUserVisitedListRes>} 用户访客记录列表
   */
  getUserVisitedList: (
    count: number = 20,
    cursor: string = ''
  ): Promise<IUserVisitedListRes> => {
    return request.get(urls.user_visited_list, {
      params: {
        count,
        cursor
      }
    })
  },
  /**
   * @description 获取稍后再看列表
   * @param {Number} offset 偏移量
   * @return {Promise<IWatchLaterListRes>} 稍后再看列表
   */
  getWatchLaterList: (offset: number = 0): Promise<IWatchLaterListRes> => {
    return request.get(urls.watch_later_list, {
      params: {
        offset,
        list_type: 0,
        operate_type: 0
      }
    })
  },
  /**
   * @description 获取IM关系列表（分享好友列表）
   * @param {IImRelationParams} params 请求参数
   * @return {Promise<IImRelationRes>} IM关系列表
   */
  getImRelationList: (
    params: IImRelationParams = {}
  ): Promise<IImRelationRes> => {
    return request.get(urls.im_relation_list, {
      params: {
        count: params.count ?? 50,
        max_time: params.max_time ?? Date.now(),
        min_time: params.min_time ?? 1550248238
      }
    })
  },

  /**
   * @description 获取私信会话列表
   */
  getImConversations: (
    params: IImConversationsParams = {}
  ): Promise<IImConversationsRes> => {
    const query: Record<string, string | number> = {
      count: params.count ?? 50
    }
    if (params.cursor_us) query.cursor_us = params.cursor_us
    return request.get(urls.im_conversations, { params: query })
  },

  /**
   * @description 获取发起群聊可选联系人（关注列表，支持昵称/抖音号搜索）
   */
  getImContacts: (
    params: IImContactsParams = {}
  ): Promise<IImContactsRes> => {
    const query: Record<string, string | number> = {
      count: params.count ?? 50
    }
    if (params.keyword) query.keyword = params.keyword
    if (params.max_time !== undefined) query.max_time = params.max_time
    if (params.min_time !== undefined) query.min_time = params.min_time
    return request.get(urls.im_contacts, { params: query })
  },

  /**
   * @description 获取会话历史消息
   */
  getImMessages: (
    params: IImMessagesParams
  ): Promise<IImMessagesRes> => {
    const query: Record<string, string | number> = {
      conversation_id: params.conversation_id,
      conversation_short_id: params.conversation_short_id,
      conversation_type: params.conversation_type ?? 1,
      cursor: params.cursor ?? 0,
      count: params.count ?? 50
    }
    return request.get(urls.im_messages, { params: query })
  },

  /**
   * @description 发送私信文本消息
   */
  sendImMessage: (
    params: IImSendMessageParams
  ): Promise<IImSendMessageRes> => {
    return request.post(urls.im_message_send, {
      conversation_id: params.conversation_id,
      conversation_short_id: params.conversation_short_id,
      conversation_type: params.conversation_type ?? 1,
      ticket: params.ticket ?? '',
      text: params.text
    })
  },

  /**
   * @description 发起单聊（创建会话）
   */
  createImConversation: (
    to_user_id: string
  ): Promise<IImCreateConversationRes> => {
    return request.post(urls.im_conversation_create, { to_user_id })
  },

  /**
   * @description 获取@用户列表
   * @param {IAtListParams} params 请求参数
   * @return {Promise<IAtListRes>} @用户列表
   */
  getAtList: (params: IAtListParams = {}): Promise<IAtListRes> => {
    return request.get(urls.at_list, {
      params: {
        cursor: params.cursor ?? 0,
        scene: params.scene ?? 2,
        group_id: params.group_id ?? '',
        count: params.count ?? 20
      }
    })
  },

  /**
   * @description 获取用户短剧列表
   * @param {String} sec_user_id 用户ID
   * @param {Number} count 数量
   * @param {Number} cursor 游标
   * @return {Promise<ISeriesListRes>} 短剧列表
   */
  getUserSeriesList: (
    sec_user_id: string,
    count: number = 20,
    cursor: number = 0
  ): Promise<ISeriesListRes> => {
    return request.get(urls.series_list, {
      params: {
        sec_user_id,
        count,
        cursor
      }
    })
  },

  /**
   * @description 获取用户私密作品列表
   * @param {Number} count 数量
   * @param {String} max_cursor 向下分页游标
   * @param {String} min_cursor 向上分页游标
   * @return {Promise<IPrivateAwemeRes>} 私密作品列表
   */
  getPrivateAweme: (
    count: number = 18,
    max_cursor: string = '0',
    min_cursor: string = '0'
  ): Promise<IPrivateAwemeRes> => {
    return request.get(urls.private_aweme, {
      params: {
        count,
        max_cursor,
        min_cursor
      }
    })
  },

  /**
   * @description 获取关注视频流
   * @param {IFollowFeedParams} params 请求参数
   * @return {Promise<IFollowFeedRes>} 关注视频流
   */
  getFollowFeed: (params: IFollowFeedParams): Promise<IFollowFeedRes> => {
    return request.get(urls.follow_feed, {
      params
    })
  },

  /**
   * @description 获取朋友页视频流
   * @param {IFriendFeedParams} params 请求参数
   * @return {Promise<IFriendFeedRes>} 朋友视频流
   */
  getFriendFeed: (params: IFriendFeedParams): Promise<IFriendFeedRes> => {
    return request.get(urls.friend_feed, {
      params
    })
  },

  /**
   * @description 获取朋友页推荐好友列表
   * @param {IFriendRecommendParams} params 请求参数
   * @return {Promise<IFriendRecommendRes>} 推荐好友列表
   */
  getFriendRecommendUsers: (
    params: IFriendRecommendParams
  ): Promise<IFriendRecommendRes> => {
    return request.get(urls.friend_recommend_users, {
      params
    })
  },

  /**
   * @description 移除朋友页推荐好友
   * @param {string} userId 要移除的用户 id
   * @return {Promise<ICommonRes>} 操作结果
   */
  dislikeFriendRecommendUser: (userId: string): Promise<ICommonRes> => {
    return request.get(urls.friend_dislike_user, {
      params: {
        user_id: userId
      }
    })
  },

  /**
   * @description 获取关注直播列表
   * @param {string} scene 场景 aweme_pc_follow_top
   * @return {Promise<IFollowLiveFeedRes>} 关注直播列表
   */
  getFollowLiveFeed: (
    scene: string = 'aweme_pc_follow_top'
  ): Promise<IFollowLiveFeedRes> => {
    return request.get(urls.follow_live_feed, {
      params: {
        scene
      }
    })
  },

  /**
   * @description 移除粉丝
   * @param {string} user_id 要移除的粉丝用户ID
   * @param {string} sec_user_id 要移除的粉丝sec_user_id
   * @return {Promise<{ status_code: number }>} 移除结果
   */
  removeFollower: (
    user_id: string,
    sec_user_id: string
  ): Promise<{ status_code: number }> => {
    return request.post(urls.remove_follower, {
      user_id,
      sec_user_id
    })
  },

  /**
   * @description 关注/取消关注用户
   * @param {string} user_id 用户ID
   * @param {string} sec_user_id 用户sec_user_id
   * @param {number} type 操作类型 1=关注 0=取消关注
   * @return {Promise<{ status_code: number, follow_status: number }>} 操作结果
   */
  followUser: (
    user_id: string,
    sec_user_id: string,
    type: number
  ): Promise<{ status_code: number; follow_status: number }> => {
    return request.post(urls.follow_user, {
      user_id,
      sec_user_id,
      type
    })
  },

  /**
   * @description 获取音乐详情
   * @param {string} music_id 音乐ID
   * @param {number} scene 场景 默认1
   * @return {Promise<IMusicDetailRes>} 音乐详情
   */
  getMusicDetail: (
    music_id: string,
    scene: number = 1
  ): Promise<IMusicDetailRes> => {
    return request.get(urls.music_detail, {
      params: {
        music_id,
        scene
      }
    })
  },

  /**
   * @description 获取二维码
   * @param {IQrcodeParams} params 二维码参数
   * @return {Promise<IQrcodeRes>} 二维码信息
   */
  getQrcodeInfo: (params: IQrcodeParams): Promise<IQrcodeRes> => {
    return request.get(urls.qrcode_info, {
      params
    })
  },

  // ==================== 登录（passport） ====================

  /**
   * @description 获取抖音网页登录二维码（扫码登录第一步）
   * @param {string} next 登录成功后跳转地址，默认 https://www.douyin.com/
   * @param {{ timeout?: number }} config 可选请求配置（例如单独设置超时）
   * @return {Promise<IPassportQrcodeRes>} data.qrcode 为二维码 PNG 的 base64，data.token 用于轮询扫码状态
   */
  getPassportQrcode: (
    next: string = 'https://www.douyin.com/',
    config: { timeout?: number } = {}
  ): Promise<IPassportQrcodeRes> => {
    return request.get(urls.passport_qrcode, {
      params: { next },
      ...config
    })
  },

  /**
   * @description 轮询扫码登录状态（扫码登录第二步）
   * @param {string} token 二维码 token（来自 getPassportQrcode）
   * @param {string} next 登录成功后跳转地址
   * @param {{ timeout?: number }} config 可选请求配置（轮询必须设超时，避免请求挂住后轮询失效）
   * @return {Promise<IPassportCheckQrconnectRes>} 扫码状态
   */
  checkPassportQrconnect: (
    token: string,
    next: string = 'https://www.douyin.com/',
    config: { timeout?: number } = {}
  ): Promise<IPassportCheckQrconnectRes> => {
    return request.get(urls.passport_check_qrconnect, {
      params: { token, next },
      ...config
    })
  },

  /**
   * @description 获取当前登录账号信息，可用于检查登录态是否有效
   * @return {Promise<IPassportAccountInfoRes>} 账号信息
   */
  getPassportAccountInfo: (): Promise<IPassportAccountInfoRes> => {
    return request.get(urls.passport_account_info)
  },

  /**
   * @description 发送短信验证码（写操作：会真实发送短信）
   * @param {string} mobile 手机号
   * @param {number|string} type 验证码类型，默认 7（网页登录验证码）
   * @return {Promise<IPassportSendCodeRes>} 发送结果
   */
  sendPassportSmsCode: (
    mobile: string,
    type: number | string = 7
  ): Promise<IPassportSendCodeRes> => {
    return request.post(urls.passport_send_code, {
      mobile,
      type
    })
  },

  /**
   * @description 短信验证码登录（写操作：成功后后端会更新本地 Cookie）
   * @param {string} mobile 手机号
   * @param {string} code 验证码
   * @param {number|string} type 验证码类型，默认 7
   * @param {number|string} need_frozen_user 是否需要冻结用户，默认 0
   * @return {Promise<IPassportSmsLoginRes>} 登录结果
   */
  passportSmsLogin: (
    mobile: string,
    code: string,
    type: number | string = 7,
    need_frozen_user: number | string = 0
  ): Promise<IPassportSmsLoginRes> => {
    return request.post(urls.passport_sms_login, {
      mobile,
      code,
      type,
      need_frozen_user
    })
  },

  // ==================== 通知 ====================

  /**
   * @description 获取当前登录账号的消息通知列表
   * @param {INoticeListParams} params 通知查询参数
   * @return {Promise<INoticeListRes>} 通知列表
   */
  getNoticeList: (params: INoticeListParams = {}): Promise<INoticeListRes> => {
    return request.get(urls.notice_list, {
      params
    })
  },

  /**
   * @description 获取通知未读数（评论/@、点赞、粉丝等分区计数）
   * @param {INoticeCountParams} params 查询参数
   * @return {Promise<INoticeCountRes>} 各分区未读数
   */
  getNoticeCount: (
    params: INoticeCountParams = {}
  ): Promise<INoticeCountRes> => {
    return request.get(urls.notice_count, {
      params
    })
  },

  /**
   * @description 获取单条/批量通知详情
   * @param params 通知 ID 字符串，或新格式 { id_list: [{ notice_id_str, type }] }
   * @return {Promise<INoticeDetailRes>} 通知详情
   */
  getNoticeDetail: (
    params: string | INoticeDetailParams
  ): Promise<INoticeDetailRes> => {
    let query: Record<string, any>
    if (typeof params === 'string') {
      query = { notice_id_str: params }
    } else {
      query = { ...params }
      if (query.id_list && typeof query.id_list !== 'string') {
        query.id_list = JSON.stringify(query.id_list)
      }
    }
    return request.get(urls.notice_detail, {
      params: query
    })
  },

  /**
   * @description 获取某条点赞通知下的点赞用户列表
   * @param {INoticeDiggListParams} params 注意参数名是 notice_id，不是 notice_id_str
   * @return {Promise<INoticeDiggListRes>} 点赞用户列表
   */
  getNoticeDiggList: (
    params: INoticeDiggListParams
  ): Promise<INoticeDiggListRes> => {
    return request.get(urls.notice_digg_list, {
      params
    })
  },

  /**
   * @description 获取作品通知（「赞了你的作品」）下的点赞用户列表
   * @param {IFavoriteListParams} params item_id 取自通知列表的 aweme_id
   * @return {Promise<IFavoriteListRes>} 点赞用户列表
   */
  getFavoriteList: (
    params: IFavoriteListParams
  ): Promise<IFavoriteListRes> => {
    return request.get(urls.favorite_list, {
      params
    })
  },

  /**
   * @description 删除一条通知（写操作，请谨慎调用）
   * @param {string} notice_id_str 通知 ID
   * @param {number|string} action_type 删除动作类型，默认 0
   * @return {Promise<INoticeDelRes>} 删除结果
   */
  deleteNotice: (
    notice_id_str: string,
    action_type: number | string = 0
  ): Promise<INoticeDelRes> => {
    return request.post(urls.notice_del, {
      notice_id_str,
      action_type
    })
  },

  // ==================== 公共与搜索 ====================

  /**
   * @description 获取表情列表
   */
  getEmojiList: (): Promise<ICommonRes> => {
    return request.get(urls.emoji_list)
  },

  /**
   * @description 获取热门 GIF / 贴纸表情列表
   * @param {number} cursor 游标
   * @param {number} count 数量
   */
  getEmoticonTrending: (
    cursor: number = 0,
    count: number = 80
  ): Promise<ICommonRes> => {
    return request.get(urls.emoticon_trending, {
      params: { cursor, count }
    })
  },

  /**
   * @description 获取自定义 / 收藏表情列表
   * @param {number} cursor 游标
   * @param {number} count 数量
   */
  getCustomStickerList: (
    cursor: number = 0,
    count: number = 20
  ): Promise<ICommonRes> => {
    return request.get(urls.sticker_aggregation, {
      params: { custom_cursor: cursor, custom_page_size: count }
    })
  },

  /**
   * @description 搜索表情
   * @param {string} keyword 搜索词
   * @param {number} cursor 游标
   */
  searchEmoticon: (
    keyword: string,
    cursor: number = 0
  ): Promise<ICommonRes> => {
    return request.get(urls.emoticon_search, {
      params: { keyword, cursor }
    })
  },

  /**
   * @description 获取热搜词相关视频列表
   * @param params keyword 热搜词 / sentence_id 热搜词 sentence_id / cursor / count
   */
  getHotSearchVideoList: (params: {
    keyword?: string
    sentence_id?: string
    cursor?: number
    offset?: number
    count?: number
  }): Promise<ICommonRes> => {
    return request.get(urls.hot_search_video, {
      params
    })
  },

  /**
   * @description 获取精选页频道标签
   */
  getHomeChannelSetting: (): Promise<ICommonRes> => {
    return request.get(urls.home_channel_setting)
  },

  /**
   * @description 获取当前请求设备 / 用户查询信息
   */
  getQueryUser: (): Promise<ICommonRes> => {
    return request.get(urls.query_user)
  },

  /**
   * @description 获取当前 IP 归属地
   */
  getQueryIpLocation: (): Promise<ICommonRes> => {
    return request.get(urls.query_ip_location)
  },

  /**
   * @description 获取省份列表
   */
  getAreaProvinceList: (): Promise<ICommonRes> => {
    return request.get(urls.area_province_list)
  },

  /**
   * @description 获取 AB 实验参数
   */
  getAbParams: (): Promise<ICommonRes> => {
    return request.get(urls.ab_params)
  },

  /**
   * @description 获取放映厅剧场 Banner
   */
  getLvideoTheaterBanner: (): Promise<ICommonRes> => {
    return request.get(urls.lvideo_theater_banner)
  },

  /**
   * @description 获取放映厅活动列表
   */
  getLvideoSpringList: (): Promise<ICommonRes> => {
    return request.get(urls.lvideo_spring_list)
  },

  /**
   * @description 话题 / 挑战搜索
   * @param {string} keyword 关键词
   * @param {number} cursor 游标
   * @param {number} count 数量
   */
  searchChallenge: (
    keyword: string,
    cursor: number = 0,
    count: number = 10
  ): Promise<ICommonRes> => {
    return request.get(urls.challenge_search, {
      params: { keyword, cursor, count }
    })
  },

  /**
   * @description 获取话题详情
   * @param {string} ch_id 话题 ID
   * @param {string} source 来源
   */
  getChallengeDetail: (
    ch_id: string,
    source: string = 'channel_pc_web'
  ): Promise<ICommonRes & { challenge_info?: IChallengeInfo }> => {
    return request.get(urls.challenge_detail, {
      params: { ch_id, source }
    })
  },

  /**
   * @description 获取话题下的视频列表
   * @param params ch_id / cursor / offset / count / query_type / sort_type
   */
  getChallengeAweme: (params: {
    ch_id: string
    cursor?: number
    offset?: number
    count?: number
    query_type?: number
    sort_type?: number
  }): Promise<ICommonRes> => {
    return request.get(urls.challenge_aweme, {
      params
    })
  },

  // ==================== 用户新增 ====================

  /**
   * @description 获取用户社交关系计数（关注 / 粉丝等）
   * @param params.sec_user_id 用户加密 ID（可选）
   * @param params.source 来源；侧边栏状态传 6，可返回分组 38/40/41/53
   */
  getSocialCount: (params?: {
    sec_user_id?: string
    source?: number | string
  }): Promise<ICommonRes> => {
    return request.get(urls.social_count, {
      params
    })
  },

  /**
   * @description 获取当前登录用户设置
   */
  getUserSettings: (): Promise<ICommonRes> => {
    return request.get(urls.user_settings)
  },

  /**
   * @description 获取默认首页设置（landing_mode：1 推荐 / 2 精选 / 3 关注）
   */
  getUserLandingSettings: (): Promise<ICommonRes> => {
    return request.get(urls.user_landing_settings)
  },

  /**
   * @description 修改当前登录用户设置
   * @param set_type 设置类型（landing_mode / ai_entry_closed / quit_select_tab 等）
   * @param set_info 设置内容，例如 { landing_mode: 1 } 或 { ai_entry_closed: 1 }
   */
  setUserSettings: (
    set_type: string,
    set_info: Record<string, string | number>
  ): Promise<ICommonRes> => {
    return request.post(urls.set_user_settings, {
      set_type,
      set_info: JSON.stringify(set_info)
    })
  },

  /**
   * @description 获取用户创作者面板入口 / 权限信息
   */
  getUserDashboard: (): Promise<ICommonRes> => {
    return request.get(urls.user_dashboard)
  },

  /**
   * @description 获取用户关注分类计数
   * @param {string} sec_user_id 用户加密 ID（可选）
   */
  getFollowingCategoryCount: (sec_user_id?: string): Promise<ICommonRes> => {
    return request.get(urls.following_category_count, {
      params: sec_user_id ? { sec_user_id } : undefined
    })
  },

  /**
   * @description 获取用户关注的作者列表
   * @param params sec_user_id / cursor / count
   */
  getFollowingAuthor: (params: {
    sec_user_id: string
    cursor?: number
    count?: number
  }): Promise<ICommonRes> => {
    return request.get(urls.following_author, {
      params
    })
  },

  // ==================== 视频新增 ====================

  /**
   * @description 批量获取视频详情
   * @param {string|string[]} aweme_ids 视频 ID 列表（支持数组或 JSON 数组字符串 / 逗号分隔字符串）
   * @param {number|string} request_source 请求来源，默认 0
   */
  getMultiVideoDetail: (
    aweme_ids: string | string[],
    request_source: number | string = 0
  ): Promise<ICommonRes> => {
    const ids = Array.isArray(aweme_ids)
      ? JSON.stringify(aweme_ids.map(String))
      : aweme_ids
    return request.get(urls.multi_video_detail, {
      params: { aweme_ids: ids, request_source }
    })
  },

  /**
   * @description 获取长视频详情
   * @param params aweme_id 或 vid
   */
  getLongVideoDetail: (params: {
    episode_id?: string
    aweme_id?: string
    vid?: string
  }): Promise<ICommonRes> => {
    return request.get(urls.long_video_detail, {
      params
    })
  },

  /**
   * @description 获取长视频元信息
   * @param params album_id / aweme_id_current / episode_id_current
   */
  getLongVideoMeta: (params: {
    album_id?: string
    aweme_id_current?: string
    episode_id_current?: string
    aweme_id?: string
    vid?: string
  }): Promise<ICommonRes> => {
    return request.get(urls.long_video_meta, {
      params
    })
  },

  /**
   * @description 获取视频弹幕列表（分页）
   * @param params item_id 视频 ID / offset 偏移量 / count 数量
   */
  getDanmakuList: (params: {
    item_id: string
    offset?: number
    cursor?: number
    count?: number
    group_id?: string
    app_name?: string
    format?: number
  }): Promise<IDanmakuListRes> => {
    return request.get(urls.danmaku_list, {
      params
    })
  },

  /**
   * @description 获取视频弹幕数据（按 32 秒分段拉取）
   * @param params item_id / duration 视频时长（毫秒）/ start_time / end_time / has_total / total
   */
  getDanmakuV2: (params: {
    item_id: string
    duration?: number
    start_time?: number
    end_time?: number
    has_total?: number
    total?: number
    authentication_token?: string
    enable_topic?: number
    group_id?: string
  }): Promise<IDanmakuListRes> => {
    return request.get(urls.danmaku_get_v2, {
      params
    })
  },

  /**
   * @description 获取视频弹幕配置
   * @param {string} aweme_id 视频 ID
   */
  getDanmakuConf: (
    aweme_id: string,
    params?: { conf_end_type?: number; hardware_concurrency?: number }
  ): Promise<ICommonRes> => {
    return request.get(urls.danmaku_conf, {
      params: {
        aweme_id,
        conf_end_type: params?.conf_end_type ?? 4,
        hardware_concurrency: params?.hardware_concurrency ?? 8
      }
    })
  },

  /**
   * @description 保存视频弹幕配置
   */
  setDanmakuConf: (params: {
    item_id: string
    opacity?: number
    font_size?: number
    speed?: number
    region?: number
    simplified_mode_switch?: number | boolean
    switch?: number | boolean
  }): Promise<ICommonRes> => {
    return request.post(urls.danmaku_conf_set, {
      ...params,
      conf_end_type: 4
    })
  },

  /**
   * @description 发送视频弹幕
   */
  postDanmaku: (params: {
    item_id: string
    offset_time: number
    text: string
    user_id?: string
    enter_from?: string
    previous_page?: string
  }): Promise<ICommonRes> => {
    return request.post(urls.danmaku_post_v2, params)
  },

  /**
   * @description 弹幕点赞 / 取消点赞
   * @param params danmaku_id 弹幕 ID / aweme_id 视频 ID / action_type 1 点赞 0 取消
   */
  diggDanmaku: (params: {
    danmaku_id: string
    aweme_id: string
    action_type: 0 | 1
    enter_from?: string
    previous_page?: string
  }): Promise<ICommonRes> => {
    return request.get(urls.danmaku_digg, { params })
  },

  /**
   * @description 删除弹幕
   * @param params danmaku_id 弹幕 ID / user_type 1 弹幕作者 2 视频作者
   */
  deleteDanmaku: (params: {
    danmaku_id: string
    user_type?: number
  }): Promise<ICommonRes> => {
    return request.post(urls.danmaku_delete_v2, {
      ...params,
      app_name: 'aweme_pc',
      format: 'json'
    })
  },

  /**
   * @description 举报弹幕
   */
  reportDanmaku: (params: {
    danmaku_id: string
    aweme_id?: string
    reason: string
    content?: string
    danmaku_user_id?: string
  }): Promise<ICommonRes> => {
    return request.post(urls.danmaku_report, params)
  },

  /**
   * @description 获取壁纸作品信息
   * @param {string} aweme_id 视频 ID
   */
  getWallpaperItem: (aweme_id: string): Promise<ICommonRes> => {
    return request.get(urls.wallpaper_item, {
      params: { aweme_id }
    })
  },

  /**
   * @description 获取已看作品的锚点信息
   * @param {string} aweme_id 视频 ID
   */
  getWatchedAnchors: (aweme_id: string): Promise<ICommonRes> => {
    return request.get(urls.watched_anchors, {
      params: { aweme_id }
    })
  },

  /**
   * @description 获取推荐页视频流（兼容旧路径 /web/tab/feed/）
   */
  getTabFeedCompat: (
    count: number,
    refresh_index: number
  ): Promise<IrecommendFeedRes> => {
    return request.get(urls.tab_feed_compat, {
      params: { count, refresh_index }
    })
  },

  /**
   * @description 点赞 / 取消点赞视频（写操作，请谨慎调用）
   * @param {string} aweme_id 视频 ID
   * @param {number} type 1 点赞 0 取消点赞
   * @param {number|string} item_type 作品类型，默认 0
   */
  diggItem: (
    aweme_id: string,
    type: 0 | 1,
    item_type: number | string = 0
  ): Promise<ICommonRes> => {
    return request.get(urls.digg_item, {
      params: { aweme_id, type, item_type }
    })
  },

  // ==================== 音乐与短剧新增 ====================

  /**
   * @description 获取音乐下的视频列表
   * @param {string} music_id 音乐 ID
   * @param {number} cursor 游标
   * @param {number} count 数量
   */
  getMusicAweme: (
    music_id: string,
    cursor: number = 0,
    count: number = 10
  ): Promise<IMusicAwemeRes> => {
    return request.get(urls.music_aweme, {
      params: { music_id, cursor, count }
    })
  },

  /**
   * @description 获取用户收藏的短剧
   * @param {number} count 数量
   * @param {number} cursor 游标
   */
  getSeriesCollections: (
    count: number = 20,
    cursor: number = 0
  ): Promise<ISeriesCollectionsRes> => {
    return request.get(urls.series_collections, {
      params: { count, cursor }
    })
  },

  /**
   * @description 获取短剧 / 系列详情
   * @param {string} series_id 短剧 / 系列 ID
   */
  getSeriesDetail: (series_id: string): Promise<ISeriesDetailRes> => {
    return request.get(urls.series_detail, {
      params: { series_id, req_from: 'channel_pc_web' }
    })
  },

  /**
   * @description 获取短剧 / 系列下的视频列表
   * @param {string} series_id 短剧 / 系列 ID
   * @param {number} cursor 游标
   * @param {number} count 数量
   */
  getSeriesAweme: (
    series_id: string,
    cursor: number = 0,
    count: number = 12,
    options: { pull_type?: number; source?: string } = {}
  ): Promise<ISeriesAwemeRes> => {
    return request.get(urls.series_aweme, {
      params: {
        series_id,
        cursor,
        count,
        pull_type: options.pull_type ?? 2,
        source: options.source ?? 'playlet_homepage_hot'
      }
    })
  },

  // ==================== 直播新增 ====================

  /**
   * @description 通过房间 ID 获取直播推流 / 房间信息
   * @param {string} room_id 直播间 ID
   */
  getLiveRoomInfo: (room_id: string): Promise<ICommonRes> => {
    return request.get(urls.live_room_info, {
      params: { room_id }
    })
  },

  // ==================== 直播 / 放映厅 / 短剧 / 小游戏频道 ====================

  /**
   * @description 直播频道 / 更多直播 feed
   */
  getLiveFeed: (params: Record<string, string | number> = {}): Promise<any> => {
    return request.get(urls.live_feed, { params })
  },

  /**
   * @description 直播频道分类房间列表（分类 tab / 更多直播分类）
   */
  getLivePartitionRooms: (params: Record<string, string | number> = {}): Promise<any> => {
    return request.get(urls.live_partition_rooms, { params })
  },

  /**
   * @description 进入直播间，获取房间详情与推拉流地址
   */
  enterLiveRoom: (room_id_str: string, web_rid = ''): Promise<any> => {
    return request.get(urls.live_room_enter, {
      params: { room_id_str, web_rid }
    })
  },

  /**
   * @description 直播间礼物列表
   */
  getLiveGiftList: (room_id: string, sec_anchor_id = ''): Promise<any> => {
    return request.get(urls.live_gift_list, {
      params: { room_id, sec_anchor_id }
    })
  },

  /**
   * @description 直播间互动配置
   */
  getLiveInteractionInfo: (room_id: string): Promise<any> => {
    return request.get(urls.live_interaction_info, {
      params: { room_id }
    })
  },

  /**
   * @description 直播间实时弹幕/聊天消息
   */
  fetchLiveImMessages: (params: {
    room_id: string
    cursor?: string
    internal_ext?: string
    user_unique_id?: string
  }): Promise<any> => {
    return request.get(urls.live_im_fetch, {
      params: {
        room_id: params.room_id,
        cursor: params.cursor || '',
        internal_ext: params.internal_ext || '',
        user_unique_id: params.user_unique_id || ''
      }
    })
  },

  /**
   * @description 直播间在线观众榜单
   */
  getLiveAudienceRank: (params: {
    room_id: string
    anchor_id?: string
    sec_anchor_id?: string
    ignore_toast?: string
    rank_type?: string | number
  }): Promise<any> => {
    return request.get(urls.live_audience_rank, {
      params: {
        room_id: params.room_id,
        anchor_id: params.anchor_id || '',
        sec_anchor_id: params.sec_anchor_id || '',
        ignore_toast: params.ignore_toast ?? 'true',
        rank_type: params.rank_type ?? 30
      }
    })
  },

  /**
   * @description 放映厅分类 feed
   */
  getLvideoTheaterFeed: (
    custom_album_type: number | string = 1,
    cursor = 0,
    count = 12
  ): Promise<any> => {
    return request.get(urls.lvideo_theater_feed, {
      params: { custom_album_type, cursor, count }
    })
  },

  /**
   * @description 放映厅相关推荐（详情页更多节目）
   */
  getMediumRelatedFeed: (params: Record<string, string | number>): Promise<any> => {
    return request.get(urls.medium_related_feed, { params })
  },

  /**
   * @description 短剧频道卡片 feed
   */
  getSeriesCardFeed: (offset = 0, count = 16): Promise<any> => {
    return request.get(urls.series_card_feed, {
      params: { offset, count }
    })
  },

  /**
   * @description 小游戏首页模块
   */
  getMicrogameHome: (): Promise<any> => request.get(urls.microgame_home),

  /**
   * @description 小游戏分类
   */
  getMicrogameCategories: (): Promise<any> =>
    request.get(urls.microgame_categories),

  /**
   * @description 小游戏模块列表（今日推荐 / 新游速递 / 榜单 / 分类精选 / 福利）
   */
  getMicrogameModules: (params: Record<string, string | number> = {}): Promise<any> =>
    request.get(urls.microgame_modules, { params }),

  /**
   * @description 小游戏模块换一换
   */
  changeMicrogameModule: (params: Record<string, string | number>): Promise<any> =>
    request.get(urls.microgame_module_change, { params }),

  /**
   * @description 小游戏分类下游戏列表
   */
  getMicrogameCategoryGames: (
    params: Record<string, string | number> = {}
  ): Promise<any> => request.get(urls.microgame_category_games, { params }),

  /**
   * @description 小游戏榜单
   */
  getMicrogameRank: (names: string[], limit = 20, offset = 0): Promise<any> => {
    const params = new URLSearchParams()
    names.forEach((n) => params.append('name[]', n))
    params.append('limit', String(limit))
    params.append('offset', String(offset))
    return request.get(`${urls.microgame_rank}?${params.toString()}`)
  }
}
