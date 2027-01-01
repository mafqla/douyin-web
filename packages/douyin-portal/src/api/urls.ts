export default {
  // ----------------- 登录（passport） -----------------
  // 获取扫码登录二维码
  passport_qrcode: `/aweme/v1/web/passport/web/get_qrcode/`,
  // 轮询扫码登录状态
  passport_check_qrconnect: `/aweme/v1/web/passport/web/check_qrconnect/`,
  // 获取当前登录账号信息（检查登录态）
  passport_account_info: `/aweme/v1/web/passport/account/info/v2/`,
  // 发送短信验证码
  passport_send_code: `/aweme/v1/web/passport/web/send_code/`,
  // 短信验证码登录
  passport_sms_login: `/aweme/v1/web/passport/web/sms_login/`,

  // ----------------- 测试dy-url -----------------
  search: `/aweme/v1/web/general/search/single/`,
  // 搜索 - 视频 / 用户 / 直播
  search_video: `/aweme/v1/web/search/item/`,
  search_user: `/aweme/v1/web/discover/search/`,
  search_live: `/aweme/v1/web/live/search/`,
  //search: `/aweme/v1/web/general/search/stream/`,
  suggest_words: `/aweme/v1/web/api/suggest_words/`,
  //首页视频流,
  home_feed: `/aweme/v2/web/module/feed/`,
  recomend_feed: `/aweme/v1/web/tab/feed/`,
  // 推荐页视频流（兼容旧路径）
  tab_feed_compat: `/aweme/v1/web/web/tab/feed/`,
  video_detail: `/aweme/v1/web/aweme/detail/`,
  // 批量视频详情
  multi_video_detail: `/aweme/v1/web/multi/aweme/detail/`,
  video_related: `/aweme/v1/web/aweme/related/`,
  // 长视频详情 / 元信息
  long_video_detail: `/aweme/v1/web/long/video/detail/`,
  long_video_meta: `/aweme/v1/web/long/video/meta/`,
  // 视频弹幕
  danmaku_list: `/aweme/v1/web/danmaku/list/`,
  danmaku_get_v2: `/aweme/v1/web/danmaku/get_v2/`,
  danmaku_conf: `/aweme/v1/web/danmaku/conf/get/`,
  danmaku_conf_set: `/aweme/v1/web/danmaku/conf/set/`,
  danmaku_post_v2: `/aweme/v1/web/danmaku/post_v2/`,
  danmaku_digg: `/aweme/v1/web/danmaku/digg/`,
  danmaku_delete_v2: `/aweme/v1/web/danmaku/delete_v2/`,
  danmaku_report: `/aweme/v1/web/danmaku/report/`,
  // 壁纸作品信息
  wallpaper_item: `/aweme/v1/web/wallpaper/item/`,
  // 已看作品锚点信息
  watched_anchors: `/aweme/v1/web/watched/anchors/`,
  // 点赞 / 取消点赞（写操作）
  digg_item: `/aweme/v1/web/commit/item/digg/`,

  //用户信息
  user_info: `/aweme/v1/web/user/profile/self/`,
  //其他用户信息
  user_other_info: `/aweme/v1/web/user/profile/other/`,
  // 社交关系计数
  social_count: `/aweme/v1/web/social/count/`,
  // 当前用户设置
  user_settings: `/aweme/v1/web/user/settings/`,
  // 默认首页 / 登录态设置（返回 set_info，含 landing_mode）
  user_landing_settings: `/aweme/v1/web/get/user/settings/`,
  // 修改用户设置（默认首页 landing_mode、AI 入口 ai_entry_closed 等）
  set_user_settings: `/aweme/v1/web/set/user/settings`,
  // 创作者面板入口 / 权限信息
  user_dashboard: `/aweme/v1/web/user/dashboard/`,
  //关注分类计数
  following_category_count: `/aweme/v1/web/user/following/category/count/`,
  //关注的作者列表
  following_author: `/aweme/v1/web/user/following/author/`,
  //用户作品列表
  user_post: `/aweme/v1/web/aweme/post/`,
  //用户当前的作品列表
  user_locate_post: `/aweme/v1/web/locate/post/`,

  //用户创建的合集
  user_mix: `/aweme/v1/web/mix/list/`,
  // 用户创建的合集详细信息（视频列表）
  user_mix_detail: `/aweme/v1/web/mix/aweme/`,
  // 合集详情
  mix_detail: `/aweme/v1/web/mix/detail/`,
  //用户的点赞列表
  user_like: `/aweme/v1/web/aweme/favorite/`,
  //用户收藏夹列表
  user_collect_folder: `/aweme/v1/web/collects/list/`,
  //用户收藏夹详细信息
  user_collect_folder_detail: `/aweme/v1/web/collects/video/list/`,
  //用户的收藏视频列表
  user_collect_video: `/aweme/v1/web/aweme/listcollection/`,
  //用户收藏的音乐列表
  user_collect_music: `/aweme/v1/web/music/listcollection/`,
  //用户收藏的合集列表
  user_collect_mix: `/aweme/v1/web/mix/listcollection/`,
  //用户的关注列表
  user_follow: `/aweme/v1/web/user/following/list/`,
  //用户的粉丝列表
  user_fans: `/aweme/v1/web/user/follower/list/`,
  //用户观看记录
  user_record_video: `/aweme/v1/web/history/read/`,
  user_record_vs: `/aweme/v1/web/lvideo/query/history/`,
  user_record_live: `/aweme/v1/web/webcast/history/feed/`,
  // 我的页 - 推荐列表（仅互相关注的人可见）
  user_recommend_list: `/aweme/v1/web/familiar/recommend/feed/`,
  // 我的页 - 我的预约
  user_appointment_list: `/aweme/v1/web/user/appointment/list/`,
  // 我的页 - AI 笔记
  ai_note_list: `/aweme/v1/web/douyin/select/study/ai_assistant/note/list`,
  //用户页搜索
  user_home_search: `/aweme/v1/web/home/search/item/`,
  //评论
  comment_list: `/aweme/v1/web/comment/list/`,
  //评论回复
  comnet_reply: `/aweme/v1/web/comment/list/reply/`,

  // 底部栏热门
  footer_link: '/aweme/v1/web/seo/inner/link/',
  // 表情列表
  emoji_list: '/aweme/v1/web/emoji/list/',
  // 收藏 / 自定义表情
  emoticon_trending: '/aweme/v1/web/im/resources/emoticon/trending',
  // 自定义 / 收藏表情列表
  sticker_aggregation: '/aweme/v1/web/im/resource/list/aggregation',
  // 搜索表情
  emoticon_search: '/aweme/v1/web/im/resource/emoticon/search',

  //搜索框热搜
  hot_search: '/aweme/v1/web/hot/search/list/',
  // 热搜词相关视频
  hot_search_video: '/aweme/v1/web/hot/search/video/list/',
  //搜索建议
  search_sug: '/aweme/v1/web/search/sug/',
  // 话题 / 挑战搜索、详情、视频列表
  challenge_search: '/aweme/v1/web/challenge/search/',
  challenge_detail: '/aweme/v1/web/challenge/detail/',
  challenge_aweme: '/aweme/v1/web/challenge/aweme/',
  // 精选页频道标签
  home_channel_setting: '/aweme/v1/web/home/channel/setting/',
  // 当前请求设备 / 用户查询信息
  query_user: '/aweme/v1/web/query/user/',
  // 当前 IP 归属地
  query_ip_location: '/aweme/v1/web/query/ip/location/',
  // 省份列表
  area_province_list: '/aweme/v1/web/area/province/list/',
  // AB 实验参数
  ab_params: '/aweme/v1/web/ab/params/',
  // 放映厅剧场 Banner / 活动列表
  lvideo_theater_banner: '/aweme/v1/web/lvideo/theater/banner/',
  lvideo_spring_list: '/aweme/v1/web/lvideo/spring/list/',

  //用户访客记录
  user_visited_list: '/aweme/v1/web/view/user/visited/list/',
  //稍后再看列表
  watch_later_list: '/aweme/v1/web/watchlater/list/',
  // IM关系列表（分享好友列表）
  im_relation_list: '/aweme/v1/web/im/spotlight/relation/',
  // 私信会话列表
  im_conversations: '/aweme/v1/web/im/conversations/',
  // 会话历史消息
  im_messages: '/aweme/v1/web/im/messages/',
  // 发送私信消息
  im_message_send: '/aweme/v1/web/im/message/send/',
  // 发起群聊可选联系人
  im_contacts: '/aweme/v1/web/im/contacts/',
  // 发起单聊（创建会话）
  im_conversation_create: '/aweme/v1/web/im/conversation/create/',
  // @用户列表
  at_list: '/aweme/v1/web/familiar/atlist/',
  // 短剧列表
  series_list: '/aweme/v1/web/series/list/',
  // 收藏的短剧
  series_collections: '/aweme/v1/web/series/collections/',
  // 短剧 / 系列详情
  series_detail: '/aweme/v1/web/series/detail/',
  // 短剧 / 系列视频列表
  series_aweme: '/aweme/v1/web/series/aweme/',
  // 私密作品列表
  private_aweme: '/aweme/v1/web/private/aweme/',
  // 关注视频流
  follow_feed: '/aweme/v1/web/follow/feed/',
  // 朋友页视频流
  friend_feed: '/aweme/v1/web/familiar/feed/',
  // 朋友页推荐好友列表
  friend_recommend_users: '/aweme/v1/web/user/recommend/',
  // 朋友页移除推荐好友（上游路径不接受末尾斜杠）
  friend_dislike_user: '/aweme/v1/web/recommend/user/dislike',
  // 关注直播列表
  follow_live_feed: '/webcast/web/feed/follow/',
  // 移除粉丝
  remove_follower: '/aweme/v1/web/user/follower/remove/',
  // 关注/取消关注用户
  follow_user: '/aweme/v1/web/commit/follow/user/',
  // 音乐详情 / 音乐下的视频列表
  music_detail: '/aweme/v1/web/music/detail/',
  music_aweme: '/aweme/v1/web/music/aweme/',
  // 获取二维码
  qrcode_info: '/aweme/v1/web/fancy/qrcode/info/',
  // 通过房间ID获取直播推流 / 房间信息
  live_room_info: '/aweme/v1/web/webcast/room/info_by_scene/',
  // 直播频道 feed / 更多直播
  live_feed: '/aweme/v1/web/webcast/feed/',
  // 直播频道分类房间列表（/categorynew/4_101~108 与“更多直播”分类）
  live_partition_rooms: '/aweme/v1/web/webcast/web/partition/detail/room/v2/',
  // 进入直播间 / 房间详情与推拉流
  live_room_enter: '/aweme/v1/web/webcast/room/web/enter/',
  // 直播间礼物面板
  live_gift_list: '/aweme/v1/web/webcast/gift/list/',
  // 直播间互动配置
  live_interaction_info: '/aweme/v1/web/webcast/room/interaction/info/',
  // 直播间实时弹幕/聊天消息
  live_im_fetch: '/aweme/v1/web/webcast/im/fetch/',
  // 直播间在线观众榜单
  live_audience_rank: '/aweme/v1/web/webcast/ranklist/audience/',
  // 放映厅分类 feed
  lvideo_theater_feed: '/aweme/v1/web/lvideo/theater/feed/',
  medium_related_feed: '/aweme/v1/web/medium_related/feed/',
  // 短剧频道卡片 feed
  series_card_feed: '/aweme/v1/web/series/card/feed/',
  // 小游戏 gamehub
  microgame_home: '/aweme/v1/web/mgplatform/api/apps/gamehub/home',
  microgame_categories: '/aweme/v1/web/mgplatform/api/apps/gamehub/categories',
  microgame_modules: '/aweme/v1/web/mgplatform/api/apps/gamehub/modules',
  microgame_module_change: '/aweme/v1/web/mgplatform/api/apps/gamehub/module/change',
  microgame_category_games: '/aweme/v1/web/mgplatform/api/apps/gamehub/category/games',
  microgame_rank: '/aweme/v1/web/mgplatform/api/apps/gamehub/rank',

  // ----------------- 通知 -----------------
  // 通知列表
  notice_list: '/aweme/v1/web/notice/',
  // 各分区未读数
  notice_count: '/aweme/v1/web/notice/count/',
  // 单条通知详情
  notice_detail: '/aweme/v1/web/notice/detail/',
  // 点赞通知下的点赞用户列表（参数名是 notice_id）
  notice_digg_list: '/aweme/v1/web/notice/digg/list/',
  // 作品通知（「赞了你的作品」）下的点赞用户列表
  favorite_list: '/aweme/v1/web/favorite/list/',
  // 删除一条通知（写操作）
  notice_del: '/aweme/v1/web/notice/del/'
  // ----------------- 测试dy-url -----------------
}