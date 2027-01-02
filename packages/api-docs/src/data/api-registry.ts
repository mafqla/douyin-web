import type { ApiCategory } from '@/types/api'

/**
 * 抖音 API 注册表
 * 与 douyin-api 的 docs/API.md（2027-01-02 版本）及 api/ 下实际路由逐条对齐
 * 默认前缀为 /aweme/v1/web（Blueprint 同时挂载在 /aweme/v2/web 下，路由一致），直播关注 Feed 与 passport 直连别名无前缀
 * 必填标记以后端代码是否强制校验为准，后端有默认值的参数写在 defaultValue 并在描述中注明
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
      },
      {
        id: 'getFriendFeed',
        name: '获取朋友页视频流',
        description: '朋友页（/friend）视频流，返回互相关注好友发布的视频；对应抖音网页版 familiar/feed 接口',
        url: '/aweme/v1/web/familiar/feed/',
        method: 'GET',
        params: [
          { name: 'cursor', type: 'number', required: false, defaultValue: 0, description: '分页游标，首次传 0，之后取上次响应 cursor', example: '0' },
          { name: 'level', type: 'number', required: false, defaultValue: 1, description: '层级参数，首次传 1', example: '1' },
          { name: 'pull_type', type: 'string', required: false, defaultValue: '0', description: '拉取类型：0 刷新、2 上滑加载更多（兼容 pullType 命名）', example: '0', enum: [
            { label: '刷新', value: '0' },
            { label: '加载更多', value: '2' }
          ] },
          { name: 'refresh_type', type: 'string', required: false, description: '刷新类型（可选，不传则后端不向上游提交该字段）', example: '' },
          { name: 'aweme_ids', type: 'string', required: false, description: '当前停留作品的 ID（可选，用于刷新后定位）', example: '' },
          { name: 'room_ids', type: 'string', required: false, description: '当前直播间的 room_id（可选）', example: '' },
          { name: 'recent_gids', type: 'string', required: false, description: '最近看过的作品 ID 列表（可选）', example: '' }
        ],
        responseType: 'IFriendFeedRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功；-1 表示上游返回空数据时后端兜底' },
          { name: 'status_msg', type: 'string', description: '状态描述（兜底时为错误提示）' },
          {
            name: 'data',
            type: 'array',
            description: '朋友视频流列表',
            children: [
              { name: 'aweme_id', type: 'string', description: '视频 ID' },
              { name: 'desc', type: 'string', description: '视频描述 / 文案' },
              { name: 'author', type: 'object', description: '作者信息（uid、sec_uid、nickname、avatar_thumb 等）' },
              { name: 'video', type: 'object', description: '视频信息（play_addr、cover、duration 等）' },
              { name: 'statistics', type: 'object', description: '统计数据（digg_count、comment_count、share_count 等）' },
              { name: 'label_text', type: 'string', description: '朋友互动标签文案（如「xx 等 3 位朋友赞过」）' },
              { name: 'text_extra', type: 'array', description: '话题 / @用户等富文本扩展信息' }
            ]
          },
          { name: 'cursor', type: 'number', description: '下一页游标' },
          { name: 'has_more', type: 'number', description: '是否还有更多：1 有、0 无' },
          { name: 'extra', type: 'object', description: '附加信息（logid、now 等）' },
          { name: 'log_pb', type: 'object', description: '日志埋点信息' }
        ],
        auth: 'login',
        tags: ['朋友页'],
        remark: '后端同时支持 GET 与 POST，参数可从 query / form / JSON body 读取；实际请求上游时使用 POST 空请求体并固定附加 address_book_access=2、gps_access=2；上游返回空数据时兜底返回 status_code=-1、status_msg=空数据、data=[]、has_more=0'
      },
      {
        id: 'getUserRecommend',
        name: '获取朋友页推荐好友',
        description: '朋友页右侧「你可能认识的人」推荐用户列表',
        url: '/aweme/v1/web/user/recommend/',
        method: 'GET',
        params: [
          { name: 'uid', type: 'string', required: false, description: '当前登录用户 uid（可选，不传则由后端从 Cookie 读取）', example: '' },
          { name: 'cursor', type: 'number', required: false, defaultValue: 0, description: '分页游标，首次传 0', example: '0' },
          { name: 'count', type: 'number', required: false, defaultValue: 12, description: '每页推荐人数，默认 12', example: '12' }
        ],
        responseType: 'IFriendRecommendRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功；-1 表示上游空数据兜底' },
          { name: 'status_msg', type: 'string', description: '状态描述' },
          {
            name: 'user_list',
            type: 'array',
            description: '推荐用户列表',
            children: [
              { name: 'user_info', type: 'object', description: '推荐用户资料（uid、sec_uid、nickname、avatar_thumb、unique_id、signature、follow_status 等）' },
              { name: 'recommend_reason', type: 'string', description: '推荐理由文案' },
              { name: 'items', type: 'array', description: '该用户的代表作品列表' }
            ]
          },
          { name: 'cursor', type: 'number', description: '下一页游标' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'extra', type: 'object', description: '附加信息' }
        ],
        auth: 'login',
        tags: ['朋友页'],
        remark: '后端固定附加 recommend_type=36、address_book_access=2、gps_access=2；上游返回空数据时兜底返回 status_code=-1、user_list=[]、has_more=false'
      },
      {
        id: 'dislikeRecommendUser',
        name: '移除推荐好友',
        description: '在朋友页推荐列表中移除某个推荐用户（写操作）',
        url: '/aweme/v1/web/recommend/user/dislike',
        method: 'GET',
        params: [
          { name: 'user_id', type: 'string', required: true, description: '要移除的推荐用户 uid（兼容 uid 别名）', example: '1234567890' }
        ],
        responseType: 'ICommonRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          { name: 'status_msg', type: 'string', description: '状态描述' }
        ],
        auth: 'login',
        tags: ['朋友页'],
        remark: '后端同时支持 GET 与 POST，参数可从 query / form / JSON body 读取；地址带不带末尾斜杠都可访问（上游路径为 /aweme/v1/web/recommend/user/dislike 不带斜杠）；缺少 user_id 时返回 400'
      },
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
        tags: ['登录'],
        remark: '同时提供无前缀直连别名 GET /passport/web/check_qrconnect/（供登录 SDK 直连，不带 /aweme/v1/web 前缀）'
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
        tags: ['登录'],
        remark: '同时提供无前缀直连别名 GET /passport/web/account/info/（供登录 SDK 直连，不带 /aweme/v1/web 前缀）'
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
        remark: '写操作：会真实发送短信，仅在用户主动点击「获取验证码」时调用；同时提供无前缀直连别名 POST /passport/web/send_sms_code/（供登录 SDK 直连）'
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
        remark: '写操作：会触发真实登录并更新后端本地 Cookie，登录后请调用 /user/profile/self/ 验证登录态；同时提供无前缀直连别名 POST /passport/web/sms_login/（供登录 SDK 直连）'
      },
      {
        id: 'syncBrowserSession',
        name: '同步浏览器登录会话',
        description: '把浏览器当前登录会话的 Cookie 与 security-sdk localStorage 同步到后端本地，用于登录态失效时恢复后端请求签名环境',
        url: '/aweme/v1/web/passport/browser/sync/',
        method: 'POST',
        params: [
          { name: 'cookies', type: 'string', required: true, description: '浏览器 Cookie：支持 Cookie 对象、Cookie 字符串或 CDP cookies 数组', example: 'sessionid=xxx; ttwid=xxx', location: 'body', remark: '字段别名 cookie；缺失时返回 400 {"error":"missing cookies"}' },
          { name: 'localStorage', type: 'object', required: false, description: '浏览器 localStorage（仅保留 security-sdk 相关前缀的键），对象或 JSON 字符串', example: '{"security-sdk-xxx":"..."}', location: 'body', remark: '字段别名 local_storage' },
          { name: 'ua', type: 'string', required: false, description: '浏览器 User-Agent，用于补齐 s_v_web_id 等可推导的安全 Cookie', example: '', location: 'body' }
        ],
        responseType: 'IBrowserSessionSyncRes',
        responseFields: [
          { name: 'ok', type: 'boolean', description: '是否同步成功，成功固定为 true' },
          { name: 'cookies', type: 'number', description: '本次写入的 Cookie 数量' },
          { name: 'has_sessionid', type: 'boolean', description: '合并后的 Cookie 中是否包含 sessionid' },
          { name: 'security_storage', type: 'number', description: '本次写入的 security-sdk localStorage 键数量' },
          { name: 'has_ticket_guard', type: 'boolean', description: '是否包含 bd_ticket_guard_* 票据字段' }
        ],
        auth: 'login',
        tags: ['登录', '写操作'],
        remark: '写操作：会覆盖后端本地 config/cookie.json 与浏览器签名环境文件（webeum/websign env），换账号时会先清理旧账号遗留的身份 Cookie；同步失败返回 500 {"error":"同步失败原因"}'
      },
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
        description: '获取通知详情：网页端按 id_list 批量查询，兼容旧版单条 notice_id_str 查询',
        url: '/aweme/v1/web/notice/detail/',
        method: 'GET',
        params: [
          { name: 'id_list', type: 'string', required: false, description: '批量通知列表 JSON 数组字符串，元素为 { notice_id_str, type }；优先于 notice_id_str 使用', example: '[{"notice_id_str":"1234567890","type":0}]', remark: '与 notice_id_str 二选一；网页端列表批量拉详情时传这个' },
          { name: 'notice_id_str', type: 'string', required: false, description: '单条通知 ID（取自通知列表的 nid_str），未传 id_list 时必填；后端会自动拼装成 id_list', example: '1234567890' },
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
        tags: ['通知'],
        remark: 'id_list 与 notice_id_str 都不传时返回 400 {"error":"Missing id_list or notice_id_str parameter"}'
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
          { name: 'min_time', type: 'number', required: false, description: '翻页游标，首次传 0', example: '0' },
          { name: 'notice_type', type: 'number', required: false, defaultValue: 0, description: '通知类型，网页端固定传 0', example: '0' }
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
        remark: '注意参数名是 notice_id，不是 notice_id_str；缺少 notice_id 时返回 400 {"error":"Missing notice_id parameter (use nid_str from notice list)"}'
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
      },
      {
        id: 'getFavoriteList',
        name: '获取作品通知点赞用户列表',
        description: '获取某条作品通知（「赞了你的作品」）下的点赞用户列表，通知侧边栏点开「赞了你的作品」时使用',
        url: '/aweme/v1/web/favorite/list/',
        method: 'GET',
        params: [
          { name: 'item_id', type: 'string', required: true, description: '作品 ID（取自通知列表的 aweme_id）', example: '7123456789012345678' },
          { name: 'count', type: 'number', required: false, defaultValue: 50, description: '每页数量，默认 50（与网页版一致）', example: '50' },
          { name: 'min_cursor', type: 'number', required: false, defaultValue: 0, description: '向上翻页游标，首次传 0', example: '0' },
          { name: 'max_cursor', type: 'number', required: false, defaultValue: 0, description: '向下翻页游标，首次传 0', example: '0' }
        ],
        responseType: 'IFavoriteListRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          { name: 'status_msg', type: 'string', description: '状态描述' },
          { name: 'user_list', type: 'array', description: '点赞用户列表（元素含 user_info、digg_time 等）' },
          { name: 'has_more', type: 'number', description: '是否还有更多：1 有、0 无' },
          { name: 'min_cursor', type: 'number', description: '向上翻页游标' },
          { name: 'max_cursor', type: 'number', description: '向下翻页游标' },
          { name: 'favorite_list_text', type: 'string', description: '点赞列表提示文案' }
        ],
        auth: 'login',
        tags: ['通知'],
        remark: '缺少 item_id 时返回 400 {"error":"Missing item_id parameter"}；与 notice/digg/list/ 的区别是参数名用 item_id（作品 ID）而不是 notice_id'
      },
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
          { name: 'keyword', type: 'string', required: true, description: '搜索关键词', example: '美食', remark: '后端不做空值校验，由上游决定结果；空字符串会返回空列表' },
          { name: 'offset', type: 'number', required: false, defaultValue: 0, description: '偏移量，首次传 0，后续按已加载数量累加', example: '0' },
          { name: 'count', type: 'number', required: false, defaultValue: 10, description: '每页数量，后端默认 10', example: '10' },
          {
            name: 'filter_selected',
            type: 'string',
            required: false,
            description: '筛选条件（JSON 字符串）：sort_type / public_time / filter_duration / search_range / content_type',
            example: '{"sort_type":0,"public_time":0,"filter_duration":"","search_range":"0","content_type":"0"}'
          },
          { name: 'is_filter_search', type: 'number', required: false, defaultValue: 0, description: '是否启用筛选：1 时才会把 filter_selected 传给上游', example: '0' },
          { name: 'search_channel', type: 'string', required: false, defaultValue: 'aweme_general', description: '搜索频道：综合 aweme_general、视频 aweme_video_web、用户 aweme_user_web、直播 aweme_live', example: 'aweme_general' },
          { name: 'search_source', type: 'string', required: false, defaultValue: 'normal_search', description: '搜索来源，综合搜索默认 normal_search；切换 Tab 时如 switch_tab、trending_hot_search', example: 'normal_search' },
          { name: 'search_id', type: 'string', required: false, description: '本次搜索会话 ID，翻页时原样回传；首次可不传', example: '' },
          { name: 'from_group_id', type: 'string', required: false, description: '来源作品 / 分组 ID（从视频信息中获取）', example: '' },
          { name: 'channel', type: 'string', required: false, defaultValue: 'channel_pc_web', description: '渠道标识', example: 'channel_pc_web' },
          { name: 'query_correct_type', type: 'number', required: false, defaultValue: 1, description: '是否做查询纠错：1 纠正、0 不纠正', example: '1' },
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
        remark: '后端固定附加 device_platform=webapp、aid=6383、channel=channel_pc_web；仅当 is_filter_search=1 时携带 filter_selected；翻页时回传 search_id',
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
      },
      {
        id: 'searchVideo',
        name: '搜索视频',
        description: '按关键词搜索视频（搜索结果「视频」Tab / 综合搜索视频频道）',
        url: '/aweme/v1/web/search/item/',
        method: 'GET',
        params: [
          { name: 'keyword', type: 'string', required: true, description: '搜索关键词', example: '美食' },
          { name: 'offset', type: 'number', required: false, defaultValue: 0, description: '偏移量，首次传 0', example: '0' },
          { name: 'count', type: 'number', required: false, defaultValue: 10, description: '每页数量，默认 10', example: '10' },
          { name: 'list_type', type: 'string', required: false, defaultValue: 'single', description: '列表类型：single 单列、multi 双列', example: 'single', enum: [
            { label: '单列', value: 'single' },
            { label: '双列', value: 'multi' }
          ] },
          { name: 'is_filter_search', type: 'number', required: false, defaultValue: 0, description: '是否启用筛选：1 时才会携带 filter_selected', example: '0' },
          { name: 'filter_selected', type: 'string', required: false, description: '筛选条件 JSON 字符串（sort_type / public_time / filter_duration / search_range / content_type）', example: '{"sort_type":0,"public_time":0,"filter_duration":"","search_range":"0","content_type":"0"}' },
          { name: 'search_channel', type: 'string', required: false, defaultValue: 'aweme_video_web', description: '搜索频道，视频 Tab 默认 aweme_video_web', example: 'aweme_video_web' },
          { name: 'search_source', type: 'string', required: false, defaultValue: 'normal_search', description: '搜索来源，普通搜索 normal_search；从热榜进入为 trending_hot_search', example: 'normal_search' },
          { name: 'search_id', type: 'string', required: false, description: '本次搜索会话 ID，翻页时原样回传；首次可不传', example: '' },
          { name: 'from_group_id', type: 'string', required: false, description: '来源作品 / 分组 ID（可选）', example: '' },
          { name: 'channel', type: 'string', required: false, defaultValue: 'channel_pc_web', description: '渠道标识', example: 'channel_pc_web' },
          { name: 'query_correct_type', type: 'number', required: false, defaultValue: 1, description: '是否做查询纠错：1 纠正、0 不纠正', example: '1' }
        ],
        responseType: 'SearchResponse',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          {
            name: 'data',
            type: 'array',
            description: '搜索结果列表',
            children: [
              { name: 'type', type: 'number', description: '结果类型：1 视频、996 含侧边栏视频、997 无视频' },
              { name: 'aweme_info', type: 'object', description: '视频信息（aweme_id、desc、author、video、statistics 等）' },
              { name: 'sub_card_list', type: 'array', description: '侧边栏卡片列表' },
              { name: 'card_info', type: 'object', description: '卡片信息' },
              { name: 'card_unique_name', type: 'string', description: '卡片唯一标识（video、toutiao_web、douyin_trending 等）' }
            ]
          },
          { name: 'cursor', type: 'number', description: '下一页游标（按 offset 翻页）' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'path', type: 'string', description: '搜索请求路径' },
          { name: 'log_pb', type: 'object', description: '日志埋点信息（impr_id 等）' },
          { name: 'extra', type: 'object', description: '附加信息（logid、fatal_item_ids 等）' }
        ],
        auth: 'none',
        tags: ['搜索'],
        remark: '后端固定附加 device_platform=webapp、aid=6383、channel=channel_pc_web；仅当 is_filter_search=1 时才向上游提交 filter_selected；翻页时需回传上一次的 search_id'
      },
      {
        id: 'searchUser',
        name: '搜索用户',
        description: '按关键词搜索用户（搜索结果「用户」Tab）',
        url: '/aweme/v1/web/discover/search/',
        method: 'GET',
        params: [
          { name: 'keyword', type: 'string', required: true, description: '搜索关键词', example: '抖音' },
          { name: 'offset', type: 'number', required: false, defaultValue: 0, description: '偏移量，首次传 0', example: '0' },
          { name: 'count', type: 'number', required: false, defaultValue: 12, description: '每页数量，默认 12', example: '12' },
          { name: 'list_type', type: 'string', required: false, defaultValue: 'single', description: '列表类型：single 单列、multi 双列', example: 'single', enum: [
            { label: '单列', value: 'single' },
            { label: '双列', value: 'multi' }
          ] },
          { name: 'is_filter_search', type: 'number', required: false, defaultValue: 0, description: '是否启用筛选：1 时才会携带 filter_selected', example: '0' },
          { name: 'filter_selected', type: 'string', required: false, description: '筛选条件 JSON 字符串', example: '' },
          { name: 'search_channel', type: 'string', required: false, defaultValue: 'aweme_user_web', description: '搜索频道，用户 Tab 默认 aweme_user_web', example: 'aweme_user_web' },
          { name: 'search_source', type: 'string', required: false, defaultValue: 'normal_search', description: '搜索来源，普通搜索 normal_search；切换 Tab 时为 switch_tab', example: 'normal_search' },
          { name: 'search_id', type: 'string', required: false, description: '本次搜索会话 ID，翻页时原样回传', example: '' },
          { name: 'from_group_id', type: 'string', required: false, description: '来源作品 / 分组 ID（可选）', example: '' },
          { name: 'channel', type: 'string', required: false, defaultValue: 'channel_pc_web', description: '渠道标识', example: 'channel_pc_web' },
          { name: 'query_correct_type', type: 'number', required: false, defaultValue: 1, description: '是否做查询纠错：1 纠正、0 不纠正', example: '1' }
        ],
        responseType: 'SearchUserResponse',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          {
            name: 'user_list',
            type: 'array',
            description: '用户搜索结果列表',
            children: [
              {
                name: 'user_info',
                type: 'object',
                description: '用户资料',
                children: [
                  { name: 'uid', type: 'string', description: '用户 uid' },
                  { name: 'sec_uid', type: 'string', description: '用户加密 ID' },
                  { name: 'nickname', type: 'string', description: '昵称' },
                  { name: 'unique_id', type: 'string', description: '抖音号' },
                  { name: 'short_id', type: 'string', description: '短 ID' },
                  { name: 'signature', type: 'string', description: '个人简介' },
                  { name: 'avatar_thumb', type: 'object', description: '头像' },
                  { name: 'follower_count', type: 'number', description: '粉丝数' },
                  { name: 'follower_count_str', type: 'string', description: '粉丝数展示文案' },
                  { name: 'total_favorited', type: 'number', description: '获赞数' },
                  { name: 'follow_status', type: 'number', description: '关注状态' },
                  { name: 'custom_verify', type: 'string', description: '认证信息' },
                  { name: 'room_id', type: 'string', description: '正在直播时的直播间 ID' }
                ]
              },
              { name: 'items', type: 'array', description: '该用户的代表作品列表' },
              { name: 'baikes', type: 'array', description: '相关百科信息' },
              { name: 'position', type: 'object', description: '召回位置信息' },
              { name: 'uniqid_position', type: 'string', description: '唯一位置标识' }
            ]
          },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'number', description: '下一页游标' },
          { name: 'type', type: 'number', description: '响应类型标识' },
          { name: 'log_pb', type: 'object', description: '日志埋点信息' },
          { name: 'extra', type: 'object', description: '附加信息' }
        ],
        auth: 'none',
        tags: ['搜索'],
        remark: '后端固定附加 device_platform=webapp、aid=6383、channel=channel_pc_web；切换 Tab 时 search_source 传 switch_tab'
      },
      {
        id: 'searchLive',
        name: '搜索直播',
        description: '按关键词搜索直播间（搜索结果「直播」Tab）',
        url: '/aweme/v1/web/live/search/',
        method: 'GET',
        params: [
          { name: 'keyword', type: 'string', required: true, description: '搜索关键词', example: '游戏' },
          { name: 'offset', type: 'number', required: false, defaultValue: 0, description: '偏移量，首次传 0', example: '0' },
          { name: 'count', type: 'number', required: false, defaultValue: 15, description: '每页数量，默认 15', example: '15' },
          { name: 'list_type', type: 'string', required: false, defaultValue: 'single', description: '列表类型：single 单列、multi 双列', example: 'single', enum: [
            { label: '单列', value: 'single' },
            { label: '双列', value: 'multi' }
          ] },
          { name: 'is_filter_search', type: 'number', required: false, defaultValue: 0, description: '是否启用筛选：1 时才会携带 filter_selected', example: '0' },
          { name: 'filter_selected', type: 'string', required: false, description: '筛选条件 JSON 字符串', example: '' },
          { name: 'search_channel', type: 'string', required: false, defaultValue: 'aweme_live', description: '搜索频道，直播 Tab 默认 aweme_live', example: 'aweme_live' },
          { name: 'search_source', type: 'string', required: false, defaultValue: 'switch_tab', description: '搜索来源，直播 Tab 必须传 switch_tab，否则上游返回 verify_check 安全校验', example: 'switch_tab' },
          { name: 'search_id', type: 'string', required: false, description: '本次搜索会话 ID，翻页时原样回传', example: '' },
          { name: 'device_platform', type: 'string', required: false, defaultValue: 'webapp', description: '设备平台', example: 'webapp' },
          { name: 'aid', type: 'string', required: false, defaultValue: '6383', description: '应用 ID（抖音网页版固定 6383）', example: '6383' },
          { name: 'channel', type: 'string', required: false, defaultValue: 'channel_pc_web', description: '渠道标识', example: 'channel_pc_web' },
          { name: 'query_correct_type', type: 'number', required: false, defaultValue: 1, description: '是否做查询纠错：1 纠正、0 不纠正', example: '1' },
          { name: 'os_version', type: 'string', required: false, defaultValue: '10', description: '系统版本标识', example: '10' }
        ],
        responseType: 'SearchLiveResponse',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          {
            name: 'data',
            type: 'array',
            description: '直播间搜索结果列表',
            children: [
              { name: 'type', type: 'number', description: '结果类型' },
              {
                name: 'lives',
                type: 'object',
                description: '直播间信息',
                children: [
                  { name: 'aweme_id', type: 'string', description: '关联作品 ID' },
                  { name: 'title', type: 'string', description: '直播标题' },
                  { name: 'room_id', type: 'string', description: '直播间 ID' },
                  { name: 'rawdata', type: 'string', description: '原始数据字符串' },
                  { name: 'author', type: 'object', description: '主播信息（nickname、sec_uid、room_id_str、avatar_thumb、room_cover、follow_info 等）' },
                  { name: 'stats', type: 'object', description: '直播统计（total_user、total_user_str、user_count_str 等）' },
                  { name: 'room_view_stats', type: 'object', description: '观看人数统计（is_hidden、user_count_str）' },
                  { name: 'video_feed_tag', type: 'string', description: '视频流标签' }
                ]
              }
            ]
          },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'number', description: '下一页游标' },
          { name: 'log_pb', type: 'object', description: '日志埋点信息' },
          { name: 'extra', type: 'object', description: '附加信息' }
        ],
        auth: 'none',
        tags: ['搜索'],
        remark: '直播 Tab 必须使用 search_source=switch_tab，否则上游返回 verify_check 校验页；后端固定附加 device_platform=webapp、aid=6383、channel=channel_pc_web'
      },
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
          { name: 'aweme_id', type: 'string', required: true, description: '视频 ID', example: '7123456789012345678' },
          { name: 'request_source', type: 'string', required: false, defaultValue: '0', description: '请求来源，详情页建议固定 0', example: '0', remark: '后端调用上游时固定附带 request_source=0、origin_type=detail_page' }
        ],
        responseType: 'IVideoDetailRes',
        remark: '上游返回空对象时后端原样透传 {}；视频不可见 / 已删除时 aweme_detail 为 null',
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
        description: '一次获取多个视频的详情，aweme_ids 支持 JSON 数组字符串或逗号分隔字符串；后端把参数转成 JSON 数组后以 POST 请求体提交上游',
        url: '/aweme/v1/web/multi/aweme/detail/',
        method: 'GET',
        params: [
          { name: 'aweme_ids', type: 'string', required: true, description: '视频 ID 列表（JSON 数组或逗号分隔）', example: '["7722066617496068314"]' },
          { name: 'request_source', type: 'number', required: false, defaultValue: 0, description: '请求来源，默认 0', example: '0' },
          { name: 'origin_type', type: 'string', required: false, defaultValue: 'detail_page', description: '详情来源标识', example: 'detail_page' }
        ],
        responseType: 'ICommonRes',
        remark: '后端同时支持 GET 与 POST（实际请求上游为 POST），带不带末尾斜杠均可；aweme_ids 传 JSON 数组字符串或逗号分隔字符串都会被规范化',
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
        description: '获取长视频 / 放映厅长视频详情（episode_id、aweme_id、vid 至少传一个）',
        url: '/aweme/v1/web/long/video/detail/',
        method: 'GET',
        params: [
          { name: 'episode_id', type: 'string', required: false, description: '长视频单集 ID（放映厅播放页优先传）', example: '' },
          { name: 'aweme_id', type: 'string', required: false, description: '视频 ID', example: '7123456789012345678' },
          { name: 'vid', type: 'string', required: false, description: '长视频 vid', example: '' }
        ],
        responseType: 'ICommonRes',
        responseFields: [{ name: 'aweme_detail', type: 'object', description: '长视频详情（含 aweme_id、desc、video、author、long_video_info 等）' }],
        remark: '参数原样透传上游 /aweme/v1/web/long/video/detail/，仅保留非空参数'
      },
      {
        id: 'getLongVideoMeta',
        name: '获取长视频元信息',
        description: '获取长视频 / 放映厅元信息（album_id、aweme_id、episode_id 等至少传一个）',
        url: '/aweme/v1/web/long/video/meta/',
        method: 'GET',
        params: [
          { name: 'album_id', type: 'string', required: false, description: '长视频专辑 / 节目 ID', example: '' },
          { name: 'aweme_id_current', type: 'string', required: false, description: '当前正在播放的视频 ID（用于定位当前集）', example: '' },
          { name: 'episode_id_current', type: 'string', required: false, description: '当前正在播放的单集 ID', example: '' },
          { name: 'aweme_id', type: 'string', required: false, description: '视频 ID', example: '7123456789012345678' },
          { name: 'vid', type: 'string', required: false, description: '长视频 vid', example: '' }
        ],
        responseType: 'ICommonRes',
        responseFields: [{ name: 'aweme_meta', type: 'object', description: '长视频元信息（含剧集列表、当前集、专辑信息等）' }],
        remark: '参数原样透传上游 /aweme/v1/web/long/video/meta/，仅保留非空参数'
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
          { name: 'item_id', type: 'string', required: true, description: '视频 ID（兼容 aweme_id 别名）', example: '7722066617496068314', remark: '与 aweme_id 二选一，item_id 优先' },
          { name: 'offset', type: 'number', required: false, defaultValue: 0, description: '偏移量，首次传 0', example: '0' },
          { name: 'cursor', type: 'number', required: false, defaultValue: 0, description: '游标，默认 0（与 offset 同为分页参数）', example: '0' },
          { name: 'count', type: 'number', required: false, defaultValue: 20, description: '每页数量，默认 20', example: '20' },
          { name: 'group_id', type: 'string', required: false, defaultValue: '0', description: '视频分组 ID，一般为 0', example: '0' },
          { name: 'app_name', type: 'string', required: false, defaultValue: 'aweme_pc', description: '应用名', example: 'aweme_pc' },
          { name: 'format', type: 'number', required: false, defaultValue: 0, description: '返回格式，0 为 protobuf 转 JSON（后端固定按 JSON 处理）', example: '0' }
        ],
        responseType: 'IDanmakuListRes',
        remark: '缺少 item_id 且缺少 aweme_id 时返回 400 {"error":"Missing item_id parameter"}；后端固定附加 device_platform=webapp、aid=6383',
        responseFields: [
          { name: 'danmaku_list', type: 'array', description: '弹幕列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'number', description: '下一页游标' },
          { name: 'total', type: 'number', description: '弹幕总数' }
        ]
      },
      {
        id: 'getDanmakuV2',
        name: '获取弹幕数据（按 32 秒分段）',
        description: '按 32 秒时间段拉取视频弹幕（网页播放器弹幕数据接口），后端自动补齐 start_time / end_time',
        url: '/aweme/v1/web/danmaku/get_v2/',
        method: 'GET',
        params: [
          { name: 'item_id', type: 'string', required: true, description: '视频 ID（兼容 aweme_id 别名）', example: '7722066617496068314' },
          { name: 'duration', type: 'number', required: false, defaultValue: 60000, description: '视频时长（毫秒），默认 60000；决定分段总数', example: '60000' },
          { name: 'start_time', type: 'number', required: false, defaultValue: 0, description: '本段起始时间（毫秒），不传默认 0', example: '0' },
          { name: 'end_time', type: 'number', required: false, description: '本段结束时间（毫秒），不传时后端按 start_time + 32000 计算', example: '32000' },
          { name: 'has_total', type: 'number', required: false, defaultValue: 0, description: '是否已拿到弹幕总数：0 否、1 是', example: '0' },
          { name: 'total', type: 'number', required: false, defaultValue: 0, description: '已知的弹幕总数（has_total=1 时传）', example: '0' },
          { name: 'authentication_token', type: 'string', required: false, description: '弹幕鉴权 token（可选）', example: '' },
          { name: 'enable_topic', type: 'number', required: false, defaultValue: 0, description: '是否启用话题弹幕：0 否、1 是', example: '0' },
          { name: 'format', type: 'number', required: false, defaultValue: 0, description: '返回格式，0 为 JSON', example: '0' }
        ],
        responseType: 'IDanmakuListRes',
        responseFields: [
          { name: 'danmaku_list', type: 'array', description: '本时间段内的弹幕列表（每条含 danmaku_id、text、offset_time、digg_count 等）' },
          { name: 'danmaku_total', type: 'number', description: '弹幕总数' },
          { name: 'start_time', type: 'number', description: '本段起始时间（毫秒）' },
          { name: 'end_time', type: 'number', description: '本段结束时间（毫秒）' }
        ],
        remark: '后端调用上游时固定附带 group_id=0、app_name=aweme_pc、format=0、duration=60000；每次请求只返回 start_time 到 end_time 这 32 秒内的弹幕'
      },
      {
        id: 'getDanmakuConf',
        name: '获取弹幕配置',
        description: '获取视频的弹幕配置信息',
        url: '/aweme/v1/web/danmaku/conf/get/',
        method: 'GET',
        params: [
          { name: 'aweme_id', type: 'string', required: true, description: '视频 ID（兼容 item_id 别名）', example: '7722066617496068314' },
          { name: 'conf_end_type', type: 'number', required: false, defaultValue: 4, description: '配置拉取场景值，网页端固定 4', example: '4' },
          { name: 'hardware_concurrency', type: 'number', required: false, defaultValue: 8, description: '设备硬件并发数，默认 8', example: '8' }
        ],
        responseType: 'ICommonRes',
        responseFields: [
          { name: 'danmaku_switch_status', type: 'number', description: '弹幕开关状态' },
          { name: 'danmaku_cnt', type: 'number', description: '弹幕数量' }
        ],
        remark: 'aweme_id 与 item_id 都缺省时返回 400 {"error":"Missing aweme_id parameter"}'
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
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          { name: 'status_msg', type: 'string', description: '状态描述' },
          { name: 'extra', type: 'object', description: '附加信息（logid 等）' }
        ],
        auth: 'login',
        tags: ['写操作'],
        remark: '后端同时支持 GET 与 POST，实际请求上游使用 POST；参数可从 query / form / JSON body 读取'
      },
      {
        id: 'diggComment',
        name: '点赞/取消点赞评论',
        description: '给视频评论点赞或取消点赞（写操作）',
        url: '/aweme/v1/web/comment/digg/',
        method: 'POST',
        params: [
          { name: 'cid', type: 'string', required: true, description: '评论 ID（兼容 comment_id 别名）', example: '7123456789012345678', location: 'body' },
          { name: 'aweme_id', type: 'string', required: true, description: '视频 ID（兼容 item_id 别名）', example: '7123456789012345678', location: 'body' },
          { name: 'digg_type', type: 'number', required: true, description: '操作类型：1 点赞、2 取消点赞（兼容 type 别名）', example: '1', location: 'body', enum: [
            { label: '点赞', value: '1' },
            { label: '取消点赞', value: '2' }
          ] },
          { name: 'item_type', type: 'number', required: false, defaultValue: 0, description: '作品类型，默认 0', example: '0', location: 'body' },
          { name: 'level', type: 'number', required: false, description: '评论层级（可选）', example: '1', location: 'body' },
          { name: 'enter_from', type: 'string', required: false, defaultValue: 'video_detail', description: '进入来源，默认 video_detail', example: 'video_detail', location: 'body' },
          { name: 'previous_page', type: 'string', required: false, defaultValue: 'video_detail', description: '上一页来源，默认 video_detail', example: 'video_detail', location: 'body' }
        ],
        responseType: 'ICommonRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          { name: 'status_msg', type: 'string', description: '状态描述' },
          { name: 'extra', type: 'object', description: '附加信息' }
        ],
        auth: 'login',
        tags: ['评论', '写操作'],
        remark: '后端同时支持 GET 与 POST，参数可从 query / form / JSON body 读取，带不带末尾斜杠均可；cid、aweme_id、digg_type 任一缺失返回 400，digg_type 只能为 1 或 2'
      },
      {
        id: 'publishComment',
        name: '发布视频评论',
        description: '在视频下发表评论或回复某条评论（写操作）',
        url: '/aweme/v1/web/comment/publish/',
        method: 'POST',
        params: [
          { name: 'aweme_id', type: 'string', required: true, description: '视频 ID（兼容 item_id 别名）', example: '7123456789012345678', location: 'body' },
          { name: 'text', type: 'string', required: true, description: '评论正文（兼容 content 别名）', example: '这条视频太好看了', location: 'body' },
          { name: 'reply_id', type: 'string', required: false, defaultValue: '0', description: '被回复评论的 cid，发表一级评论传 0', example: '0', location: 'body' },
          { name: 'reply_to_reply_id', type: 'string', required: false, defaultValue: '0', description: '被回复的楼中楼回复 ID，无则传 0', example: '0', location: 'body' },
          { name: 'text_extra', type: 'string', required: false, defaultValue: '[]', description: '富文本扩展 JSON 字符串（@用户 / 话题等）', example: '[]', location: 'body' },
          { name: 'comment_send_celltime', type: 'number', required: false, defaultValue: 0, description: '评论输入耗时（毫秒）', example: '0', location: 'body' },
          { name: 'comment_video_celltime', type: 'number', required: false, defaultValue: 0, description: '视频加载耗时（毫秒）', example: '0', location: 'body' },
          { name: 'enter_from', type: 'string', required: false, defaultValue: 'video_detail', description: '进入来源', example: 'video_detail', location: 'body' },
          { name: 'previous_page', type: 'string', required: false, description: '上一页来源（可选）', example: '', location: 'body' },
          { name: 'app_name', type: 'string', required: false, defaultValue: 'aweme', description: '应用名', example: 'aweme', location: 'body' }
        ],
        responseType: 'ICommentPublishRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功；非 0 常见为评论审核不通过或触发风控' },
          { name: 'status_msg', type: 'string', description: '状态描述 / 失败原因' },
          { name: 'comment', type: 'object', description: '发布成功后的评论对象（含 cid、text、create_time、digg_count、reply_comment_total、user 等）' },
          { name: 'extra', type: 'object', description: '附加信息' }
        ],
        auth: 'login',
        tags: ['评论', '写操作'],
        remark: '后端同时支持 GET 与 POST，参数可从 query / form / JSON body 读取，带不带末尾斜杠均可；aweme_id 和 text 缺失时返回 400'
      },
      {
        id: 'deleteComment',
        name: '删除视频评论',
        description: '删除自己发表的评论（写操作）',
        url: '/aweme/v1/web/comment/delete/',
        method: 'POST',
        params: [
          { name: 'cid', type: 'string', required: true, description: '要删除的评论 ID（兼容 comment_id 别名）', example: '7123456789012345678', location: 'body' }
        ],
        responseType: 'ICommonRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          { name: 'status_msg', type: 'string', description: '状态描述' },
          { name: 'extra', type: 'object', description: '附加信息' }
        ],
        auth: 'login',
        tags: ['评论', '写操作'],
        remark: '后端同时支持 GET 与 POST，参数可从 query / form / JSON body 读取；cid 缺失时返回 400 {"error":"missing cid"}'
      },
      {
        id: 'setDanmakuConf',
        name: '保存弹幕配置',
        description: '保存当前账号对某个视频的弹幕偏好（开关、透明度、字号、速度、显示区域等，写操作）',
        url: '/aweme/v1/web/danmaku/conf/set/',
        method: 'POST',
        params: [
          { name: 'item_id', type: 'string', required: true, description: '视频 ID（兼容 aweme_id 别名）', example: '7722066617496068314', location: 'body' },
          { name: 'conf_end_type', type: 'number', required: false, defaultValue: 4, description: '配置保存场景值，网页端固定 4', example: '4', location: 'body' },
          { name: 'opacity', type: 'number', required: false, description: '弹幕透明度（0-1 之间的小数）', example: '0.8', location: 'body' },
          { name: 'font_size', type: 'number', required: false, description: '弹幕字号档位', example: '1', location: 'body' },
          { name: 'speed', type: 'number', required: false, description: '弹幕速度档位', example: '1', location: 'body' },
          { name: 'region', type: 'number', required: false, description: '弹幕显示区域档位', example: '1', location: 'body' },
          { name: 'simplified_mode_switch', type: 'boolean', required: false, description: '是否开启简洁模式', example: 'false', location: 'body' },
          { name: 'switch', type: 'boolean', required: false, description: '弹幕总开关：true 开启、false 关闭', example: 'true', location: 'body' }
        ],
        responseType: 'ICommonRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          { name: 'status_msg', type: 'string', description: '状态描述' },
          { name: 'extra', type: 'object', description: '附加信息' }
        ],
        auth: 'login',
        tags: ['弹幕', '写操作'],
        remark: '仅接受 POST（JSON / form 均可），item_id 与 aweme_id 都缺时返回 400 {"error":"缺少 item_id 参数"}；布尔字段会规范化为 0 / 1 提交上游'
      },
      {
        id: 'postDanmaku',
        name: '发送弹幕',
        description: '向视频发送一条弹幕（写操作）',
        url: '/aweme/v1/web/danmaku/post_v2/',
        method: 'POST',
        params: [
          { name: 'item_id', type: 'string', required: true, description: '视频 ID（兼容 aweme_id 别名）', example: '7722066617496068314', location: 'body' },
          { name: 'offset_time', type: 'number', required: true, description: '弹幕出现时间点（毫秒）', example: '12000', location: 'body' },
          { name: 'text', type: 'string', required: true, description: '弹幕文本（兼容 content 别名）', example: '哈哈哈哈', location: 'body' },
          { name: 'user_id', type: 'string', required: false, description: '发送者 uid（可选，不传由上游从 Cookie 识别）', example: '', location: 'body' },
          { name: 'enter_from', type: 'string', required: false, defaultValue: 'video_detail', description: '进入来源', example: 'video_detail', location: 'body' },
          { name: 'previous_page', type: 'string', required: false, defaultValue: 'video_detail', description: '上一页来源', example: 'video_detail', location: 'body' }
        ],
        responseType: 'ICommonRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功；非 0 常见为弹幕审核未通过' },
          { name: 'status_msg', type: 'string', description: '状态描述' },
          { name: 'extra', type: 'object', description: '附加信息' }
        ],
        auth: 'login',
        tags: ['弹幕', '写操作'],
        remark: '仅接受 POST，item_id、text 缺失或 offset_time 非数字时返回 400；后端固定附加 device_platform=webapp、aid=6383 等参数'
      },
      {
        id: 'diggDanmaku',
        name: '点赞/取消点赞弹幕',
        description: '给弹幕点赞或取消点赞（写操作，GET 请求）',
        url: '/aweme/v1/web/danmaku/digg/',
        method: 'GET',
        params: [
          { name: 'danmaku_id', type: 'string', required: true, description: '弹幕 ID', example: '7123456789012345678', location: 'query' },
          { name: 'aweme_id', type: 'string', required: true, description: '视频 ID', example: '7722066617496068314', location: 'query' },
          { name: 'action_type', type: 'number', required: false, defaultValue: 0, description: '操作类型：1 点赞、0 取消点赞', example: '1', location: 'query', enum: [
            { label: '取消点赞', value: '0' },
            { label: '点赞', value: '1' }
          ] },
          { name: 'enter_from', type: 'string', required: false, defaultValue: 'video_detail', description: '进入来源', example: 'video_detail', location: 'query' },
          { name: 'previous_page', type: 'string', required: false, defaultValue: 'video_detail', description: '上一页来源', example: 'video_detail', location: 'query' }
        ],
        responseType: 'ICommonRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          { name: 'status_msg', type: 'string', description: '状态描述' },
          { name: 'extra', type: 'object', description: '附加信息' }
        ],
        auth: 'login',
        tags: ['弹幕', '写操作'],
        remark: '仅接受 GET；danmaku_id、aweme_id 缺失返回 400；成功时后端会在响应中回传 is_digg（true 已点赞 / false 未点赞）'
      },
      {
        id: 'deleteDanmaku',
        name: '删除弹幕',
        description: '删除自己发送的弹幕或自己视频下的弹幕（写操作）',
        url: '/aweme/v1/web/danmaku/delete_v2/',
        method: 'POST',
        params: [
          { name: 'danmaku_id', type: 'string', required: true, description: '要删除的弹幕 ID', example: '7123456789012345678', location: 'body' },
          { name: 'user_type', type: 'number', required: false, defaultValue: 1, description: '操作人身份：1 弹幕作者、2 视频作者', example: '1', location: 'body', enum: [
            { label: '弹幕作者', value: '1' },
            { label: '视频作者', value: '2' }
          ] },
          { name: 'app_name', type: 'string', required: false, defaultValue: 'aweme_pc', description: '应用名', example: 'aweme_pc', location: 'body' },
          { name: 'format', type: 'string', required: false, defaultValue: 'json', description: '返回格式', example: 'json', location: 'body' }
        ],
        responseType: 'ICommonRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          { name: 'status_msg', type: 'string', description: '状态描述' }
        ],
        auth: 'login',
        tags: ['弹幕', '写操作'],
        remark: '仅接受 POST，danmaku_id 缺失返回 400 {"error":"missing danmaku_id"}；后端固定附加 aid=6383、device_platform=webapp、group_id=0'
      },
      {
        id: 'reportDanmaku',
        name: '举报弹幕',
        description: '举报违规弹幕（写操作）',
        url: '/aweme/v1/web/danmaku/report/',
        method: 'POST',
        params: [
          { name: 'danmaku_id', type: 'string', required: true, description: '被举报的弹幕 ID', example: '7123456789012345678', location: 'body' },
          { name: 'reason', type: 'string', required: true, description: '举报原因（兼容 reason_text 别名）', example: '辱骂攻击', location: 'body' },
          { name: 'content', type: 'string', required: false, description: '举报补充说明（可选）', example: '', location: 'body' },
          { name: 'aweme_id', type: 'string', required: false, description: '弹幕所属视频 ID（可选）', example: '7722066617496068314', location: 'body' },
          { name: 'danmaku_user_id', type: 'string', required: false, description: '弹幕作者 uid（可选）', example: '', location: 'body' }
        ],
        responseType: 'ICommonRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          { name: 'status_msg', type: 'string', description: '状态描述' }
        ],
        auth: 'login',
        tags: ['弹幕', '写操作'],
        remark: '仅接受 POST，danmaku_id 或 reason 缺失返回 400；后端转发到上游 /aweme/v1/report/submit/（report_type=danmaku、app_id=6383），report_data 中附带 object_id、aweme_id、danmaku_user_id 等字段'
      },
      {
        id: 'proxyMedia',
        name: '媒体资源代理',
        description: '代理抖音 CDN 的视频 / 音频 / 图片 / 直播流直链，绕过上游 Referer 校验；m3u8 播放列表中的子清单与分片地址会被改写为代理地址',
        url: '/aweme/v1/web/media/proxy/',
        method: 'GET',
        params: [
          { name: 'url', type: 'string', required: true, description: '原始媒体地址（仅允许抖音 CDN 域名：douyinvod.com、douyinpic.com、byteimg.com、douyin.com、snssdk.com、amemv.com、ibytedtos.com、douyincdn.com、douyinliving.com、livehwc4.com、pstatp.com、bytecdn.cn，以及路径含 pull-hls- / pull-flv- 前缀的 CDN 边缘 IP）', example: 'https://v3-web.douyinvod.com/xxx/video.mp4', location: 'query' },
          { name: 'referer', type: 'string', required: false, description: '部分 CDN 校验的 Referer；不传时按域名自动推导（live.douyin.com / www.douyin.com）', example: 'https://www.douyin.com/', location: 'query' }
        ],
        responseType: 'MediaStreamResponse',
        responseFields: [
          { name: '响应体', type: 'binary', description: '非 JSON：原始媒体二进制流（视频 / 音频 / 图片），或 m3u8 文本播放列表（已改写为代理地址）' },
          { name: 'Content-Type', type: 'string', description: '透传上游媒体 MIME 类型（响应头）' },
          { name: 'Content-Length', type: 'string', description: '透传上游内容长度（响应头）' },
          { name: 'Content-Range', type: 'string', description: '透传上游分段范围，支持拖动进度条（响应头）' },
          { name: 'Accept-Ranges', type: 'string', description: '透传上游是否支持 Range 请求（响应头）' },
          { name: 'Cache-Control', type: 'string', description: '透传上游缓存策略（响应头）' },
          { name: 'ETag / Last-Modified', type: 'string', description: '透传上游缓存校验头（响应头）' }
        ],
        auth: 'none',
        tags: ['公共', '媒体'],
        remark: '请求时透传 Range 头；url 缺失返回 400，域名不在白名单返回 403，上游请求失败返回 502；m3u8 内的子清单与分片地址会被重写为 /api/aweme/v1/web/media/proxy/?url=...&referer=... 形式'
      },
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
          { name: 'sec_user_id', type: 'string', required: true, description: '用户加密 ID（sec_uid）', example: 'MS4wLjABAAAA...' }
        ],
        responseType: 'IUserDetailRes',
        responseFields: [{ name: 'user', type: 'object', description: '用户信息' }],
        remark: '仅请求 www.douyin.com 并自动补齐 bd-ticket-guard-* 请求头；结果缓存 120 秒（最近 32 个用户），同时后台异步预取该用户的关注数、粉丝数与看过的作品数'
      },
      {
        id: 'getSocialCount',
        name: '获取社交关系计数',
        description: '获取用户社交关系计数（关注 / 粉丝等），不传 sec_user_id 时取当前登录用户',
        url: '/aweme/v1/web/social/count/',
        method: 'GET',
        params: [
          { name: 'sec_user_id', type: 'string', required: false, description: '用户加密 ID（可选，不传取当前登录用户）', example: 'MS4wLjABAAAA...' },
          { name: 'source', type: 'number', required: false, description: '来源标识：侧边栏状态传 6，可返回分组计数 38 / 40 / 41 / 53', example: '6' }
        ],
        responseType: 'ICommonRes',
        responseFields: [
          { name: 'following_count', type: 'number', description: '关注数' },
          { name: 'follower_count', type: 'number', description: '粉丝数' },
          { name: 'following_count_str', type: 'string', description: '关注数展示文案（如 1.2万）' },
          { name: 'follower_count_str', type: 'string', description: '粉丝数展示文案（如 3.4万）' }
        ],
        remark: 'source=6 时返回分组字段（38 / 40 / 41 / 53），用于侧边栏「关注 / 朋友 / 粉丝」分组展示'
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
      },
      {
        id: 'getUserLandingSettings',
        name: '获取默认首页设置',
        description: '获取当前登录用户的默认首页（落地页）等设置，landing_mode：1 推荐、2 精选、3 关注',
        url: '/aweme/v1/web/get/user/settings/',
        method: 'GET',
        params: [],
        responseType: 'ICommonRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          { name: 'status_msg', type: 'string', description: '状态描述' },
          { name: 'landing_mode', type: 'number', description: '默认首页模式：1 推荐、2 精选、3 关注' },
          { name: 'setting_info', type: 'object', description: '其他用户设置项（键值结构，由上游返回）' }
        ],
        auth: 'login',
        tags: ['用户设置'],
        remark: '与 /aweme/v1/web/user/settings/ 不同：本接口用于读取「默认首页」等新版设置项'
      },
      {
        id: 'setUserSettings',
        name: '修改当前用户设置',
        description: '修改当前登录用户的设置项（写操作），如默认首页 landing_mode、AI 入口开关 ai_entry_closed 等',
        url: '/aweme/v1/web/set/user/settings/',
        method: 'POST',
        params: [
          { name: 'set_type', type: 'string', required: true, description: '设置类型：landing_mode（默认首页）、ai_entry_closed（AI 入口开关）、quit_select_tab 等', example: 'landing_mode', location: 'body' },
          { name: 'set_info', type: 'string', required: true, description: '设置内容，JSON 字符串，例如 {"landing_mode":1} 或 {"ai_entry_closed":1}', example: '{"landing_mode":1}', location: 'body' }
        ],
        responseType: 'ICommonRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          { name: 'status_msg', type: 'string', description: '状态描述' }
        ],
        auth: 'login',
        tags: ['用户设置', '写操作'],
        remark: '写操作：set_type 或 set_info 缺失返回 400；后端会补 set_info 为空对象 {}，并固定附带 device_platform=webapp、aid=6383'
      },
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
          { name: 'series_id', type: 'string', required: true, description: '短剧 / 系列 ID', example: '7123456789012345678' },
          { name: 'req_from', type: 'string', required: false, defaultValue: 'channel_pc_web', description: '请求来源标识', example: 'channel_pc_web' }
        ],
        responseType: 'ISeriesDetailRes',
        remark: '后端固定附加 device_platform=webapp、aid=6383、channel=channel_pc_web',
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
          { name: 'count', type: 'number', required: false, defaultValue: 12, description: '数量，默认 12', example: '12' },
          { name: 'pull_type', type: 'number', required: false, defaultValue: 2, description: '拉取类型：2 为短剧详情页默认值', example: '2' },
          { name: 'source', type: 'string', required: false, defaultValue: 'playlet_homepage_hot', description: '来源场景标识', example: 'playlet_homepage_hot' }
        ],
        responseType: 'ISeriesAwemeRes',
        responseFields: [
          { name: 'aweme_list', type: 'array', description: '视频列表' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'number', description: '下一页游标' }
        ],
        remark: '受上游风控与短剧 ID 有效性影响，可能返回空对象 {} 或 status_code=5；后端会固定附加 pull_type=2、source=playlet_homepage_hot 的默认值'
      },
      {
        id: 'getSeriesCardFeed',
        name: '获取短剧频道卡片 Feed',
        description: '短剧频道（/series）列表页的短剧卡片流，也用于短剧详情页底部推荐',
        url: '/aweme/v1/web/series/card/feed/',
        method: 'GET',
        params: [
          { name: 'offset', type: 'number', required: false, defaultValue: 0, description: '偏移量，首次传 0，之后按已加载卡片数累加', example: '0' },
          { name: 'count', type: 'number', required: false, defaultValue: 16, description: '每页卡片数量，默认 16', example: '16' }
        ],
        responseType: 'ISeriesCardFeedRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          {
            name: 'card_list',
            type: 'array',
            description: '短剧卡片列表',
            children: [
              { name: 'series_id', type: 'string', description: '短剧 / 系列 ID（部分卡片在 card_id / id 字段）' },
              { name: 'series_name', type: 'string', description: '短剧名称' },
              { name: 'cover', type: 'string', description: '封面图地址（部分在 cover_url / image 字段）' },
              { name: 'desc', type: 'string', description: '短剧简介' },
              { name: 'series_type', type: 'number', description: '短剧类型' },
              { name: 'update_status', type: 'string', description: '更新状态（连载中 / 已完结等）' }
            ]
          },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'string', description: '下一页游标（按 offset 翻页时可不使用）' }
        ],
        auth: 'none',
        tags: ['短剧'],
        remark: '后端固定附加 device_platform=webapp、aid=6383、channel=channel_pc_web；卡片字段命名在不同短剧间不完全统一，前端按 card_list 归一化读取'
      },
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
        description: '获取用户观看直播的历史记录（我的页「直播记录」Tab）',
        url: '/aweme/v1/web/webcast/history/feed/',
        method: 'GET',
        params: [
          { name: 'max_time', type: 'number', required: false, defaultValue: 0, description: '翻页时间戳游标，首次传 0，之后取响应 extra.max_time', example: '0' }
        ],
        responseType: 'ILiveRecordRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          { name: 'data', type: 'array', description: '观看过的直播间列表', children: [
            { name: 'type', type: 'number', description: '记录类型' },
            { name: 'rid', type: 'string', description: '直播间数字 ID' },
            { name: 'web_rid', type: 'string', description: '直播间网页 ID（直播间号）' },
            { name: 'live_status', type: 'number', description: '直播状态：1 直播中、2 已结束' },
            { name: 'latest_watch_time', type: 'number', description: '最近观看时间（秒级时间戳）' },
            { name: 'latest_watch_time_str', type: 'string', description: '最近观看时间展示文案' },
            { name: 'user_info', type: 'object', description: '主播信息（昵称、头像、sec_uid 等）' },
            { name: 'UserLiveRecord', type: 'object', description: '观看记录扩展信息' }
          ] },
          { name: 'extra', type: 'object', description: '分页信息（含 has_more、max_time、total 等）' }
        ],
        auth: 'login',
        remark: '后端请求上游 /webcast/feed/（直播 host）并固定附加 live_id=1、source_key=drawer_hot_live_history、need_map=1；原路径 /webcast/feed/ 现用于直播频道 Feed（见直播分类 getLiveFeed）'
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
    description: '直播频道 Feed、直播分类、直播间进入、礼物、互动、榜单、实时消息与关注直播 Feed',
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
      },
      {
        id: 'getLiveFeed',
        name: '获取直播频道 Feed',
        description: '直播频道首页 / 更多直播的推荐直播间列表（走 live.douyin.com 直播签名）',
        url: '/aweme/v1/web/webcast/feed/',
        method: 'GET',
        params: [
          { name: 'source_key', type: 'string', required: false, defaultValue: 'web_homepage_hot_web_live_card', description: '来源标识：首页直播卡片 web_homepage_hot_web_live_card、无感兴趣直播 web_homepage_none', example: 'web_homepage_hot_web_live_card' },
          { name: 'custom_count', type: 'number', required: false, defaultValue: 50, description: '期望返回数量，默认 50', example: '50' },
          { name: 'action', type: 'string', required: false, defaultValue: 'load_more', description: '加载动作：refresh 刷新、load_more 加载更多', example: 'load_more' },
          { name: 'action_type', type: 'string', required: false, defaultValue: 'loadmore', description: '加载类型：refresh、loadmore', example: 'loadmore' },
          { name: 'maxtime', type: 'string', required: false, defaultValue: '0', description: '翻页时间游标，首次传 0，之后取响应 max_time', example: '0' },
          { name: 'offset', type: 'string', required: false, defaultValue: '0', description: '翻页偏移量（部分场景使用）', example: '0' },
          { name: 'category', type: 'string', required: false, description: '直播分类 ID（可选，按分类筛选时传）', example: '' },
          { name: 'web_rid', type: 'string', required: false, description: '直播间号（可选，锚定某个直播间时传）', example: '' }
        ],
        responseType: 'ILiveFeedRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          { name: 'status_msg', type: 'string', description: '状态描述' },
          {
            name: 'data',
            type: 'object',
            description: '直播 feed 数据容器',
            children: [
              { name: 'data', type: 'array', description: '直播间列表', children: [
                { name: 'id_str', type: 'string', description: '直播间 ID' },
                { name: 'title', type: 'string', description: '直播标题' },
                { name: 'cover', type: 'object', description: '封面（url_list）' },
                { name: 'owner', type: 'object', description: '主播信息（nickname、avatar_thumb、sec_uid 等）' },
                { name: 'stats', type: 'object', description: '在线人数等统计' },
                { name: 'room_view_stats', type: 'object', description: '观看人数展示信息' },
                { name: 'stream_url', type: 'object', description: '推拉流地址（部分场景返回）' }
              ] },
              { name: 'has_more', type: 'number', description: '是否还有更多：1 有、0 无' },
              { name: 'max_time', type: 'string', description: '下一页时间游标，传给 maxtime' },
              { name: 'total', type: 'number', description: '总数量' }
            ]
          }
        ],
        auth: 'none',
        tags: ['直播频道'],
        remark: '后端使用直播域名（live=1）与直播签名请求上游，固定附加 app_name=douyin_web、live_id=1、device_platform=webapp、aid=6383 等参数；上游失败返回 502 与 {status_code:-1,status_msg,data:{data:[],has_more:0}}'
      },
      {
        id: 'getLivePartitionRooms',
        name: '获取直播分类房间列表',
        description: '直播频道按分类 Tab 拉取直播间列表（聊天 / 音乐 / 游戏等）',
        url: '/aweme/v1/web/webcast/web/partition/detail/room/v2/',
        method: 'GET',
        params: [
          { name: 'partition', type: 'string', required: false, defaultValue: '101', description: '直播分区 ID', example: '101', enum: [
            { label: '聊天', value: '101' },
            { label: '音乐', value: '102' },
            { label: '游戏', value: '103' },
            { label: '二次元', value: '104' },
            { label: '舞蹈', value: '105' },
            { label: '文化', value: '106' },
            { label: '生活', value: '107' },
            { label: '运动', value: '108' }
          ] },
          { name: 'offset', type: 'number', required: false, defaultValue: 0, description: '偏移量，首次传 0', example: '0' },
          { name: 'count', type: 'number', required: false, defaultValue: 15, description: '每页数量，默认 15', example: '15' },
          { name: 'partition_type', type: 'number', required: false, defaultValue: 4, description: '分区类型，默认 4', example: '4' },
          { name: 'req_from', type: 'number', required: false, defaultValue: 2, description: '请求来源，默认 2', example: '2' },
          { name: 'enter_from', type: 'string', required: false, description: '进入来源（可选）', example: '' },
          { name: 'source', type: 'string', required: false, description: '来源标识（可选）', example: '' },
          { name: 'need_map', type: 'number', required: false, defaultValue: 1, description: '是否需要地图信息，默认 1', example: '1' },
          { name: 'web_rid', type: 'string', required: false, description: '直播间号（可选）', example: '' },
          { name: 'sec_user_id', type: 'string', required: false, description: '主播 sec_uid（可选）', example: '' }
        ],
        responseType: 'ILivePartitionRoomsRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          {
            name: 'data',
            type: 'object',
            description: '分区房间数据容器',
            children: [
              { name: 'data', type: 'array', description: '直播间列表（元素含 id_str、title、cover、owner、stats、stream_url 等）' },
              { name: 'has_more', type: 'number', description: '是否还有更多：1 有、0 无' },
              { name: 'total', type: 'number', description: '总数量' }
            ]
          }
        ],
        auth: 'none',
        tags: ['直播频道'],
        remark: '后端固定附加 app_name=douyin_web、live_id=1、device_platform=webapp、aid=6383 等参数，使用直播域名与直播签名；上游失败返回 502 与 {status_code:-1,status_msg,data:{data:[],has_more:0}}'
      },
      {
        id: 'enterLiveRoom',
        name: '进入直播间',
        description: '进入直播间，获取房间详情、主播信息与推拉流地址',
        url: '/aweme/v1/web/webcast/room/web/enter/',
        method: 'GET',
        params: [
          { name: 'room_id_str', type: 'string', required: false, description: '直播间 ID（兼容 room_id 别名），与 web_rid 至少传一个', example: '7430000000000000000' },
          { name: 'web_rid', type: 'string', required: false, description: '直播间号（网页地址栏 live.douyin.com/ 后的数字），与 room_id_str 至少传一个', example: '123456789' },
          { name: 'enter_source', type: 'string', required: false, defaultValue: '', description: '进入来源标识（可选）', example: '' }
        ],
        responseType: 'ILiveRoomEnterRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          { name: 'status_msg', type: 'string', description: '状态描述' },
          {
            name: 'data',
            type: 'object',
            description: '进入直播间结果',
            children: [
              { name: 'data', type: 'object', description: '房间详情（含 id_str、title、status、stream_url、cover、stats、owner 等）' },
              { name: 'user', type: 'object', description: '当前登录用户信息（未登录时为空）' },
              { name: 'room_owner', type: 'object', description: '主播信息（部分场景返回）' }
            ]
          }
        ],
        auth: 'none',
        tags: ['直播间'],
        remark: '后端固定附加 app_name=douyin_web、live_id=1、device_platform=webapp、aid=6383；room_id_str / room_id / web_rid 全缺时返回 400；上游失败返回 502'
      },
      {
        id: 'getLiveGiftList',
        name: '获取直播间礼物列表',
        description: '获取直播间可赠送的礼物分页列表',
        url: '/aweme/v1/web/webcast/gift/list/',
        method: 'GET',
        params: [
          { name: 'room_id', type: 'string', required: true, description: '直播间 ID', example: '7430000000000000000' },
          { name: 'sec_anchor_id', type: 'string', required: false, description: '主播 sec_uid（可选）', example: '' },
          { name: 'device_id', type: 'string', required: false, description: '设备 ID（可选）', example: '' }
        ],
        responseType: 'ILiveGiftListRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          {
            name: 'data',
            type: 'object',
            description: '礼物数据容器',
            children: [
              {
                name: 'pages',
                type: 'array',
                description: '礼物分页列表',
                children: [
                  {
                    name: 'gifts',
                    type: 'array',
                    description: '礼物列表',
                    children: [
                      { name: 'id', type: 'string', description: '礼物 ID' },
                      { name: 'name', type: 'string', description: '礼物名称' },
                      { name: 'diamond_count', type: 'number', description: '所需抖币数量' },
                      { name: 'icon', type: 'object', description: '礼物图标（url_list）' },
                      { name: 'image', type: 'object', description: '礼物图片（部分礼物使用）' },
                      { name: 'gift_label_icon', type: 'object', description: '角标图标（可选）' },
                      { name: 'type', type: 'number', description: '礼物类型：1 普通礼物、2 效忠礼物等' }
                    ]
                  }
                ]
              }
            ]
          }
        ],
        auth: 'none',
        tags: ['直播间'],
        remark: '后端固定附加 app_name=douyin_web、live_id=1、device_platform=webapp、aid=6383；room_id 缺失返回 400；上游失败返回 502'
      },
      {
        id: 'getLiveInteractionInfo',
        name: '获取直播间互动配置',
        description: '获取直播间互动玩法配置（含粉丝团、点赞、聊天审核等开关与配置）',
        url: '/aweme/v1/web/webcast/room/interaction/info/',
        method: 'GET',
        params: [
          { name: 'room_id', type: 'string', required: true, description: '直播间 ID', example: '7430000000000000000' }
        ],
        responseType: 'ILiveInteractionInfoRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          { name: 'data', type: 'object', description: '互动配置数据（上游结构：含 like_info、fans_club、chat_config、reward_config 等）' }
        ],
        auth: 'none',
        tags: ['直播间'],
        remark: '后端固定附加 app_name=douyin_web、live_id=1、device_platform=webapp、aid=6383；room_id 缺失返回 400；上游失败返回 502'
      },
      {
        id: 'getLiveAudienceRank',
        name: '获取直播间在线观众榜',
        description: '获取直播间实时在线观众排行榜（在线观众面板）',
        url: '/aweme/v1/web/webcast/ranklist/audience/',
        method: 'GET',
        params: [
          { name: 'room_id', type: 'string', required: true, description: '直播间 ID', example: '7430000000000000000' },
          { name: 'anchor_id', type: 'string', required: false, defaultValue: '', description: '主播 uid（可选）', example: '' },
          { name: 'sec_anchor_id', type: 'string', required: false, defaultValue: '', description: '主播 sec_uid（可选）', example: '' },
          { name: 'ignore_toast', type: 'string', required: false, defaultValue: 'true', description: '是否忽略 Toast 提示', example: 'true' },
          { name: 'rank_type', type: 'string', required: false, defaultValue: '30', description: '榜单类型：30 在线观众榜', example: '30', enum: [
            { label: '在线观众榜', value: '30' }
          ] }
        ],
        responseType: 'ILiveAudienceRankRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          {
            name: 'data',
            type: 'object',
            description: '在线观众榜数据',
            children: [
              { name: 'ranks', type: 'array', description: '上榜观众列表（元素含 user、score、rank、fans_club 等）' },
              { name: 'total', type: 'number', description: '在线观众总数' },
              { name: 'self_info', type: 'object', description: '当前登录用户自己的排名信息（未上榜时为空）' }
            ]
          }
        ],
        auth: 'none',
        tags: ['直播间'],
        remark: '后端固定附加 app_name=douyin_web、live_id=1、device_platform=webapp、aid=6383；room_id 缺失返回 400；上游失败返回 502'
      },
      {
        id: 'getLiveRankEntrance',
        name: '获取直播间小时榜入口',
        description: '获取直播间小时榜 / 人气榜入口信息',
        url: '/aweme/v1/web/webcast/ranklist/hour_entrance/',
        method: 'GET',
        params: [],
        responseType: 'ILiveRankEntranceRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          { name: 'data', type: 'object', description: '小时榜入口数据（上游结构，含榜单入口、倒计时、当前排名等）' }
        ],
        auth: 'none',
        tags: ['直播间'],
        remark: '后端固定附加 app_name=douyin_web、live_id=1、device_platform=webapp、aid=6383；上游失败返回 502'
      },
      {
        id: 'fetchLiveImMessages',
        name: '拉取直播间实时消息',
        description: '拉取直播间实时弹幕 / 聊天 / 进场 / 点赞 / 送礼消息（上游 protobuf 转 JSON）',
        url: '/aweme/v1/web/webcast/im/fetch/',
        method: 'GET',
        params: [
          { name: 'room_id', type: 'string', required: true, description: '直播间 ID', example: '7430000000000000000' },
          { name: 'cursor', type: 'string', required: false, defaultValue: '', description: '消息游标，首次传空，之后取上次响应 cursor', example: '' },
          { name: 'internal_ext', type: 'string', required: false, defaultValue: '', description: '内部扩展游标（上游返回后原样回传）', example: '' },
          { name: 'user_unique_id', type: 'string', required: false, defaultValue: '', description: '当前用户唯一标识（可选）', example: '' }
        ],
        responseType: 'ILiveImFetchRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          { name: 'cursor', type: 'string', description: '下一次拉取的游标' },
          { name: 'internal_ext', type: 'string', description: '下一次拉取的 internal_ext' },
          { name: 'fetch_interval', type: 'number', description: '建议下次拉取间隔（毫秒）' },
          {
            name: 'messages',
            type: 'array',
            description: '聊天消息列表（仅保留可展示的聊天 / 进场 / 关注 / 点赞 / 送礼类型）',
            children: [
              { name: 'id', type: 'string', description: '消息 ID' },
              { name: 'type', type: 'number', description: '消息类型' },
              { name: 'kind', type: 'string', description: '消息分类：chat 聊天、join 进场、follow 关注、like 点赞、gift 送礼' },
              { name: 'text', type: 'string', description: '展示文本' },
              { name: 'name', type: 'string', description: '发送者昵称' },
              { name: 'uid', type: 'string', description: '发送者 uid' },
              { name: 'sec_uid', type: 'string', description: '发送者 sec_uid' },
              { name: 'avatar', type: 'string', description: '发送者头像 URL' },
              { name: 'level', type: 'number', description: '用户等级' },
              { name: 'timestamp', type: 'number', description: '消息时间戳（毫秒）' },
              { name: 'giftName', type: 'string', description: '礼物名称（kind=gift 时）' },
              { name: 'giftCount', type: 'number', description: '礼物数量（kind=gift 时）' }
            ]
          }
        ],
        auth: 'none',
        tags: ['直播间'],
        remark: 'room_id 缺失返回 400；上游失败时返回 502 并带 error=upstream_failed 或 sign_failed；游标 cursor / internal_ext 需每次用响应值回传以增量拉取'
      },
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
      },
      {
        id: 'getStickerAggregation',
        name: '获取自定义/收藏表情',
        description: '获取聊天表情面板中的自定义表情（收藏表情）聚合列表',
        url: '/aweme/v1/web/im/resource/list/aggregation',
        method: 'GET',
        params: [
          { name: 'custom_cursor', type: 'number', required: false, defaultValue: 0, description: '自定义表情翻页游标，首次传 0', example: '0' },
          { name: 'custom_page_size', type: 'number', required: false, defaultValue: 20, description: '自定义表情每页数量，默认 20', example: '20' }
        ],
        responseType: 'ICommonRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          { name: 'status_msg', type: 'string', description: '状态描述' },
          { name: 'data', type: 'object', description: '表情资源聚合数据（上游结构，含自定义收藏表情分组与贴纸列表）' }
        ],
        auth: 'login',
        remark: '后端固定附加 aid=1128、app_id=1128、scenes=CUSTOM_STICKER_PAGE 等参数；地址不带末尾斜杠'
      },
      {
        id: 'searchEmoticon',
        name: '搜索表情',
        description: '按关键词搜索聊天表情（表情面板搜索）',
        url: '/aweme/v1/web/im/resource/emoticon/search',
        method: 'GET',
        params: [
          { name: 'keyword', type: 'string', required: true, description: '搜索关键词（必填，为空返回 400）', example: '开心' },
          { name: 'cursor', type: 'number', required: false, defaultValue: 0, description: '翻页游标，首次传 0', example: '0' }
        ],
        responseType: 'ICommonRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          { name: 'status_msg', type: 'string', description: '状态描述' },
          { name: 'data', type: 'object', description: '表情搜索结果数据（上游结构，含表情列表与分页信息）' }
        ],
        auth: 'login',
        remark: 'keyword 为空返回 400 {"error":"keyword is required"}；后端固定附加 aid=1128、app_id=1128、need_effect=0'
      },
      {
        id: 'getTheaterFeed',
        name: '获取放映厅分类 Feed',
        description: '放映厅（/theater）按频道分类拉取长视频节目列表',
        url: '/aweme/v1/web/lvideo/theater/feed/',
        method: 'GET',
        params: [
          { name: 'count', type: 'number', required: false, defaultValue: 12, description: '每页数量，默认 12', example: '12' },
          { name: 'custom_album_type', type: 'number', required: false, defaultValue: 1, description: '节目分类：1 电影、2 电视剧、3 动画、4 综艺、5 纪录片', example: '1', enum: [
            { label: '电影', value: '1' },
            { label: '电视剧', value: '2' },
            { label: '动画', value: '3' },
            { label: '综艺', value: '4' },
            { label: '纪录片', value: '5' }
          ] },
          { name: 'cursor', type: 'number', required: false, defaultValue: 0, description: '翻页游标，首次传 0，之后取响应 cursor', example: '0' }
        ],
        responseType: 'ITheaterFeedRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          { name: 'status_msg', type: 'string', description: '状态描述' },
          { name: 'data', type: 'array', description: '节目（专辑）列表，元素含 album_id、album_name、cover、desc、episode_count、update_status 等' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'number', description: '下一页游标' }
        ],
        auth: 'none'
      },
      {
        id: 'getMediumRelatedFeed',
        name: '获取放映厅相关推荐',
        description: '放映厅长视频详情页的「相关推荐 / 更多节目」',
        url: '/aweme/v1/web/medium_related/feed/',
        method: 'GET',
        params: [
          { name: 'album_id', type: 'string', required: true, description: '当前节目（专辑）ID', example: '7123456789012345678' },
          { name: 'album_type', type: 'number', required: false, description: '节目类型（与放映厅分类一致，如 1 电影、2 电视剧等）', example: '1' },
          { name: 'related_aweme_id', type: 'string', required: false, description: '当前播放分集的 aweme_id（可选）', example: '' },
          { name: 'related_rt', type: 'string', required: false, description: '关联资源类型标识（可选）', example: '' },
          { name: 'scene', type: 'string', required: false, defaultValue: 'long_video', description: '场景标识，默认 long_video', example: 'long_video' },
          { name: 'cursor', type: 'number', required: false, defaultValue: 0, description: '翻页游标，首次传 0', example: '0' },
          { name: 'count', type: 'number', required: false, defaultValue: 12, description: '每页数量，默认 12', example: '12' }
        ],
        responseType: 'IMediumRelatedFeedRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功' },
          { name: 'status_msg', type: 'string', description: '状态描述' },
          { name: 'data', type: 'array', description: '相关推荐节目列表（元素含 album_id、album_name、cover、desc 等）' },
          { name: 'has_more', type: 'boolean', description: '是否有更多' },
          { name: 'cursor', type: 'number', description: '下一页游标' }
        ],
        auth: 'none',
        remark: 'album_id 缺失返回 400；后端默认 scene=long_video、cursor=0、count=12'
      },
      {
        id: 'pushWebSocket',
        name: '实时消息推送（WebSocket）',
        description: 'WebSocket 端点：后端定时轮询通知未读数与 IM 会话，向已连接客户端推送变化；客户端可发送 ping 保活',
        url: '/ws/push',
        method: 'GET',
        params: [
          { name: '客户端消息', type: 'string', required: false, description: '客户端可通过 WebSocket 发送 JSON：{"type":"ping"}，服务端回 {"type":"pong","ts":时间戳}；无需其他入参', location: 'body' }
        ],
        responseType: 'IPushMessage',
        responseFields: [
          { name: 'type', type: 'string', description: '推送类型：connected 连接成功、notice_count 通知未读数变化、message 私信变化、heartbeat 心跳、pong 对 ping 的响应' },
          { name: 'ts', type: 'number', description: '服务端时间戳（秒）' },
          { name: 'notice_count', type: 'array', description: 'notify_type=notice_count 时返回：通知分区未读数列表（元素含 notify_type、count）' },
          { name: 'changed_groups', type: 'array', description: '未读数发生变化的通知分组列表' },
          { name: 'has_new', type: 'boolean', description: 'notify_type=message 时返回：是否有新的未读私信' },
          { name: 'conversations', type: 'array', description: 'notify_type=message 时返回：有变化或未读的会话摘要列表' },
          { name: 'self_uid', type: 'string', description: '当前登录用户 uid' }
        ],
        auth: 'login',
        tags: ['推送'],
        remark: '非 HTTP JSON 接口，需用 WebSocket 客户端连接 ws://<后端地址>/ws/push（前缀路径 /api 同样可用）；后端每 15 秒轮询通知未读数、每 20 秒轮询 IM 会话、每 25 秒发送心跳（可用环境变量 WS_NOTICE_POLL_INTERVAL / WS_IM_POLL_INTERVAL / WS_HEARTBEAT_INTERVAL 调整）；登录后以 guest=true 连接会持续收到未读数推送'
      },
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
          { name: 'text', type: 'string', required: true, description: '文本内容，去除首尾空白后不能为空，最多 1000 字', remark: '兼容 content 字段名；text 与 content 都为空时返回 400' }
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
          { name: 'to_user_id', type: 'string', required: true, description: '目标用户 uid', remark: '兼容 uid 字段名；两者都缺时返回 400' }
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
  },
  {
    id: 'myPage',
    name: '我的页',
    description: '我的页「推荐」「我的预约」「AI 笔记」三个列表接口（仅登录后可用）',
    icon: 'FolderOpen',
    apis: [
      {
        id: 'getMyPageRecommend',
        name: '获取我的页推荐列表',
        description: '我的页「推荐」Tab 作品列表，仅互相关注的人可见（类似朋友圈）',
        url: '/aweme/v1/web/familiar/recommend/feed/',
        method: 'GET',
        params: [
          { name: 'sec_user_id', type: 'string', required: true, description: '当前登录用户的 sec_uid', example: 'MS4wLjABAAAA...' },
          { name: 'max_cursor', type: 'number', required: false, defaultValue: 0, description: '向下翻页游标，首次传 0', example: '0' },
          { name: 'min_cursor', type: 'number', required: false, defaultValue: 0, description: '向上翻页游标，首次传 0', example: '0' },
          { name: 'count', type: 'number', required: false, defaultValue: 18, description: '每页数量，默认 18', example: '18' },
          { name: 'from', type: 'number', required: false, defaultValue: 1, description: '来源标识，默认 1', example: '1' },
          { name: 'whale_cut_token', type: 'string', required: false, defaultValue: '', description: '个性化裁剪 token，默认空字符串', example: '' }
        ],
        responseType: 'IUserRecommendRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功；-1 表示上游空数据时后端兜底' },
          { name: 'status_msg', type: 'string', description: '状态描述' },
          { name: 'aweme_list', type: 'array', description: '推荐作品列表（元素含 aweme_id、desc、author、video、statistics、label_text 等）' },
          { name: 'max_cursor', type: 'number', description: '向下翻页游标' },
          { name: 'min_cursor', type: 'number', description: '向上翻页游标' },
          { name: 'has_more', type: 'number', description: '是否还有更多：1 有、0 无' },
          { name: 'total', type: 'number', description: '总条数' },
          { name: 'invalid_item_text', type: 'string', description: '不可见作品提示文案（如部分好友设置了可见范围）' },
          { name: 'invalid_item_count', type: 'number', description: '因权限不可见的作品数量' }
        ],
        auth: 'login',
        tags: ['我的页'],
        remark: '上游返回空数据时后端兜底返回 status_code=-1、status_msg=空数据、aweme_list=[]、has_more=0；后端固定附加 address_book_access=2、gps_access=2'
      },
      {
        id: 'getUserAppointmentList',
        name: '获取我的预约列表',
        description: '我的页「我的预约」Tab：直播 / 短剧 / 活动等预约记录列表',
        url: '/aweme/v1/web/user/appointment/list/',
        method: 'GET',
        params: [
          { name: 'appointment_type', type: 'number', required: false, defaultValue: 100, description: '预约类型，100 表示全部预约', example: '100' },
          { name: 'count', type: 'number', required: false, defaultValue: -1, description: '返回数量，-1 表示一次性返回全部', example: '-1' }
        ],
        responseType: 'IUserAppointmentRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功；-1 表示上游空数据时后端兜底' },
          { name: 'status_msg', type: 'string', description: '状态描述' },
          {
            name: 'appointment_list',
            type: 'array',
            description: '预约列表',
            children: [
              { name: 'appointment_id', type: 'string', description: '预约 ID' },
              { name: 'appointment_type', type: 'number', description: '预约类型' },
              { name: 'title', type: 'string', description: '预约标题' },
              { name: 'description', type: 'string', description: '预约描述' },
              { name: 'cover', type: 'string', description: '封面图地址' },
              { name: 'status', type: 'number', description: '预约状态' },
              { name: 'status_text', type: 'string', description: '预约状态展示文案' },
              { name: 'appointment_time', type: 'number', description: '预约开始时间（时间戳）' }
            ]
          }
        ],
        auth: 'login',
        tags: ['我的页'],
        remark: '上游返回空数据时后端兜底返回 status_code=-1、status_msg=空数据、appointment_list=[]'
      },
      {
        id: 'getAiNoteList',
        name: '获取 AI 笔记列表',
        description: '我的页「AI 笔记」Tab：抖音 AI 助手生成的视频笔记列表',
        url: '/aweme/v1/web/douyin/select/study/ai_assistant/note/list',
        method: 'GET',
        params: [
          { name: 'offset', type: 'number', required: false, defaultValue: 0, description: '偏移量，首次传 0，之后按已加载数量累加', example: '0' },
          { name: 'count', type: 'number', required: false, defaultValue: 10, description: '每页数量，默认 10', example: '10' },
          { name: 'filter_draft', type: 'string', required: false, defaultValue: 'true', description: '是否过滤草稿：true 只看正式笔记、false 包含草稿', example: 'true' }
        ],
        responseType: 'IAiNoteListRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功；-1 表示上游空数据时后端兜底' },
          { name: 'status_msg', type: 'string', description: '状态描述' },
          {
            name: 'ai_note_list',
            type: 'array',
            description: 'AI 笔记列表',
            children: [
              { name: 'note_id', type: 'string', description: '笔记 ID' },
              { name: 'title', type: 'string', description: '笔记标题' },
              { name: 'description', type: 'string', description: '笔记摘要 / 简介' },
              { name: 'draft', type: 'boolean', description: '是否为草稿' },
              { name: 'is_running', type: 'boolean', description: 'AI 是否仍在生成中（生成中前端展示加载态）' },
              { name: 'create_time', type: 'number', description: '创建时间（秒级时间戳）' },
              { name: 'modify_time', type: 'number', description: '最后修改时间（秒级时间戳）' },
              { name: 'related_item_info', type: 'object', description: '关联视频信息（aweme_id、desc、author、video、statistics 等）' }
            ]
          },
          { name: 'has_more', type: 'boolean', description: '是否有更多' }
        ],
        auth: 'login',
        tags: ['我的页', 'AI 笔记'],
        remark: '地址末尾有无斜杠都可访问（上游路径不带斜杠）；上游返回空数据时后端兜底返回 status_code=-1、status_msg=空数据、ai_note_list=[]、has_more=false'
      }
    ]
  },
  {
    id: 'microgame',
    name: '小游戏',
    description: '小游戏频道（/microgame）首页模块、分类、游戏列表与榜单接口（直连 www.douyin.com/mgplatform）',
    icon: 'Gamepad2',
    apis: [
      {
        id: 'getMicrogameHome',
        name: '获取小游戏首页模块',
        description: '小游戏频道首页楼层模块数据',
        url: '/aweme/v1/web/mgplatform/api/apps/gamehub/home',
        method: 'GET',
        params: [],
        responseType: 'IMicrogameRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功；-1 表示后端兜底失败' },
          { name: 'status_msg', type: 'string', description: '状态描述' },
          { name: 'data', type: 'object', description: '小游戏首页模块数据（上游 gamehub JSON 结构）' }
        ],
        auth: 'none',
        remark: '后端直接把路径重写到 https://www.douyin.com/mgplatform/api/apps/gamehub/home 并携带本地 Cookie 请求，不参与 a_bogus 签名；地址不带末尾斜杠；上游失败返回 502 与 {status_code:-1,status_msg,data:{}}'
      },
      {
        id: 'getMicrogameCategories',
        name: '获取小游戏分类',
        description: '小游戏频道顶部分类 Tab 列表',
        url: '/aweme/v1/web/mgplatform/api/apps/gamehub/categories',
        method: 'GET',
        params: [],
        responseType: 'IMicrogameRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功；-1 表示后端兜底失败' },
          { name: 'status_msg', type: 'string', description: '状态描述' },
          { name: 'data', type: 'object', description: '分类数据（上游 gamehub JSON 结构）' }
        ],
        auth: 'none',
        remark: '后端直接重写到 https://www.douyin.com/mgplatform/api/apps/gamehub/categories 并携带本地 Cookie 请求，不参与 a_bogus 签名；上游失败返回 502 与 {status_code:-1,status_msg,data:{}}'
      },
      {
        id: 'getMicrogameModules',
        name: '获取小游戏模块列表',
        description: '小游戏首页模块列表（今日推荐 / 新游速递 / 榜单 / 分类精选 / 福利等）',
        url: '/aweme/v1/web/mgplatform/api/apps/gamehub/modules',
        method: 'GET',
        params: [
          { name: 'offset', type: 'number', required: false, defaultValue: 0, description: '偏移量，首次传 0', example: '0' },
          { name: 'tab', type: 'string', required: false, description: '模块 Tab 标识（可选，如推荐 / 排行）', example: '' }
        ],
        responseType: 'IMicrogameRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功；-1 表示后端兜底失败' },
          { name: 'status_msg', type: 'string', description: '状态描述' },
          { name: 'data', type: 'object', description: '模块列表数据（上游 gamehub JSON 结构）' }
        ],
        auth: 'none',
        remark: '后端直连 https://www.douyin.com/mgplatform/api/apps/gamehub/modules 并携带本地 Cookie，不参与 a_bogus 签名；上游失败返回 502 与 {status_code:-1,status_msg,data:{}}'
      },
      {
        id: 'changeMicrogameModule',
        name: '小游戏模块换一换',
        description: '对某个小游戏模块执行「换一换」，返回新的游戏列表',
        url: '/aweme/v1/web/mgplatform/api/apps/gamehub/module/change',
        method: 'GET',
        params: [
          { name: 'module_id', type: 'string', required: true, description: '模块 ID', example: '123' },
          { name: 'module_type', type: 'number', required: false, description: '模块类型（可选）', example: '1' },
          { name: 'offset', type: 'number', required: false, defaultValue: 0, description: '偏移量，首次传 0', example: '0' },
          { name: 'limit', type: 'number', required: false, description: '返回数量（可选）', example: '12' },
          { name: 'tab', type: 'string', required: false, description: '模块 Tab 标识（可选）', example: '' }
        ],
        responseType: 'IMicrogameRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功；-1 表示后端兜底失败' },
          { name: 'status_msg', type: 'string', description: '状态描述' },
          { name: 'data', type: 'object', description: '换一换后的模块游戏数据（上游 gamehub JSON 结构）' }
        ],
        auth: 'none',
        remark: 'module_id 缺失返回 400；后端直连 gamehub 模块换一换接口并携带本地 Cookie，不参与 a_bogus 签名'
      },
      {
        id: 'getMicrogameCategoryGames',
        name: '获取小游戏分类下游戏列表',
        description: '按一级 / 二级分类拉取小游戏列表',
        url: '/aweme/v1/web/mgplatform/api/apps/gamehub/category/games',
        method: 'GET',
        params: [
          { name: 'first_category_id', type: 'string', required: true, description: '一级分类 ID', example: '1' },
          { name: 'second_category_id', type: 'string', required: false, description: '二级分类 ID（可选）', example: '' },
          { name: 'offset', type: 'number', required: false, defaultValue: 0, description: '偏移量，首次传 0', example: '0' },
          { name: 'limit', type: 'number', required: false, description: '返回数量（可选）', example: '20' },
          { name: 'tab', type: 'string', required: false, description: '分类 Tab 标识（可选）', example: '' }
        ],
        responseType: 'IMicrogameRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功；-1 表示后端兜底失败' },
          { name: 'status_msg', type: 'string', description: '状态描述' },
          { name: 'data', type: 'object', description: '分类下游戏列表数据（上游 gamehub JSON 结构）' }
        ],
        auth: 'none',
        remark: 'first_category_id 缺失返回 400；后端直连 gamehub 分类游戏接口并携带本地 Cookie，不参与 a_bogus 签名'
      },
      {
        id: 'getMicrogameRank',
        name: '获取小游戏榜单',
        description: '获取小游戏榜单（默认热门榜、畅销榜、新游榜）',
        url: '/aweme/v1/web/mgplatform/api/apps/gamehub/rank',
        method: 'GET',
        params: [
          { name: 'name[]', type: 'string', required: false, defaultValue: '热门榜', description: '榜单名称，可重复传多个；不传时后端默认查询 热门榜、畅销榜、新游榜', example: '热门榜', remark: 'query 写法为 name[]=热门榜&name[]=畅销榜' },
          { name: 'limit', type: 'number', required: false, defaultValue: 20, description: '每个榜单返回数量，默认 20', example: '20' },
          { name: 'offset', type: 'number', required: false, defaultValue: 0, description: '偏移量，首次传 0', example: '0' }
        ],
        responseType: 'IMicrogameRes',
        responseFields: [
          { name: 'status_code', type: 'number', description: '状态码，0 表示成功；-1 表示后端兜底失败' },
          { name: 'status_msg', type: 'string', description: '状态描述' },
          { name: 'data', type: 'object', description: '榜单数据（上游 gamehub JSON 结构，按榜单名分组）' }
        ],
        auth: 'none',
        remark: '后端直连 gamehub 榜单接口并携带本地 Cookie，不参与 a_bogus 签名；地址不带末尾斜杠；上游失败返回 502 与 {status_code:-1,status_msg,data:{}}'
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