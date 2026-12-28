import type { ApiCategory } from '@/types/api'

/**
 * 抖音 API 注册表
 * 与 douyin-api 的 docs/API.md（2026-12-28 版本）及 api/ 下实际路由逐条对齐
 * 默认前缀为 /aweme/v1/web，精选页瀑布流使用 /aweme/v2/web，直播关注 Feed 无前缀
 * 必填标记以后端代码是否强制校验为准，后端有默认值的参数在描述中注明默认值
 */
export const apiRegistry: ApiCategory[] = [
  {
    id: 'feed',
    name: '首页/推荐',
    description: '获取首页和推荐页的视频流',
    icon: 'Home',
    apis: [
      {
        id: 'homeFeed',
        name: '获取首页视频流',
        description: '获取精选页瀑布流视频数据，支持分页和分类筛选；同时挂载 /aweme/v2/web/module/feed/',
        url: '/aweme/v1/web/module/feed/',
        method: 'GET',
        params: [
          { name: 'count', type: 'number', required: false, description: '获取数量，后端默认 20', example: '20' },
          { name: 'refresh_index', type: 'number', required: false, description: '刷新索引，后端默认 1，首次传 1', example: '1' },
          {
            name: 'tag_id',
            type: 'string',
            required: false,
            description: '分类标签 ID（可选）',
            example: '',
            enum: [
              { label: '美食', value: '300204' },
              { label: '游戏', value: '300205' },
              { label: '二次元', value: '300206' },
              { label: '体育', value: '300207' },
              { label: '音乐', value: '300209' },
              { label: '知识', value: '300213' },
              { label: '小剧场', value: '300214' },
              { label: '影视', value: '300215' },
              { label: '生活', value: '300216' },
              { label: '亲子', value: '300217' },
              { label: '汽车', value: '300218' },
              { label: '三农', value: '300219' },
              { label: '动物', value: '300220' },
              { label: '旅行', value: '300221' },
              { label: '美妆穿搭', value: '300222' }
            ]
          },
          { name: 'presented_ids', type: 'string', required: false, description: '已展示过的视频 ID 列表，默认空', example: '' },
          { name: 'filter_gids', type: 'string', required: false, description: '需要过滤的视频 ID，默认空', example: '' },
          { name: 'is_active_tab', type: 'boolean', required: false, description: '是否当前激活标签页，后端默认 false', example: 'false' },
          { name: 'active_id', type: 'string', required: false, description: '当前激活的频道 / 标签 ID，默认空', example: '' }
        ],
        responseType: 'IhomeFeedRes',
        responseFields: [
          {
            name: 'aweme_list',
            type: 'array',
            description: '视频列表',
            children: [
              { name: 'aweme_id', type: 'string', description: '视频唯一ID' },
              { name: 'desc', type: 'string', description: '视频描述/标题' },
              { name: 'create_time', type: 'number', description: '创建时间戳' },
              {
                name: 'author',
                type: 'object',
                description: '作者信息',
                children: [
                  { name: 'uid', type: 'string', description: '用户ID' },
                  { name: 'nickname', type: 'string', description: '用户昵称' },
                  { name: 'sec_uid', type: 'string', description: '用户加密ID' },
                  { name: 'avatar_thumb', type: 'object', description: '头像缩略图' }
                ]
              },
              {
                name: 'video',
                type: 'object',
                description: '视频信息',
                children: [
                  { name: 'play_addr', type: 'object', description: '播放地址' },
                  { name: 'cover', type: 'object', description: '封面图' },
                  { name: 'duration', type: 'number', description: '视频时长(毫秒)' },
                  { name: 'width', type: 'number', description: '视频宽度' },
                  { name: 'height', type: 'number', description: '视频高度' }
                ]
              },
              {
                name: 'statistics',
                type: 'object',
                description: '统计数据',
                children: [
                  { name: 'digg_count', type: 'number', description: '点赞数' },
                  { name: 'comment_count', type: 'number', description: '评论数' },
                  { name: 'collect_count', type: 'number', description: '收藏数' },
                  { name: 'share_count', type: 'number', description: '分享数' }
                ]
              }
            ]
          },
          { name: 'has_more', type: 'boolean', description: '是否有更多数据' },
          { name: 'cursor', type: 'number', description: '下一页游标' }
        ]
      },
      {
        id: 'getRecommendFeed',
        name: '获取推荐页视频',
        description: '获取推荐页视频流，后端固定传 refresh_index=2',
        url: '/aweme/v1/web/tab/feed/',
        method: 'GET',
        params: [
          { name: 'count', type: 'number', required: false, description: '获取数量，建议 6~10', example: '10' }
        ],
        responseType: 'IrecommendFeedRes',
        responseFields: [
          { name: 'aweme_list', type: 'array', description: '视频列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'number', description: '分页游标' }
        ]
      },
      {
        id: 'getTabFeedCompat',
        name: '获取推荐页视频（兼容旧路径）',
        description: '兼容路径 /web/tab/feed/，实际请求上游 /aweme/v1/web/tab/feed/',
        url: '/aweme/v1/web/web/tab/feed/',
        method: 'GET',
        params: [
          { name: 'count', type: 'number', required: false, description: '获取数量', example: '10' },
          { name: 'refresh_index', type: 'number', required: false, description: '刷新索引', example: '1' }
        ],
        responseType: 'IrecommendFeedRes',
        responseFields: [
          { name: 'aweme_list', type: 'array', description: '视频列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'number', description: '分页游标' }
        ]
      }
    ]
  },
  {
    id: 'passport',
    name: '登录认证',
    description: '抖音网页扫码登录、短信登录与账号信息',
    icon: 'LogIn',
    apis: [
      {
        id: 'getPassportQrcode',
        name: '获取登录二维码',
        description: '获取抖音网页登录二维码（扫码登录第一步），使用独立匿名会话（不携带本地已登录 sessionid）；data.qrcode 为 PNG 的 base64，data.token 用于轮询扫码状态，data.expire_time 为二维码过期时间；若 data.is_frontier=true 表示上游返回的是安全校验二维码，不应作为登录二维码展示',
        url: '/aweme/v1/web/passport/web/get_qrcode/',
        method: 'GET',
        params: [
          { name: 'next', type: 'string', required: false, description: '登录成功后跳转地址', example: 'https://www.douyin.com/' }
        ],
        responseType: 'IPassportQrcodeRes',
        responseFields: [
          { name: 'message', type: 'string', description: '上游消息' },
          {
            name: 'data',
            type: 'object',
            description: '二维码数据',
            children: [
              { name: 'qrcode', type: 'string', description: '二维码 PNG 的 base64' },
              { name: 'token', type: 'string', description: '轮询扫码状态用的 token' },
              { name: 'qrcode_index_url', type: 'string', description: '二维码索引地址' },
              { name: 'expire_time', type: 'number', description: '二维码过期时间（秒级时间戳），前端可据此在到期时提示「二维码失效，点击刷新」' },
              { name: 'is_frontier', type: 'boolean', description: '是否为安全校验二维码（true 时非正常登录二维码）' },
              { name: 'error_code', type: 'number', description: '错误码，0 表示成功' },
              { name: 'description', type: 'string', description: '错误描述' },
              { name: 'copywriting', type: 'string', description: '扫码提示文案（JSON 字符串）' }
            ]
          }
        ],
        auth: 'none',
        tags: ['登录'],
        remark: '同时提供无前缀别名 /passport/web/get_qrcode/；若 data.is_frontier=true 说明上游返回安全校验二维码，不应展示为登录二维码'
      },
      {
        id: 'checkPassportQrconnect',
        name: '轮询扫码登录状态',
        description: '使用 get_qrcode 返回的 token 轮询扫码状态（扫码登录第二步），使用独立匿名会话；status 为 expired 时前端展示「二维码失效，点击刷新」；风险环境下上游可能返回 error_code=4031',
        url: '/aweme/v1/web/passport/web/check_qrconnect/',
        method: 'GET',
        params: [
          { name: 'token', type: 'string', required: true, description: '二维码 token（来自 get_qrcode 的 data.token）', example: '92caeef2fe4d16ab68abfe9e20457480_lf' },
          { name: 'next', type: 'string', required: false, description: '登录成功后跳转地址', example: 'https://www.douyin.com/' }
        ],
        responseType: 'IPassportCheckQrconnectRes',
        responseFields: [
          { name: 'message', type: 'string', description: '上游消息' },
          {
            name: 'data',
            type: 'object',
            description: '扫码状态',
            children: [
              {
                name: 'status',
                type: 'string',
                description: '扫码状态',
                children: [
                  { name: 'new', type: 'string', description: '未扫码' },
                  { name: 'scaned', type: 'string', description: '已扫码，等待手机确认' },
                  { name: 'confirmed', type: 'string', description: '已确认登录' },
                  { name: 'expired', type: 'string', description: '二维码已失效（前端提示「二维码失效，点击刷新」）' }
                ]
              },
              { name: 'error_code', type: 'number', description: '错误码，4031 表示触发上游安全风控' },
              { name: 'description', type: 'string', description: '错误描述' },
              { name: 'redirect_url', type: 'string', description: '登录成功后的跳转地址' }
            ]
          }
        ],
        auth: 'none',
        tags: ['登录']
      },
      {
        id: 'getPassportAccountInfo',
        name: '获取登录账号信息',
        description: '获取当前登录账号信息，可用于检查 Cookie 登录态是否有效',
        url: '/aweme/v1/web/passport/account/info/v2/',
        method: 'GET',
        params: [],
        responseType: 'IPassportAccountInfoRes',
        responseFields: [
          {
            name: 'data',
            type: 'object',
            description: '账号信息',
            children: [
              { name: 'name', type: 'string', description: '用户名' },
              { name: 'avatar_url', type: 'string', description: '头像地址' },
              { name: 'mobile', type: 'string', description: '脱敏手机号' },
              { name: 'email', type: 'string', description: '邮箱' },
              { name: 'country_code', type: 'number', description: '国家区号' },
              { name: 'description', type: 'string', description: '错误描述' },
              { name: 'error_code', type: 'number', description: '错误码' }
            ]
          }
        ],
        auth: 'login',
        tags: ['登录']
      },
      {
        id: 'sendPassportSmsCode',
        name: '发送短信验证码',
        description: '发送手机短信验证码（会真实发送短信，请谨慎调用）',
        url: '/aweme/v1/web/passport/web/send_code/',
        method: 'POST',
        params: [
          { name: 'mobile', type: 'string', required: true, description: '手机号', example: '13800138000', location: 'body' },
          { name: 'type', type: 'string', required: false, description: '验证码类型，默认 7（网页登录验证码）', example: '7', location: 'body' }
        ],
        responseType: 'IPassportSendCodeRes',
        responseFields: [
          { name: 'message', type: 'string', description: '上游消息' },
          {
            name: 'data',
            type: 'object',
            description: '发送结果',
            children: [
              { name: 'error_code', type: 'number', description: '错误码，非 0 表示失败' },
              { name: 'description', type: 'string', description: '错误描述' }
            ]
          }
        ],
        auth: 'none',
        tags: ['登录', '写操作'],
        remark: '写操作：会真实发送短信，仅在用户主动点击「获取验证码」时调用'
      },
      {
        id: 'passportSmsLogin',
        name: '短信验证码登录',
        description: '使用手机号和短信验证码登录，成功后后端会自动把 Cookie 写回本地 config/cookie.json',
        url: '/aweme/v1/web/passport/web/sms_login/',
        method: 'POST',
        params: [
          { name: 'mobile', type: 'string', required: true, description: '手机号', example: '13800138000', location: 'body' },
          { name: 'code', type: 'string', required: true, description: '短信验证码', example: '123456', location: 'body' },
          { name: 'type', type: 'string', required: false, description: '验证码类型，默认 7', example: '7', location: 'body' },
          { name: 'need_frozen_user', type: 'string', required: false, description: '是否需要冻结用户，默认 0', example: '0', location: 'body' }
        ],
        responseType: 'IPassportSmsLoginRes',
        responseFields: [
          { name: 'message', type: 'string', description: '上游消息' },
          {
            name: 'data',
            type: 'object',
            description: '登录结果',
            children: [
              { name: 'error_code', type: 'number', description: '错误码，非 0 表示失败' },
              { name: 'description', type: 'string', description: '错误描述' }
            ]
          }
        ],
        auth: 'none',
        tags: ['登录', '写操作'],
        remark: '写操作：会触发真实登录并更新后端本地 Cookie，登录后请调用 /user/profile/self/ 验证登录态'
      }
    ]
  },
  {
    id: 'notice',
    name: '消息通知',
    description: '通知列表、未读数、详情、点赞用户列表与删除通知',
    icon: 'Bell',
    apis: [
      {
        id: 'getNoticeList',
        name: '获取通知列表',
        description: '获取当前登录账号的消息通知列表（后端已将 notice_list_v2 回填到 notice_list）',
        url: '/aweme/v1/web/notice/',
        method: 'GET',
        params: [
          {
            name: 'notice_group',
            type: 'string',
            required: false,
            description: '通知分组，默认 700（全部）；也支持别名',
            example: 'all',
            enum: [
              { label: '全部', value: 'all' },
              { label: '新粉丝', value: 'fans' },
              { label: '@我的', value: 'mentions' },
              { label: '评论', value: 'comments' },
              { label: '点赞', value: 'diggs' },
              { label: '弹幕', value: 'danmaku' }
            ]
          },
          { name: 'count', type: 'number', required: false, description: '每页数量，默认 10', example: '10' },
          { name: 'min_time', type: 'number', required: false, description: '翻页游标（毫秒时间戳），首次传 0', example: '0' },
          { name: 'max_time', type: 'number', required: false, description: '翻页游标（毫秒时间戳），首次传 0', example: '0' },
          { name: 'is_new_notice', type: 'number', required: false, description: '是否只取新通知，默认 1', example: '1' },
          { name: 'is_mark_read', type: 'number', required: false, description: '是否标记为已读，默认 1；传 0 可避免标记已读', example: '0' }
        ],
        responseType: 'INoticeListRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          { name: 'notice_list', type: 'array', description: '通知列表（与 notice_list_v2 内容一致）' },
          { name: 'notice_list_v2', type: 'array', description: '上游返回的通知列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'min_time', type: 'number', description: '下一页翻页游标' },
          { name: 'max_time', type: 'number', description: '下一页翻页游标' },
          { name: 'total', type: 'number', description: '通知总数' }
        ],
        auth: 'login',
        tags: ['通知']
      },
      {
        id: 'getNoticeCount',
        name: '获取通知未读数',
        description: '获取通知未读数（评论/@、点赞、粉丝等分区计数）',
        url: '/aweme/v1/web/notice/count/',
        method: 'GET',
        params: [
          { name: 'is_new_notice', type: 'number', required: false, description: '是否只取新通知，默认 1', example: '1' },
          { name: 'need_social_count', type: 'number', required: false, description: '是否需要社交计数，默认 1', example: '1' }
        ],
        responseType: 'INoticeCountRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          { name: 'comment_count', type: 'number', description: '评论 / @ 未读数' },
          { name: 'digg_count', type: 'number', description: '点赞未读数' },
          { name: 'follower_count', type: 'number', description: '新粉丝未读数' }
        ],
        auth: 'login',
        tags: ['通知']
      },
      {
        id: 'getNoticeDetail',
        name: '获取通知详情',
        description: '获取单条通知详情',
        url: '/aweme/v1/web/notice/detail/',
        method: 'GET',
        params: [
          { name: 'notice_id_str', type: 'string', required: true, description: '通知 ID（取自通知列表的 nid_str）', example: '1234567890' },
          { name: 'notice_id', type: 'string', required: false, description: 'notice_id_str 的兼容别名', example: '1234567890' }
        ],
        responseType: 'INoticeDetailRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          { name: 'notice', type: 'object', description: '通知详情' },
          { name: 'aweme', type: 'object', description: '关联的视频信息' },
          { name: 'comments', type: 'array', description: '关联的评论列表' },
          { name: 'user_list', type: 'array', description: '关联的用户列表' }
        ],
        auth: 'login',
        tags: ['通知']
      },
      {
        id: 'getNoticeDiggList',
        name: '获取点赞通知用户列表',
        description: '获取某条点赞通知下的点赞用户列表',
        url: '/aweme/v1/web/notice/digg/list/',
        method: 'GET',
        params: [
          { name: 'notice_id', type: 'string', required: true, description: '点赞通知 ID（注意参数名是 notice_id，不是 notice_id_str）', example: '1234567890' },
          { name: 'is_new_notice', type: 'number', required: false, description: '是否只取新通知，默认 1', example: '1' },
          { name: 'is_mark_read', type: 'number', required: false, description: '是否标记已读，默认 1；传 0 不标记', example: '0' },
          { name: 'count', type: 'number', required: false, description: '每页数量，默认 20', example: '20' },
          { name: 'max_time', type: 'number', required: false, description: '翻页游标，首次传 0', example: '0' },
          { name: 'min_time', type: 'number', required: false, description: '翻页游标，首次传 0', example: '0' }
        ],
        responseType: 'INoticeDiggListRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          { name: 'user_list', type: 'array', description: '点赞用户列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'total', type: 'number', description: '总数' }
        ],
        auth: 'login',
        tags: ['通知'],
        remark: '注意参数名是 notice_id，不是 notice_id_str'
      },
      {
        id: 'deleteNotice',
        name: '删除一条通知',
        description: '删除一条通知（写操作，请谨慎调用）',
        url: '/aweme/v1/web/notice/del/',
        method: 'POST',
        params: [
          { name: 'notice_id_str', type: 'string', required: true, description: '通知 ID', example: '1234567890', location: 'body' },
          { name: 'action_type', type: 'string', required: false, description: '删除动作类型，默认 0', example: '0', location: 'body' }
        ],
        responseType: 'INoticeDelRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          { name: 'status_msg', type: 'string', description: '状态描述' }
        ],
        auth: 'login',
        tags: ['通知', '写操作'],
        remark: '写操作：调用前请确认通知 ID'
      }
    ]
  },
  {
    id: 'search',
    name: '搜索与话题',
    description: '搜索视频、用户、热搜、话题等内容',
    icon: 'Search',
    apis: [
      {
        id: 'search',
        name: '综合搜索',
        description: '根据关键词搜索视频、用户等内容',
        url: '/aweme/v1/web/general/search/single/',
        method: 'GET',
        params: [
          { name: 'keyword', type: 'string', required: true, description: '搜索关键词', example: '美食' },
          { name: 'offset', type: 'number', required: false, description: '偏移量', example: '0' },
          { name: 'count', type: 'number', required: false, description: '数量，默认 15', example: '20' },
          {
            name: 'filter_selected',
            type: 'string',
            required: false,
            description: '筛选条件（JSON 字符串）：sort_type / public_time / filter_duration / search_range / content_type',
            example: '{"sort_type":0,"public_time":0,"filter_duration":"","search_range":"0","content_type":"0"}'
          },
          { name: 'is_filter_search', type: 'number', required: false, description: '是否启用筛选，1 时才会带上 filter_selected', example: '0' },
          {
            name: 'list_type',
            type: 'string',
            required: false,
            description: '列表类型',
            example: 'single',
            enum: [
              { label: '单列', value: 'single' },
              { label: '双列', value: 'multi' }
            ]
          }
        ],
        responseType: 'SearchResponse',
        responseFields: [
          {
            name: 'data',
            type: 'array',
            description: '搜索结果列表',
            children: [
              { name: 'aweme_info', type: 'object', description: '视频信息' },
              { name: 'user_info', type: 'object', description: '用户信息' }
            ]
          },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'number', description: '分页游标' }
        ]
      },
      {
        id: 'searchSuggest',
        name: '搜索关键词推荐',
        description: '获取搜索关键词推荐列表',
        url: '/aweme/v1/web/api/suggest_words/',
        method: 'GET',
        params: [
          { name: 'query', type: 'string', required: false, description: '搜索词', example: '' },
          { name: 'count', type: 'number', required: false, description: '数量', example: '10' },
          { name: 'from_group_id', type: 'string', required: false, description: '来源分组ID（从视频信息中获取）', example: '' }
        ],
        responseType: 'searchSuggestResponse',
        responseFields: [
          { name: 'suggest_words', type: 'array', description: '推荐词列表' }
        ],
        remark: 'query 为空时只按 from_group_id 返回推荐词，后端固定传 business_id=30068'
      },
      {
        id: 'getSearchSug',
        name: '搜索建议',
        description: '根据关键词获取搜索建议列表（source / from_group_id 由后端固定，传参不生效）',
        url: '/aweme/v1/web/search/sug/',
        method: 'GET',
        params: [
          { name: 'keyword', type: 'string', required: true, description: '搜索关键词', example: '抖音' },
          { name: 'source', type: 'string', required: false, description: '来源（后端固定 aweme_video_web，忽略传参）', example: 'aweme_video_web', deprecated: true },
          { name: 'from_group_id', type: 'string', required: false, description: '来源分组 ID（后端固定 7585517202867047720，忽略传参）', example: '7585517202867047720', deprecated: true }
        ],
        responseType: 'ISearchSugRes',
        responseFields: [
          {
            name: 'sug_list',
            type: 'array',
            description: '建议列表',
            children: [
              { name: 'word', type: 'string', description: '建议词' },
              { name: 'info', type: 'string', description: '附加信息' }
            ]
          }
        ]
      },
      {
        id: 'getHotSearch',
        name: '获取热搜',
        description: '获取热搜榜单列表',
        url: '/aweme/v1/web/hot/search/list/',
        method: 'GET',
        params: [],
        responseType: 'HotSearchRes',
        responseFields: [
          {
            name: 'word_list',
            type: 'array',
            description: '热搜词列表',
            children: [
              { name: 'word', type: 'string', description: '热搜词' },
              { name: 'hot_value', type: 'number', description: '热度值' },
              { name: 'position', type: 'number', description: '排名位置' },
              { name: 'sentence_id', type: 'string', description: '热搜词 ID，可用于查询热搜相关视频' }
            ]
          }
        ]
      },
      {
        id: 'getHotSearchVideoList',
        name: '获取热搜词相关视频',
        description: '获取热搜词相关视频列表（keyword 与 sentence_id 至少传一个）',
        url: '/aweme/v1/web/hot/search/video/list/',
        method: 'GET',
        params: [
          { name: 'keyword', type: 'string', required: false, description: '热搜词（keyword 与 sentence_id 至少传一个）', example: '' },
          { name: 'sentence_id', type: 'string', required: false, description: '热搜词 sentence_id（来自热搜列表）', example: '' },
          { name: 'cursor', type: 'number', required: false, description: '游标，默认 0', example: '0' },
          { name: 'offset', type: 'number', required: false, description: '偏移量，默认取 cursor', example: '0' },
          { name: 'count', type: 'number', required: false, description: '数量，默认 10', example: '10' }
        ],
        responseType: 'ICommonRes',
        responseFields: [
          { name: 'aweme_list', type: 'array', description: '视频列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'number', description: '下一页游标' }
        ],
        remark: '受上游风控与参数完整性影响，可能返回空对象 {}'
      },
      {
        id: 'searchChallenge',
        name: '话题/挑战搜索',
        description: '按关键词搜索话题（挑战）',
        url: '/aweme/v1/web/challenge/search/',
        method: 'GET',
        params: [
          { name: 'keyword', type: 'string', required: true, description: '关键词', example: '旅行' },
          { name: 'cursor', type: 'number', required: false, description: '游标，默认 0', example: '0' },
          { name: 'count', type: 'number', required: false, description: '数量，默认 10', example: '10' },
          { name: 'search_source', type: 'string', required: false, description: '搜索来源，默认 challenge', example: 'challenge' },
          { name: 'query_correct_type', type: 'number', required: false, description: '是否纠错，默认 1', example: '1' }
        ],
        responseType: 'ICommonRes',
        responseFields: [
          { name: 'challenge_list', type: 'array', description: '话题列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'number', description: '下一页游标' }
        ]
      },
      {
        id: 'getChallengeDetail',
        name: '获取话题详情',
        description: '获取话题（挑战）详细信息',
        url: '/aweme/v1/web/challenge/detail/',
        method: 'GET',
        params: [
          { name: 'ch_id', type: 'string', required: true, description: '话题 ID（话题搜索结果的 challenge_info.cid）', example: '1234567890' },
          { name: 'source', type: 'string', required: false, description: '来源，默认 channel_pc_web', example: 'channel_pc_web' }
        ],
        responseType: 'ICommonRes',
        responseFields: [
          {
            name: 'challenge_info',
            type: 'object',
            description: '话题信息',
            children: [
              { name: 'cid', type: 'string', description: '话题 ID' },
              { name: 'cha_name', type: 'string', description: '话题名称' },
              { name: 'desc', type: 'string', description: '话题描述' },
              { name: 'user_count', type: 'number', description: '参与人数' },
              { name: 'view_count', type: 'number', description: '播放量' }
            ]
          }
        ],
        remark: '受上游风控影响，可能返回空对象 {}'
      },
      {
        id: 'getChallengeAweme',
        name: '获取话题下的视频列表',
        description: '获取指定话题下的视频列表',
        url: '/aweme/v1/web/challenge/aweme/',
        method: 'GET',
        params: [
          { name: 'ch_id', type: 'string', required: true, description: '话题 ID', example: '1234567890' },
          { name: 'cursor', type: 'number', required: false, description: '游标，默认 0', example: '0' },
          { name: 'offset', type: 'number', required: false, description: '偏移量，默认等于 cursor', example: '0' },
          { name: 'count', type: 'number', required: false, description: '数量，默认 12', example: '12' },
          { name: 'query_type', type: 'number', required: false, description: '查询类型，默认 0', example: '0' },
          { name: 'sort_type', type: 'number', required: false, description: '排序类型，默认 0', example: '0' }
        ],
        responseType: 'ICommonRes',
        responseFields: [
          { name: 'aweme_list', type: 'array', description: '视频列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'number', description: '下一页游标' }
        ],
        remark: '受上游风控影响，可能返回空对象 {}'
      }
    ]
  },
  {
    id: 'video',
    name: '视频与弹幕',
    description: '视频详情、批量详情、长视频、评论、弹幕与点赞',
    icon: 'Video',
    apis: [
      {
        id: 'getVideoDetail',
        name: '获取视频详情',
        description: '根据视频ID获取视频详细信息',
        url: '/aweme/v1/web/aweme/detail/',
        method: 'GET',
        params: [
          { name: 'aweme_id', type: 'string', required: true, description: '视频ID', example: '7123456789012345678' }
        ],
        responseType: 'IVideoDetailRes',
        responseFields: [
          {
            name: 'aweme_detail',
            type: 'object',
            description: '视频详情',
            children: [
              { name: 'aweme_id', type: 'string', description: '视频ID' },
              { name: 'desc', type: 'string', description: '视频描述' },
              { name: 'author', type: 'object', description: '作者信息' },
              { name: 'video', type: 'object', description: '视频信息' },
              { name: 'music', type: 'object', description: '背景音乐' },
              { name: 'statistics', type: 'object', description: '统计数据' },
              { name: 'status', type: 'object', description: '视频状态' }
            ]
          }
        ]
      },
      {
        id: 'getMultiVideoDetail',
        name: '批量获取视频详情',
        description: '一次获取多个视频的详情，aweme_ids 支持 JSON 数组字符串或逗号分隔字符串',
        url: '/aweme/v1/web/multi/aweme/detail/',
        method: 'GET',
        params: [
          { name: 'aweme_ids', type: 'string', required: true, description: '视频 ID 列表（JSON 数组或逗号分隔）', example: '["7722066617496068314"]' },
          { name: 'request_source', type: 'number', required: false, description: '请求来源，默认 0', example: '0' }
        ],
        responseType: 'ICommonRes',
        responseFields: [
          { name: 'aweme_list', type: 'array', description: '视频详情列表' },
          { name: 'filter_list', type: 'array', description: '被过滤的视频列表' }
        ]
      },
      {
        id: 'getVideoRelated',
        name: '获取相关推荐',
        description: '获取视频相关推荐列表',
        url: '/aweme/v1/web/aweme/related/',
        method: 'GET',
        params: [
          { name: 'aweme_id', type: 'string', required: true, description: '视频ID', example: '7123456789012345678' },
          { name: 'count', type: 'string', required: false, description: '获取数量，首次建议 20', example: '20' },
          { name: 'filterGids', type: 'string', required: false, description: '过滤的视频ID（逗号分隔）', example: '' },
          { name: 'refresh_index', type: 'string', required: false, description: '刷新索引，首次传 1', example: '1' }
        ],
        responseType: 'IRelatedVideoRes',
        responseFields: [
          { name: 'aweme_list', type: 'array', description: '推荐视频列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' }
        ]
      },
      {
        id: 'getLongVideoDetail',
        name: '获取长视频详情',
        description: '获取长视频详情（aweme_id 与 vid 至少传一个）',
        url: '/aweme/v1/web/long/video/detail/',
        method: 'GET',
        params: [
          { name: 'aweme_id', type: 'string', required: false, description: '视频ID', example: '7123456789012345678' },
          { name: 'vid', type: 'string', required: false, description: '长视频 vid', example: '' }
        ],
        responseType: 'ICommonRes',
        responseFields: [{ name: 'aweme_detail', type: 'object', description: '长视频详情' }]
      },
      {
        id: 'getLongVideoMeta',
        name: '获取长视频元信息',
        description: '获取长视频元信息（aweme_id 与 vid 至少传一个）',
        url: '/aweme/v1/web/long/video/meta/',
        method: 'GET',
        params: [
          { name: 'aweme_id', type: 'string', required: false, description: '视频ID', example: '7123456789012345678' },
          { name: 'vid', type: 'string', required: false, description: '长视频 vid', example: '' }
        ],
        responseType: 'ICommonRes',
        responseFields: [{ name: 'aweme_meta', type: 'object', description: '长视频元信息' }]
      },
      {
        id: 'getCommentList',
        name: '获取评论列表',
        description: '获取视频评论列表',
        url: '/aweme/v1/web/comment/list/',
        method: 'GET',
        params: [
          { name: 'aweme_id', type: 'string', required: true, description: '视频ID', example: '7123456789012345678' },
          { name: 'cursor', type: 'number', required: false, description: '分页游标，首次 0，之后取上次 count 累计值', example: '0' },
          { name: 'count', type: 'number', required: false, description: '每页数量，建议 20', example: '20' }
        ],
        responseType: 'ICommentListRes',
        responseFields: [
          {
            name: 'comments',
            type: 'array',
            description: '评论列表',
            children: [
              { name: 'cid', type: 'string', description: '评论ID' },
              { name: 'text', type: 'string', description: '评论内容' },
              { name: 'create_time', type: 'number', description: '评论时间' },
              { name: 'digg_count', type: 'number', description: '点赞数' },
              { name: 'reply_comment_total', type: 'number', description: '回复数' },
              { name: 'user', type: 'object', description: '评论用户信息' }
            ]
          },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'number', description: '下一页游标' },
          { name: 'total', type: 'number', description: '评论总数' }
        ]
      },
      {
        id: 'getCommentReply',
        name: '获取评论回复',
        description: '获取评论的回复列表',
        url: '/aweme/v1/web/comment/list/reply/',
        method: 'GET',
        params: [
          { name: 'item_id', type: 'string', required: true, description: '视频ID', example: '7123456789012345678' },
          { name: 'comment_id', type: 'string', required: true, description: '评论ID', example: '7123456789012345678' },
          { name: 'cursor', type: 'number', required: false, description: '分页游标，首次 0', example: '0' },
          { name: 'count', type: 'number', required: false, description: '每页数量，建议 10', example: '10' }
        ],
        responseType: 'ICommentReplyRes',
        responseFields: [
          { name: 'comments', type: 'array', description: '回复列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'number', description: '下一页游标' }
        ]
      },
      {
        id: 'getDanmakuList',
        name: '获取弹幕列表（分页）',
        description: '获取视频弹幕分页列表',
        url: '/aweme/v1/web/danmaku/list/',
        method: 'GET',
        params: [
          { name: 'item_id', type: 'string', required: true, description: '视频ID（兼容 aweme_id）', example: '7722066617496068314' },
          { name: 'cursor', type: 'number', required: false, description: '游标，默认 0', example: '0' },
          { name: 'count', type: 'number', required: false, description: '每页数量，默认 20', example: '20' }
        ],
        responseType: 'IDanmakuListRes',
        responseFields: [
          { name: 'danmaku_list', type: 'array', description: '弹幕列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'number', description: '下一页游标' },
          { name: 'total', type: 'number', description: '弹幕总数' }
        ]
      },
      {
        id: 'getDanmakuV2',
        name: '获取弹幕数据（全量/旧版）',
        description: '获取视频弹幕全量数据（旧版接口）',
        url: '/aweme/v1/web/danmaku/get_v2/',
        method: 'GET',
        params: [
          { name: 'item_id', type: 'string', required: true, description: '视频ID（兼容 aweme_id）', example: '7722066617496068314' },
          { name: 'duration', type: 'number', required: false, description: '视频时长（毫秒），默认 60000', example: '60000' },
          { name: 'enable_topic', type: 'number', required: false, description: '是否启用话题，默认 0', example: '0' }
        ],
        responseType: 'ICommonRes',
        responseFields: [
          { name: 'danmaku_list', type: 'array', description: '弹幕列表' },
          { name: 'danmaku_total', type: 'number', description: '弹幕总数' }
        ]
      },
      {
        id: 'getDanmakuConf',
        name: '获取弹幕配置',
        description: '获取视频的弹幕配置信息',
        url: '/aweme/v1/web/danmaku/conf/get/',
        method: 'GET',
        params: [
          { name: 'aweme_id', type: 'string', required: true, description: '视频ID（兼容 item_id）', example: '7722066617496068314' }
        ],
        responseType: 'ICommonRes',
        responseFields: [
          { name: 'danmaku_switch_status', type: 'number', description: '弹幕开关状态' },
          { name: 'danmaku_cnt', type: 'number', description: '弹幕数量' }
        ]
      },
      {
        id: 'getWallpaperItem',
        name: '获取壁纸作品信息',
        description: '获取壁纸类作品信息',
        url: '/aweme/v1/web/wallpaper/item/',
        method: 'GET',
        params: [
          { name: 'aweme_id', type: 'string', required: true, description: '视频ID', example: '7123456789012345678' }
        ],
        responseType: 'ICommonRes',
        responseFields: [{ name: 'aweme_detail', type: 'object', description: '壁纸作品信息' }]
      },
      {
        id: 'getWatchedAnchors',
        name: '获取已看作品锚点信息',
        description: '获取已看作品的锚点（章节）信息',
        url: '/aweme/v1/web/watched/anchors/',
        method: 'GET',
        params: [
          { name: 'aweme_id', type: 'string', required: true, description: '视频ID', example: '7123456789012345678' }
        ],
        responseType: 'ICommonRes',
        responseFields: [{ name: 'anchors', type: 'array', description: '锚点列表' }]
      },
      {
        id: 'diggItem',
        name: '点赞/取消点赞视频',
        description: '点赞或取消点赞视频（写操作，请勿随意测试，避免 Cookie 失效）',
        url: '/aweme/v1/web/commit/item/digg/',
        method: 'GET',
        params: [
          { name: 'aweme_id', type: 'string', required: true, description: '视频ID', example: '7123456789012345678' },
          {
            name: 'type',
            type: 'number',
            required: true,
            description: '操作类型',
            example: '1',
            enum: [
              { label: '点赞', value: '1' },
              { label: '取消点赞', value: '0' }
            ]
          },
          { name: 'item_type', type: 'number', required: false, description: '作品类型，默认 0', example: '0' }
        ],
        responseType: 'ICommonRes',
        responseFields: [{ name: 'status_code', type: 'number', description: '状态码，0 表示成功' }],
        auth: 'login',
        tags: ['写操作']
      }
    ]
  },
  {
    id: 'user',
    name: '用户信息',
    description: '获取用户资料和关系',
    icon: 'User',
    apis: [
      {
        id: 'getUserInfo',
        name: '获取当前用户信息',
        description: '获取当前登录用户的个人信息',
        url: '/aweme/v1/web/user/profile/self/',
        method: 'GET',
        params: [],
        responseType: 'IUserDetailRes',
        responseFields: [
          {
            name: 'user',
            type: 'object',
            description: '用户信息',
            children: [
              { name: 'uid', type: 'string', description: '用户ID' },
              { name: 'sec_uid', type: 'string', description: '加密用户ID' },
              { name: 'nickname', type: 'string', description: '昵称' },
              { name: 'signature', type: 'string', description: '个性签名' },
              { name: 'avatar_larger', type: 'object', description: '大头像' },
              { name: 'aweme_count', type: 'number', description: '作品数' },
              { name: 'following_count', type: 'number', description: '关注数' },
              { name: 'follower_count', type: 'number', description: '粉丝数' },
              { name: 'total_favorited', type: 'number', description: '获赞数' }
            ]
          }
        ],
        auth: 'login'
      },
      {
        id: 'getUserOtherInfo',
        name: '获取其他用户信息',
        description: '根据用户ID获取其他用户的个人信息',
        url: '/aweme/v1/web/user/profile/other/',
        method: 'GET',
        params: [
          { name: 'sec_user_id', type: 'string', required: true, description: '用户加密ID', example: 'MS4wLjABAAAA...' }
        ],
        responseType: 'IUserDetailRes',
        responseFields: [{ name: 'user', type: 'object', description: '用户信息' }],
        remark: '走 www-hj.douyin.com 并自动补齐 bd-ticket-guard-* 请求头，避免 www 域名风控返回 {}'
      },
      {
        id: 'getSocialCount',
        name: '获取社交关系计数',
        description: '获取用户社交关系计数（关注 / 粉丝等），不传 sec_user_id 时取当前登录用户',
        url: '/aweme/v1/web/social/count/',
        method: 'GET',
        params: [
          { name: 'sec_user_id', type: 'string', required: false, description: '用户加密ID（可选）', example: 'MS4wLjABAAAA...' }
        ],
        responseType: 'ICommonRes',
        responseFields: [
          { name: 'following_count', type: 'number', description: '关注数' },
          { name: 'follower_count', type: 'number', description: '粉丝数' }
        ]
      },
      {
        id: 'getUserSettings',
        name: '获取当前用户设置',
        description: '获取当前登录用户的设置信息',
        url: '/aweme/v1/web/user/settings/',
        method: 'GET',
        params: [],
        responseType: 'ICommonRes',
        responseFields: [{ name: 'status_code', type: 'number', description: '状态码，0 表示成功' }],
        auth: 'login'
      },
      {
        id: 'getUserDashboard',
        name: '获取创作者面板信息',
        description: '获取创作者面板入口 / 权限信息',
        url: '/aweme/v1/web/user/dashboard/',
        method: 'GET',
        params: [],
        responseType: 'ICommonRes',
        responseFields: [{ name: 'status_code', type: 'number', description: '状态码，0 表示成功' }],
        auth: 'login'
      },
      {
        id: 'getFollowingList',
        name: '获取关注列表',
        description: '获取用户的关注列表',
        url: '/aweme/v1/web/user/following/list/',
        method: 'GET',
        params: [
          { name: 'sec_user_id', type: 'string', required: false, description: '用户加密ID（与 user_id 二选一）', example: 'MS4wLjABAAAA...' },
          { name: 'user_id', type: 'string', required: false, description: '用户数字 ID（与 sec_user_id 二选一）', example: '1234567890' },
          { name: 'offset', type: 'number', required: false, description: '偏移量，首次 0', example: '0' },
          { name: 'count', type: 'number', required: false, description: '数量，建议 20', example: '20' },
          {
            name: 'source_type',
            type: 'number',
            required: false,
            description: '排序来源',
            example: '1',
            enum: [
              { label: '最近关注', value: '1' },
              { label: '最早关注', value: '3' },
              { label: '综合排序', value: '4' }
            ]
          },
          { name: 'is_top', type: 'number', required: false, description: '是否置顶显示，0 / 1', example: '0' },
          { name: 'min_time', type: 'number', required: false, description: '最小时间', example: '0' },
          { name: 'max_time', type: 'number', required: false, description: '最大时间', example: '0' }
        ],
        responseType: 'IFollowingListRes',
        responseFields: [
          { name: 'followings', type: 'array', description: '关注用户列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'total', type: 'number', description: '总数' }
        ]
      },
      {
        id: 'getFollowerList',
        name: '获取粉丝列表',
        description: '获取用户的粉丝列表',
        url: '/aweme/v1/web/user/follower/list/',
        method: 'GET',
        params: [
          { name: 'sec_user_id', type: 'string', required: false, description: '用户加密ID（与 user_id 二选一）', example: 'MS4wLjABAAAA...' },
          { name: 'user_id', type: 'string', required: false, description: '用户数字 ID（与 sec_user_id 二选一）', example: '1234567890' },
          { name: 'offset', type: 'number', required: false, description: '偏移量，首次 0', example: '0' },
          { name: 'count', type: 'number', required: false, description: '数量，建议 20', example: '20' },
          { name: 'source_type', type: 'number', required: false, description: '来源类型，后端固定 is_top=1', example: '1' },
          { name: 'min_time', type: 'number', required: false, description: '最小时间', example: '0' },
          { name: 'max_time', type: 'number', required: false, description: '最大时间', example: '0' }
        ],
        responseType: 'IFollowerListRes',
        responseFields: [
          { name: 'followers', type: 'array', description: '粉丝用户列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'total', type: 'number', description: '总数' }
        ]
      },
      {
        id: 'getFollowingCategoryCount',
        name: '获取关注分类计数',
        description: '获取用户关注分类计数，不传 sec_user_id 时取当前登录用户',
        url: '/aweme/v1/web/user/following/category/count/',
        method: 'GET',
        params: [
          { name: 'sec_user_id', type: 'string', required: false, description: '用户加密ID（可选）', example: 'MS4wLjABAAAA...' }
        ],
        responseType: 'ICommonRes',
        responseFields: [{ name: 'category_count', type: 'array', description: '关注分类计数列表' }]
      },
      {
        id: 'getFollowingAuthor',
        name: '获取关注的作者列表',
        description: '获取用户关注的作者列表',
        url: '/aweme/v1/web/user/following/author/',
        method: 'GET',
        params: [
          { name: 'sec_user_id', type: 'string', required: true, description: '用户加密ID', example: 'MS4wLjABAAAA...' },
          { name: 'cursor', type: 'number', required: false, description: '游标，默认 0', example: '0' },
          { name: 'count', type: 'number', required: false, description: '数量，默认 10', example: '10' }
        ],
        responseType: 'ICommonRes',
        responseFields: [
          { name: 'user_list', type: 'array', description: '作者列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'number', description: '下一页游标' }
        ]
      }
    ]
  },
  {
    id: 'userContent',
    name: '用户内容',
    description: '获取用户作品、点赞、合集、私密作品与关注流',
    icon: 'FileVideo',
    apis: [
      {
        id: 'getUserPost',
        name: '获取用户作品',
        description: '获取用户发布的视频作品列表',
        url: '/aweme/v1/web/aweme/post/',
        method: 'GET',
        params: [
          { name: 'sec_user_id', type: 'string', required: true, description: '用户加密ID', example: 'MS4wLjABAAAA...' },
          { name: 'count', type: 'number', required: false, description: '数量，建议 18', example: '18' },
          { name: 'max_cursor', type: 'number', required: false, description: '向下分页游标，首次 0', example: '0' },
          { name: 'locate_item_id', type: 'string', required: false, description: '定位的视频 ID（需要定位到某个作品时传）', example: '' },
          { name: 'locate_item_cursor', type: 'number', required: false, description: '定位作品的游标', example: '0' },
          { name: 'locate_query', type: 'boolean', required: false, description: '是否定位查询，默认 false', example: 'false' },
          { name: 'need_time_list', type: 'number', required: false, description: '是否需要时间列表，0 / 1', example: '0' },
          { name: 'forward_anchor_cursor', type: 'string', required: false, description: '向上翻页锚点游标', example: '' },
          { name: 'forward_end_cursor', type: 'string', required: false, description: '向上翻页结束游标（传上次返回的 max_cursor）', example: '' }
        ],
        responseType: 'IUserPostRes',
        responseFields: [
          { name: 'aweme_list', type: 'array', description: '视频列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'max_cursor', type: 'number', description: '下一页游标' }
        ]
      },
      {
        id: 'getUserLike',
        name: '获取用户点赞',
        description: '获取用户点赞的视频列表',
        url: '/aweme/v1/web/aweme/favorite/',
        method: 'GET',
        params: [
          { name: 'sec_user_id', type: 'string', required: true, description: '用户加密ID', example: 'MS4wLjABAAAA...' },
          { name: 'count', type: 'number', required: false, description: '数量，默认 18', example: '18' },
          { name: 'max_cursor', type: 'number', required: false, description: '最大游标，默认 0', example: '0' },
          { name: 'min_cursor', type: 'number', required: false, description: '最小游标，默认 0', example: '0' }
        ],
        responseType: 'IUserLikeRes',
        responseFields: [
          { name: 'aweme_list', type: 'array', description: '视频列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'max_cursor', type: 'number', description: '下一页游标' }
        ]
      },
      {
        id: 'getUserMix',
        name: '获取用户合集',
        description: '获取用户创建的合集列表',
        url: '/aweme/v1/web/mix/list/',
        method: 'GET',
        params: [
          { name: 'sec_user_id', type: 'string', required: true, description: '用户加密ID', example: 'MS4wLjABAAAA...' },
          { name: 'count', type: 'number', required: false, description: '数量，建议 20', example: '20' },
          { name: 'cursor', type: 'string', required: false, description: '游标，首次 0', example: '0' },
          { name: 'list_scene', type: 'string', required: false, description: '列表场景，例如 favorite_tab', example: '' }
        ],
        responseType: 'IMixListRes',
        responseFields: [
          {
            name: 'mix_infos',
            type: 'array',
            description: '合集列表',
            children: [
              { name: 'mix_id', type: 'string', description: '合集ID' },
              { name: 'mix_name', type: 'string', description: '合集名称' },
              { name: 'desc', type: 'string', description: '合集描述' },
              { name: 'statis', type: 'object', description: '统计信息' }
            ]
          },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'string', description: '下一页游标' }
        ]
      },
      {
        id: 'getUserMixDetail',
        name: '获取合集视频列表',
        description: '获取用户创建的合集详细信息（视频列表）',
        url: '/aweme/v1/web/mix/aweme/',
        method: 'GET',
        params: [
          { name: 'mix_id', type: 'string', required: true, description: '合集ID', example: '7123456789012345678' },
          { name: 'count', type: 'number', required: false, description: '数量', example: '20' },
          { name: 'cursor', type: 'string', required: false, description: '游标', example: '0' }
        ],
        responseType: 'IUserMixDetailRes',
        responseFields: [
          { name: 'aweme_list', type: 'array', description: '视频列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'string', description: '下一页游标' }
        ]
      },
      {
        id: 'getMixDetail',
        name: '获取合集详情',
        description: '获取合集的详细信息',
        url: '/aweme/v1/web/mix/detail/',
        method: 'GET',
        params: [
          { name: 'mix_id', type: 'string', required: true, description: '合集ID', example: '7123456789012345678' }
        ],
        responseType: 'IMixDetailRes',
        responseFields: [
          {
            name: 'mix_info',
            type: 'object',
            description: '合集信息',
            children: [
              { name: 'mix_id', type: 'string', description: '合集ID' },
              { name: 'mix_name', type: 'string', description: '合集名称' },
              { name: 'desc', type: 'string', description: '合集描述' },
              { name: 'cover_url', type: 'object', description: '封面图' }
            ]
          }
        ]
      },
      {
        id: 'getUserLocatePost',
        name: '获取用户当前作品列表',
        description: '获取用户当前打开的视频列表',
        url: '/aweme/v1/web/locate/post/',
        method: 'GET',
        params: [
          { name: 'sec_user_id', type: 'string', required: true, description: '用户加密ID', example: 'MS4wLjABAAAA...' },
          { name: 'count', type: 'number', required: false, description: '数量，默认 10', example: '10' },
          { name: 'max_cursor', type: 'number', required: false, description: '最大游标，默认 0', example: '0' },
          { name: 'locate_item_id', type: 'string', required: false, description: '定位视频ID', example: '' },
          { name: 'locate_item_cursor', type: 'number', required: false, description: '定位游标', example: '0' },
          { name: 'locate_query', type: 'boolean', required: false, description: '是否定位查询，默认 true', example: 'true' }
        ],
        responseType: 'IUserPostRes',
        responseFields: [
          { name: 'aweme_list', type: 'array', description: '视频列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'max_cursor', type: 'number', description: '下一页游标' }
        ]
      },
      {
        id: 'getPrivateAweme',
        name: '获取私有作品列表',
        description: '获取当前登录用户的私密作品列表',
        url: '/aweme/v1/web/private/aweme/',
        method: 'GET',
        params: [
          { name: 'count', type: 'number', required: false, description: '数量，默认 18', example: '18' },
          { name: 'max_cursor', type: 'string', required: false, description: '向下分页游标', example: '0' },
          { name: 'min_cursor', type: 'string', required: false, description: '向上分页游标', example: '0' }
        ],
        responseType: 'IPrivateAwemeRes',
        responseFields: [
          { name: 'aweme_list', type: 'array', description: '视频列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'max_cursor', type: 'string', description: '下一页游标' }
        ],
        auth: 'login'
      },
      {
        id: 'getUserHomeSearch',
        name: '用户主页搜索',
        description: '在用户主页 / 收藏 / 喜欢等场景内搜索作品，from_user 传目标用户的 sec_uid',
        url: '/aweme/v1/web/home/search/item/',
        method: 'GET',
        params: [
          {
            name: 'search_channel',
            type: 'string',
            required: false,
            description: '搜索渠道',
            example: 'aweme_personal_home_video',
            enum: [
              { label: '个人主页作品', value: 'aweme_personal_home_video' },
              { label: '收藏作品', value: 'aweme_collect_video' },
              { label: '喜欢作品', value: 'aweme_favorite_video' },
              { label: '观看过作品', value: 'aweme_viewed_video' }
            ]
          },
          { name: 'search_source', type: 'string', required: false, description: '搜索来源', example: 'normal_search' },
          { name: 'search_scene', type: 'string', required: false, description: '搜索场景', example: 'personal_homepage' },
          { name: 'sort_type', type: 'number', required: false, description: '排序类型，默认 0 综合排序', example: '0' },
          { name: 'keyword', type: 'string', required: false, description: '搜索关键词', example: '' },
          { name: 'from_user', type: 'string', required: false, description: '搜索范围所属用户 sec_uid', example: 'MS4wLjABAAAA...' },
          { name: 'count', type: 'number', required: false, description: '数量，建议 20', example: '20' },
          { name: 'offset', type: 'number', required: false, description: '偏移量，首次 0', example: '0' },
          { name: 'publish_time', type: 'number', required: false, description: '发布时间筛选，0 不限', example: '0' },
          { name: 'is_filter_search', type: 'number', required: false, description: '是否启用筛选，0 / 1', example: '0' },
          { name: 'query_correct_type', type: 'number', required: false, description: '是否纠错，默认 1', example: '1' },
          { name: 'enable_history', type: 'string', required: false, description: '是否记录搜索历史', example: 'enable_history' }
        ],
        responseType: 'IUserHomeSearchRes',
        responseFields: [
          { name: 'aweme_list', type: 'array', description: '视频列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'number', description: '下一页游标' }
        ]
      },
      {
        id: 'getFollowFeed',
        name: '获取关注视频流',
        description: '获取关注页 Feed 视频流',
        url: '/aweme/v1/web/follow/feed/',
        method: 'GET',
        params: [
          { name: 'cursor', type: 'number', required: false, description: '游标', example: '0' },
          { name: 'level', type: 'number', required: false, description: '等级', example: '1' },
          { name: 'count', type: 'number', required: false, description: '数量', example: '20' },
          { name: 'pull_type', type: 'number', required: false, description: '拉取类型', example: '0' },
          { name: 'refresh_type', type: 'number', required: false, description: '刷新类型', example: '1' },
          { name: 'aweme_ids', type: 'string', required: false, description: '视频 ID 列表', example: '' },
          { name: 'room_ids', type: 'string', required: false, description: '直播间 ID 列表', example: '' }
        ],
        responseType: 'IFollowFeedRes',
        responseFields: [
          { name: 'aweme_list', type: 'array', description: '视频列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'number', description: '下一页游标' }
        ],
        auth: 'login'
      }
    ]
  },
  {
    id: 'collect',
    name: '收藏相关',
    description: '管理用户收藏内容',
    icon: 'Bookmark',
    apis: [
      {
        id: 'getUserCollectFloderList',
        name: '获取收藏夹列表',
        description: '获取用户的收藏夹列表',
        url: '/aweme/v1/web/collects/list/',
        method: 'GET',
        params: [
          { name: 'count', type: 'number', required: false, description: '数量，建议 18', example: '18' },
          { name: 'cursor', type: 'string', required: false, description: '分页游标，首次 0', example: '0' }
        ],
        responseType: 'IUserCollectsListRes',
        responseFields: [
          {
            name: 'collects_list',
            type: 'array',
            description: '收藏夹列表',
            children: [
              { name: 'collects_id', type: 'string', description: '收藏夹ID' },
              { name: 'collects_name', type: 'string', description: '收藏夹名称' },
              { name: 'collects_count', type: 'number', description: '收藏数量' }
            ]
          },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'string', description: '下一页游标' }
        ],
        auth: 'login'
      },
      {
        id: 'getUserCollectFloderDetail',
        name: '获取收藏夹视频',
        description: '获取用户收藏夹下的视频列表',
        url: '/aweme/v1/web/collects/video/list/',
        method: 'GET',
        params: [
          { name: 'collects_id', type: 'string', required: true, description: '收藏夹ID', example: '7123456789012345678' },
          { name: 'count', type: 'number', required: false, description: '数量，建议 18', example: '18' },
          { name: 'cursor', type: 'string', required: false, description: '分页游标，首次 0', example: '0' }
        ],
        responseType: 'IUserCollectFloderDetail',
        responseFields: [
          { name: 'aweme_list', type: 'array', description: '视频列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'string', description: '下一页游标' }
        ],
        auth: 'login'
      },
      {
        id: 'getUserCollectVideo',
        name: '获取收藏的视频',
        description: '获取用户收藏的视频列表',
        url: '/aweme/v1/web/aweme/listcollection/',
        method: 'GET',
        params: [
          { name: 'count', type: 'number', required: false, description: '数量，建议 18（请求以 body 提交）', example: '18' },
          { name: 'cursor', type: 'number', required: false, description: '分页游标，首次 0（请求以 body 提交）', example: '0' }
        ],
        responseType: 'IUserCollectVideo',
        responseFields: [
          { name: 'aweme_list', type: 'array', description: '视频列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'number', description: '下一页游标' }
        ],
        auth: 'login'
      },
      {
        id: 'getUserCollectMusic',
        name: '获取收藏的音乐',
        description: '获取用户收藏的音乐列表',
        url: '/aweme/v1/web/music/listcollection/',
        method: 'GET',
        params: [
          { name: 'count', type: 'number', required: false, description: '数量，建议 18', example: '18' },
          { name: 'cursor', type: 'number', required: false, description: '分页游标，首次 0', example: '0' }
        ],
        responseType: 'IUserCollectMusicRes',
        responseFields: [
          {
            name: 'music_list',
            type: 'array',
            description: '音乐列表',
            children: [
              { name: 'id', type: 'string', description: '音乐ID' },
              { name: 'title', type: 'string', description: '音乐标题' },
              { name: 'author', type: 'string', description: '作者' },
              { name: 'play_url', type: 'object', description: '播放地址' }
            ]
          },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'number', description: '下一页游标' }
        ],
        auth: 'login'
      },
      {
        id: 'getUserCollectMix',
        name: '获取收藏的合集',
        description: '获取用户收藏的合集列表',
        url: '/aweme/v1/web/mix/listcollection/',
        method: 'GET',
        params: [
          { name: 'count', type: 'number', required: false, description: '数量，建议 18', example: '18' },
          { name: 'cursor', type: 'string', required: false, description: '分页游标，首次 0', example: '0' }
        ],
        responseType: 'IMixListRes',
        responseFields: [
          { name: 'mix_infos', type: 'array', description: '合集列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'string', description: '下一页游标' }
        ],
        auth: 'login'
      }
    ]
  },
  {
    id: 'musicSeries',
    name: '音乐与短剧',
    description: '音乐详情、音乐视频、短剧列表与详情',
    icon: 'Music',
    apis: [
      {
        id: 'getMusicDetail',
        name: '获取音乐详情',
        description: '根据音乐 ID 获取音乐详情',
        url: '/aweme/v1/web/music/detail/',
        method: 'GET',
        params: [
          { name: 'music_id', type: 'string', required: true, description: '音乐ID', example: '7123456789012345678' },
          { name: 'scene', type: 'number', required: false, description: '场景，默认 1', example: '1' }
        ],
        responseType: 'IMusicDetailRes',
        responseFields: [
          { name: 'music_info', type: 'object', description: '音乐信息' }
        ]
      },
      {
        id: 'getMusicAweme',
        name: '获取音乐下的视频列表',
        description: '获取使用指定音乐的视频列表',
        url: '/aweme/v1/web/music/aweme/',
        method: 'GET',
        params: [
          { name: 'music_id', type: 'string', required: true, description: '音乐ID', example: '7123456789012345678' },
          { name: 'cursor', type: 'number', required: false, description: '游标，默认 0', example: '0' },
          { name: 'count', type: 'number', required: false, description: '数量，默认 10', example: '10' }
        ],
        responseType: 'IMusicAwemeRes',
        responseFields: [
          { name: 'aweme_list', type: 'array', description: '视频列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'number', description: '下一页游标' }
        ],
        remark: '受上游风控与音乐 ID 有效性影响，可能返回空对象 {}'
      },
      {
        id: 'getUserSeriesList',
        name: '获取用户短剧列表',
        description: '获取用户创建的短剧列表',
        url: '/aweme/v1/web/series/list/',
        method: 'GET',
        params: [
          { name: 'sec_user_id', type: 'string', required: true, description: '用户加密ID', example: 'MS4wLjABAAAA...' },
          { name: 'count', type: 'number', required: false, description: '数量，默认 20', example: '20' },
          { name: 'cursor', type: 'number', required: false, description: '游标，默认 0', example: '0' }
        ],
        responseType: 'ISeriesListRes',
        responseFields: [
          { name: 'series_list', type: 'array', description: '短剧列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'number', description: '下一页游标' }
        ]
      },
      {
        id: 'getSeriesCollections',
        name: '获取收藏的短剧',
        description: '获取用户收藏的短剧列表',
        url: '/aweme/v1/web/series/collections/',
        method: 'GET',
        params: [
          { name: 'count', type: 'number', required: false, description: '数量，默认 20', example: '20' },
          { name: 'cursor', type: 'number', required: false, description: '游标，默认 0', example: '0' }
        ],
        responseType: 'ISeriesCollectionsRes',
        responseFields: [
          { name: 'series_list', type: 'array', description: '短剧列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'number', description: '下一页游标' }
        ],
        auth: 'login'
      },
      {
        id: 'getSeriesDetail',
        name: '获取短剧/系列详情',
        description: '获取短剧 / 系列详细信息',
        url: '/aweme/v1/web/series/detail/',
        method: 'GET',
        params: [
          { name: 'series_id', type: 'string', required: true, description: '短剧 / 系列ID', example: '7123456789012345678' }
        ],
        responseType: 'ISeriesDetailRes',
        responseFields: [
          {
            name: 'series_info',
            type: 'object',
            description: '短剧信息',
            children: [
              { name: 'series_id', type: 'string', description: '短剧ID' },
              { name: 'series_name', type: 'string', description: '短剧名称' },
              { name: 'desc', type: 'string', description: '短剧描述' },
              { name: 'cover', type: 'string', description: '封面' }
            ]
          }
        ]
      },
      {
        id: 'getSeriesAweme',
        name: '获取短剧下的视频列表',
        description: '获取短剧 / 系列下的视频列表',
        url: '/aweme/v1/web/series/aweme/',
        method: 'GET',
        params: [
          { name: 'series_id', type: 'string', required: true, description: '短剧 / 系列ID', example: '7123456789012345678' },
          { name: 'cursor', type: 'number', required: false, description: '游标，默认 0', example: '0' },
          { name: 'count', type: 'number', required: false, description: '数量，默认 10', example: '10' }
        ],
        responseType: 'ISeriesAwemeRes',
        responseFields: [
          { name: 'aweme_list', type: 'array', description: '视频列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'number', description: '下一页游标' }
        ],
        remark: '受上游风控与短剧 ID 有效性影响，可能返回空对象 {} 或 status_code=5'
      }
    ]
  },
  {
    id: 'record',
    name: '观看记录',
    description: '用户观看历史、访客记录与稍后再看',
    icon: 'History',
    apis: [
      {
        id: 'getUserRecordVideo',
        name: '获取观看记录',
        description: '获取用户观看视频的记录',
        url: '/aweme/v1/web/history/read/',
        method: 'GET',
        params: [
          { name: 'count', type: 'number', required: false, description: '数量，建议 20', example: '20' },
          { name: 'max_cursor', type: 'number', required: false, description: '分页游标，首次 0', example: '0' },
          {
            name: 'status',
            type: 'number',
            required: false,
            description: '观看进度',
            example: '-1',
            enum: [
              { label: '不限', value: '-1' },
              { label: '未看完', value: '0' },
              { label: '已看完', value: '1' }
            ]
          },
          {
            name: 'directory',
            type: 'number',
            required: false,
            description: '视频时长',
            example: '0',
            enum: [
              { label: '不限', value: '0' },
              { label: '小于1分钟', value: '1' },
              { label: '1-3分钟', value: '2' },
              { label: '3-10分钟', value: '3' },
              { label: '10分钟以上', value: '4' }
            ]
          },
          {
            name: 'category',
            type: 'number',
            required: false,
            description: '视频分类',
            example: '0',
            enum: [
              { label: '不限', value: '0' },
              { label: '二次元', value: '1' },
              { label: '音乐', value: '2' },
              { label: '体育', value: '3' },
              { label: '电影', value: '4' },
              { label: '游戏', value: '5' }
            ]
          }
        ],
        responseType: 'IVideoRecordRes',
        responseFields: [
          { name: 'aweme_list', type: 'array', description: '视频列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'max_cursor', type: 'number', description: '下一页游标' }
        ],
        auth: 'login'
      },
      {
        id: 'getUserRecordVs',
        name: '获取影视综记录',
        description: '获取用户观看影视综的记录',
        url: '/aweme/v1/web/lvideo/query/history/',
        method: 'GET',
        params: [
          { name: 'count', type: 'number', required: false, description: '数量，建议 20', example: '20' },
          { name: 'cursor', type: 'number', required: false, description: '分页游标，首次 0', example: '0' }
        ],
        responseType: 'IVsRecordRes',
        responseFields: [
          { name: 'list', type: 'array', description: '影视综列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'number', description: '下一页游标' }
        ],
        auth: 'login'
      },
      {
        id: 'getUserRecordLive',
        name: '获取直播记录',
        description: '获取用户观看直播的历史记录',
        url: '/aweme/v1/web/webcast/feed/',
        method: 'GET',
        params: [
          { name: 'max_time', type: 'number', required: false, description: '时间戳，首次 0（后端额外固定 live_id / source_key=drawer_hot_live_history）', example: '0' }
        ],
        responseType: 'ILiveRecordRes',
        responseFields: [
          { name: 'data', type: 'array', description: '直播列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' }
        ],
        auth: 'login'
      },
      {
        id: 'getUserVisitedList',
        name: '获取访客记录',
        description: '获取用户主页的访客记录列表',
        url: '/aweme/v1/web/view/user/visited/list/',
        method: 'GET',
        params: [
          { name: 'count', type: 'number', required: false, description: '数量，默认 20', example: '20' },
          { name: 'cursor', type: 'string', required: false, description: '游标；首次必须为空字符串，后端会把 0 / 空值统一转为空串', example: '' }
        ],
        responseType: 'IUserVisitedListRes',
        responseFields: [
          {
            name: 'visited_list',
            type: 'array',
            description: '访客列表',
            children: [
              { name: 'user', type: 'object', description: '访客用户信息' },
              { name: 'visit_time', type: 'number', description: '访问时间' }
            ]
          },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'string', description: '下一页游标' }
        ],
        auth: 'login'
      },
      {
        id: 'getWatchLaterList',
        name: '获取稍后再看',
        description: '获取稍后再看列表',
        url: '/aweme/v1/web/watchlater/list/',
        method: 'GET',
        params: [
          { name: 'offset', type: 'number', required: false, description: '偏移量，默认 0', example: '0' },
          { name: 'list_type', type: 'number', required: false, description: '列表类型，默认 0', example: '0' },
          { name: 'operate_type', type: 'number', required: false, description: '操作类型，默认 0', example: '0' }
        ],
        responseType: 'IWatchLaterListRes',
        responseFields: [
          { name: 'aweme_list', type: 'array', description: '视频列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'total', type: 'number', description: '总数' }
        ],
        auth: 'login'
      }
    ]
  },
  {
    id: 'live',
    name: '直播',
    description: '直播间信息与关注直播 Feed',
    icon: 'Radio',
    apis: [
      {
        id: 'getLiveRoomInfo',
        name: '获取直播房间信息',
        description: '通过房间 ID 获取直播推流 / 房间信息',
        url: '/aweme/v1/web/webcast/room/info_by_scene/',
        method: 'GET',
        params: [
          { name: 'room_id', type: 'string', required: true, description: '直播间 ID', example: '1234567890' }
        ],
        responseType: 'ICommonRes',
        responseFields: [
          { name: 'data', type: 'object', description: '直播间信息' }
        ]
      },
      {
        id: 'getFollowLiveFeed',
        name: '获取关注直播列表',
        description: '直播关注页 Feed，无 /aweme 前缀直连接口',
        url: '/webcast/web/feed/follow/',
        method: 'GET',
        params: [
          { name: 'scene', type: 'string', required: false, description: '场景，默认 aweme_pc_follow_top', example: 'aweme_pc_follow_top' }
        ],
        responseType: 'IFollowLiveFeedRes',
        responseFields: [
          { name: 'data', type: 'array', description: '直播列表' }
        ],
        auth: 'login'
      }
    ]
  },
  {
    id: 'other',
    name: '公共与其他',
    description: '表情、热搜配置、设备信息、二维码、好友与 @ 列表等公共接口',
    icon: 'MoreHorizontal',
    apis: [
      {
        id: 'getFooterLinks',
        name: '获取底部链接',
        description: '获取底部栏热门链接 / 推荐词',
        url: '/aweme/v1/web/seo/inner/link/',
        method: 'GET',
        params: [],
        responseType: 'FooterLinksRes',
        responseFields: [{ name: 'links', type: 'array', description: '链接列表' }]
      },
      {
        id: 'getEmojiList',
        name: '获取表情列表',
        description: '获取抖音表情列表',
        url: '/aweme/v1/web/emoji/list/',
        method: 'GET',
        params: [],
        responseType: 'ICommonRes',
        responseFields: [{ name: 'emoji_list', type: 'array', description: '表情列表' }]
      },
      {
        id: 'getEmoticonTrending',
        name: '获取收藏/自定义表情',
        description: '获取自定义表情或收藏的表情',
        url: '/aweme/v1/web/im/resources/emoticon/trending',
        method: 'GET',
        params: [
          { name: 'cursor', type: 'number', required: false, description: '游标', example: '0' },
          { name: 'count', type: 'number', required: false, description: '数量', example: '20' }
        ],
        responseType: 'ICommonRes',
        responseFields: [{ name: 'emoticon_list', type: 'array', description: '表情列表' }]
      },
      {
        id: 'getHomeChannelSetting',
        name: '获取精选页频道标签',
        description: '获取精选页顶部的频道标签设置',
        url: '/aweme/v1/web/home/channel/setting/',
        method: 'GET',
        params: [],
        responseType: 'ICommonRes',
        responseFields: [{ name: 'channel_list', type: 'array', description: '频道列表' }]
      },
      {
        id: 'getQueryUser',
        name: '获取设备/用户查询信息',
        description: '获取当前请求设备 / 用户查询信息',
        url: '/aweme/v1/web/query/user/',
        method: 'GET',
        params: [],
        responseType: 'ICommonRes',
        responseFields: [{ name: 'status_code', type: 'number', description: '状态码，0 表示成功' }]
      },
      {
        id: 'getQueryIpLocation',
        name: '获取 IP 归属地',
        description: '获取当前请求的 IP 归属地',
        url: '/aweme/v1/web/query/ip/location/',
        method: 'GET',
        params: [],
        responseType: 'ICommonRes',
        responseFields: [{ name: 'status_code', type: 'number', description: '状态码，0 表示成功' }]
      },
      {
        id: 'getAreaProvinceList',
        name: '获取省份列表',
        description: '获取省份 / 地区列表',
        url: '/aweme/v1/web/area/province/list/',
        method: 'GET',
        params: [],
        responseType: 'ICommonRes',
        responseFields: [{ name: 'province_list', type: 'array', description: '省份列表' }]
      },
      {
        id: 'getAbParams',
        name: '获取 AB 实验参数',
        description: '获取 AB 实验参数',
        url: '/aweme/v1/web/ab/params/',
        method: 'GET',
        params: [],
        responseType: 'ICommonRes',
        responseFields: [{ name: 'status_code', type: 'number', description: '状态码，0 表示成功' }]
      },
      {
        id: 'getLvideoTheaterBanner',
        name: '获取放映厅剧场 Banner',
        description: '获取放映厅剧场 Banner 配置',
        url: '/aweme/v1/web/lvideo/theater/banner/',
        method: 'GET',
        params: [],
        responseType: 'ICommonRes',
        responseFields: [{ name: 'banner_list', type: 'array', description: 'Banner 列表' }]
      },
      {
        id: 'getLvideoSpringList',
        name: '获取放映厅活动列表',
        description: '获取放映厅活动列表',
        url: '/aweme/v1/web/lvideo/spring/list/',
        method: 'GET',
        params: [],
        responseType: 'ICommonRes',
        responseFields: [{ name: 'list', type: 'array', description: '活动列表' }]
      },
      {
        id: 'getQrcodeInfo',
        name: '生成分享/登录二维码',
        description: '生成分享或登录二维码信息',
        url: '/aweme/v1/web/fancy/qrcode/info/',
        method: 'GET',
        params: [
          { name: 'app_name', type: 'string', required: true, description: '应用名称，通常 aweme', example: 'aweme', location: 'query' },
          { name: 'schema_type', type: 'string', required: false, description: 'schema 类型，例如 4（随请求体提交）', example: '4', location: 'body' },
          { name: 'object_id', type: 'string', required: false, description: '对象 ID（如用户短 ID，随请求体提交）', example: '75389470922', location: 'body' },
          { name: 'qrcode_type', type: 'string', required: false, description: '二维码类型，例如 1（随请求体提交）', example: '1', location: 'body' }
        ],
        responseType: 'IQrcodeRes',
        responseFields: [
          { name: 'qrcode_url', type: 'object', description: '二维码 URL 信息' },
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' }
        ]
      },
      {
        id: 'getImRelationList',
        name: '获取好友列表',
        description: '获取 IM 关系列表（分享好友列表）',
        url: '/aweme/v1/web/im/spotlight/relation/',
        method: 'GET',
        params: [
          { name: 'count', type: 'number', required: false, description: '数量', example: '50' },
          { name: 'max_time', type: 'number', required: false, description: '最大时间', example: '0' },
          { name: 'min_time', type: 'number', required: false, description: '最小时间', example: '1550248238' }
        ],
        responseType: 'IImRelationRes',
        responseFields: [
          {
            name: 'followings',
            type: 'array',
            description: '好友列表',
            children: [
              { name: 'sec_uid', type: 'string', description: '用户加密ID' },
              { name: 'nickname', type: 'string', description: '昵称' },
              { name: 'avatar_thumb', type: 'object', description: '头像' }
            ]
          },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'min_time', type: 'number', description: '最小时间游标' },
          { name: 'max_time', type: 'number', description: '最大时间游标' }
        ]
      },
      {
        id: 'getAtList',
        name: '获取@用户列表',
        description: '获取可 @ 的用户列表',
        url: '/aweme/v1/web/familiar/atlist/',
        method: 'GET',
        params: [
          { name: 'cursor', type: 'number', required: false, description: '游标', example: '0' },
          { name: 'scene', type: 'number', required: false, description: '场景', example: '2' },
          { name: 'group_id', type: 'string', required: false, description: '分组ID', example: '' },
          { name: 'count', type: 'number', required: false, description: '数量', example: '20' }
        ],
        responseType: 'IAtListRes',
        responseFields: [
          {
            name: 'user_list',
            type: 'array',
            description: '用户列表',
            children: [
              { name: 'sec_uid', type: 'string', description: '用户加密ID' },
              { name: 'nickname', type: 'string', description: '昵称' },
              { name: 'unique_id', type: 'string', description: '抖音号' }
            ]
          },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'number', description: '下一页游标' }
        ]
      }
    ]
  },
  {
    id: 'im',
    name: '私信（IM）',
    description: '获取私信会话列表、聊天历史消息、发送消息、发起群聊联系人，以及发起单聊（创建会话）',
    icon: 'ChatDotRound',
    apis: [
      {
        id: 'imConversations',
        name: '获取私信会话列表',
        description: '通过抖音 IM protobuf 接口获取当前登录账号的私信会话列表，并补齐对方昵称与头像',
        url: '/aweme/v1/web/im/conversations/',
        method: 'GET',
        params: [
          { name: 'count', type: 'number', required: false, description: '返回数量，后端默认 50，最大 100', example: '50' },
          { name: 'cursor_us', type: 'string', required: false, description: '初始化游标（微秒时间戳），不传时后端使用当前时间', example: '' }
        ],
        responseType: 'IImConversationsRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 成功，8 未登录' },
          { name: 'status_msg', type: 'string', description: '状态信息' },
          { name: 'self_uid', type: 'string', description: '当前登录账号 uid' },
          {
            name: 'conversations',
            type: 'array',
            description: '会话列表',
            children: [
              { name: 'conversation_id', type: 'string', description: '会话 ID' },
              { name: 'conversation_short_id', type: 'string', description: '会话短 ID' },
              { name: 'conversation_type', type: 'number', description: '会话类型，1 单聊' },
              { name: 'peer_uid', type: 'string', description: '对方用户 uid' },
              { name: 'peer_sec_uid', type: 'string', description: '对方用户 sec_uid' },
              { name: 'ticket', type: 'string', description: '会话票据' },
              { name: 'is_self', type: 'boolean', description: '是否为与自己的会话（自聊）' },
              { name: 'remark_name', type: 'string', description: '对方备注名，优先作为展示昵称' },
              { name: 'nickname', type: 'string', description: '对方昵称（备注名优先；自聊时为空）' },
              { name: 'avatar', type: 'string', description: '对方头像 URL' },
              { name: 'unique_id', type: 'string', description: '对方抖音号' },
              { name: 'last_message', type: 'string', description: '最后一条消息预览' },
              { name: 'last_msg_type', type: 'number', description: '最后一条消息类型' },
              { name: 'last_time', type: 'number', description: '最后一条消息时间（秒级时间戳）' },
              { name: 'unread_count', type: 'number', description: '未读数' }
            ]
          },
          { name: 'has_more', type: 'boolean', description: '是否有更多会话' }
        ]
      },
      {
        id: 'imMessages',
        name: '获取会话历史消息',
        description: '通过抖音 IM protobuf 接口按会话拉取历史消息，返回最新一页并通过 next_cursor 向前翻页',
        url: '/aweme/v1/web/im/messages/',
        method: 'GET',
        params: [
          { name: 'conversation_id', type: 'string', required: true, description: '会话 ID', example: '0:1:88357587132:2947163313406381' },
          { name: 'conversation_short_id', type: 'string', required: true, description: '会话短 ID（可能超出 JS 安全整数，按字符串传）', example: '7326524521693971007' },
          { name: 'conversation_type', type: 'number', required: false, description: '会话类型，默认 1 单聊', example: '1' },
          { name: 'cursor', type: 'string', required: false, description: '翻页游标，0 表示最新一页；加载更早消息时传上一页 next_cursor', example: '0' },
          { name: 'count', type: 'number', required: false, description: '每页数量，默认 50，最大 100', example: '50' }
        ],
        responseType: 'IImMessagesRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 成功，8 未登录' },
          { name: 'status_msg', type: 'string', description: '状态信息' },
          { name: 'self_uid', type: 'string', description: '当前登录账号 uid' },
          { name: 'conversation_id', type: 'string', description: '会话 ID' },
          {
            name: 'messages',
            type: 'array',
            description: '消息列表（按时间正序，包含文本、表情、图片、分享视频等可展示类型）',
            children: [
              { name: 'message_id', type: 'string', description: '服务端消息 ID' },
              { name: 'index', type: 'string', description: '消息索引（字符串，避免精度丢失）' },
              { name: 'seq', type: 'number', description: '会话内消息序号' },
              { name: 'msg_type', type: 'number', description: '消息类型：5 表情、7 文本、8 分享视频卡片、17 动态表情、27 图片、39/77 分享卡片' },
              { name: 'sender_uid', type: 'string', description: '发送者 uid' },
              { name: 'sender_sec_uid', type: 'string', description: '发送者 sec_uid' },
              { name: 'text', type: 'string', description: '文本内容或非文本消息占位预览' },
              { name: 'content', type: 'string', description: '原始消息内容 JSON 字符串' },
              {
                name: 'card',
                type: 'object',
                description: '分享视频 / 图文卡片信息',
                children: [
                  { name: 'item_id', type: 'string', description: '作品 ID' },
                  { name: 'title', type: 'string', description: '作品标题' },
                  { name: 'author', type: 'string', description: '作者昵称' },
                  { name: 'cover', type: 'string', description: '封面图 URL' },
                  { name: 'avatar', type: 'string', description: '作者头像 URL' },
                  { name: 'author_sec_uid', type: 'string', description: '作者 sec_uid' }
                ]
              },
              { name: 'image', type: 'string', description: '图片消息 URL' },
              { name: 'create_time', type: 'number', description: '消息时间（秒级时间戳）' },
              { name: 'is_self', type: 'boolean', description: '是否为自己发送' }
            ]
          },
          { name: 'next_cursor', type: 'string', description: '向前翻页游标，传给下一次请求的 cursor' },
          { name: 'has_more', type: 'boolean', description: '是否还有更早消息' }
        ]
      },
      {
        id: 'imMessageSend',
        name: '发送私信文本消息',
        description: '向指定会话发送文本消息（⚠️ 真实写操作，谨慎调用）',
        url: '/aweme/v1/web/im/message/send/',
        method: 'POST',
        params: [
          { name: 'conversation_id', type: 'string', required: true, description: '会话 ID' },
          { name: 'conversation_short_id', type: 'string', required: true, description: '会话短 ID（按字符串传）' },
          { name: 'conversation_type', type: 'number', required: false, description: '会话类型，默认 1 单聊' },
          { name: 'ticket', type: 'string', required: false, description: '会话票据，可从会话列表获取' },
          { name: 'text', type: 'string', required: true, description: '文本内容，去除首尾空白后不能为空，最多 1000 字' }
        ],
        responseType: 'IImSendMessageRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 成功，8 未登录' },
          { name: 'status_msg', type: 'string', description: '状态信息' },
          {
            name: 'message',
            type: 'object',
            description: '发送成功后本地构造的消息对象，可用于前端立即追加展示',
            children: [
              { name: 'message_id', type: 'string', description: '消息 ID' },
              { name: 'index', type: 'string', description: '消息索引' },
              { name: 'seq', type: 'number', description: '会话内消息序号' },
              { name: 'msg_type', type: 'number', description: '消息类型，文本为 7' },
              { name: 'sender_uid', type: 'string', description: '发送者 uid（当前账号）' },
              { name: 'sender_sec_uid', type: 'string', description: '发送者 sec_uid' },
              { name: 'text', type: 'string', description: '文本内容' },
              { name: 'create_time', type: 'number', description: '消息时间（秒级时间戳）' },
              { name: 'is_self', type: 'boolean', description: '是否为自己发送，固定为 true' }
            ]
          }
        ]
      },
      {
        id: 'imContacts',
        name: '获取发起群聊联系人',
        description: '获取当前账号关注列表中的用户，用于发起群聊弹窗选择联系人，支持昵称 / 抖音号搜索',
        url: '/aweme/v1/web/im/contacts/',
        method: 'GET',
        params: [
          { name: 'count', type: 'number', required: false, description: '返回数量，后端默认 50，最大 100', example: '50' },
          { name: 'keyword', type: 'string', required: false, description: '按昵称 / 抖音号 / 短 ID 搜索', example: '' },
          { name: 'max_time', type: 'string', required: false, description: '翻页游标（最大时间戳），默认 0', example: '0' },
          { name: 'min_time', type: 'string', required: false, description: '翻页游标（最小时间戳），默认 0', example: '0' }
        ],
        responseType: 'IImContactsRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 成功，8 未登录' },
          { name: 'status_msg', type: 'string', description: '状态信息' },
          {
            name: 'users',
            type: 'array',
            description: '联系人列表',
            children: [
              { name: 'uid', type: 'string', description: '用户 uid' },
              { name: 'sec_uid', type: 'string', description: '用户 sec_uid' },
              { name: 'nickname', type: 'string', description: '用户昵称' },
              { name: 'avatar', type: 'string', description: '头像 URL' },
              { name: 'unique_id', type: 'string', description: '抖音号' },
              { name: 'short_id', type: 'string', description: '短 ID' },
              { name: 'follow_status', type: 'number', description: '关注状态' },
              { name: 'follower_status', type: 'number', description: '粉丝状态' }
            ]
          },
          { name: 'has_more', type: 'boolean', description: '是否有更多联系人' },
          { name: 'max_time', type: 'number', description: '下一页翻页游标' }
        ]
      },
      {
        id: 'imConversationCreate',
        name: '发起单聊（创建会话）',
        description: '根据目标用户 uid 创建单聊会话（⚠️ 写操作，谨慎调用）',
        url: '/aweme/v1/web/im/conversation/create/',
        method: 'POST',
        params: [
          { name: 'to_user_id', type: 'string', required: true, description: '目标用户 uid' }
        ],
        responseType: 'IImCreateConversationRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 成功，8 未登录' },
          { name: 'status_msg', type: 'string', description: '状态信息' },
          {
            name: 'conversation',
            type: 'object',
            description: '创建成功的会话信息',
            children: [
              { name: 'conversation_id', type: 'string', description: '会话 ID' },
              { name: 'conversation_short_id', type: 'string', description: '会话短 ID' },
              { name: 'conversation_type', type: 'number', description: '会话类型' },
              { name: 'ticket', type: 'string', description: '会话票据' }
            ]
          }
        ]
      }
    ]
  }
]

/**
 * 获取所有 API 的扁平列表
 */
export function getAllApis() {
  return apiRegistry.flatMap(category => category.apis)
}

/**
 * 根据 ID 查找 API
 */
export function findApiById(id: string) {
  for (const category of apiRegistry) {
    const api = category.apis.find(a => a.id === id)
    if (api) return api
  }
  return null
}

/**
 * 根据关键词搜索 API
 */
export function searchApis(keyword: string) {
  const lowerKeyword = keyword.toLowerCase()
  return getAllApis().filter(
    api =>
      api.name.toLowerCase().includes(lowerKeyword) ||
      api.description.toLowerCase().includes(lowerKeyword) ||
      api.url.toLowerCase().includes(lowerKeyword)
  )
}