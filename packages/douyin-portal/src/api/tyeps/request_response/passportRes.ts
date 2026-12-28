/**
 * passport 登录接口通用外层结构
 * douyin-api 的 passport 代理统一返回 { data, message }
 */
export interface IPassportResult<T> {
  /** 业务数据 */
  data: T
  /** 上游返回的消息，例如 success / error */
  message?: string
  /** 部分上游接口会直接返回状态码 */
  status_code?: number
  /** 部分错误会直接返回 error 字段，例如缺少参数 */
  error?: string
}

/**
 * 获取登录二维码 data
 */
export interface IPassportQrcodeData {
  /** 应用名称，例如 抖音 */
  app_name: string
  /** 验证码 */
  captcha: string
  /** 扫码提示文案（JSON 字符串） */
  copywriting: string
  /** 描述链接 */
  desc_url: string
  /** 描述 */
  description: string
  /** 错误码，0 表示成功 */
  error_code: number
  /** 二维码过期时间（秒级时间戳） */
  expire_time: number
  /** 风控参数 */
  frontier_params?: Record<string, unknown>
  /** 是否为安全校验二维码（true 表示非正常登录二维码，不应作为登录二维码展示） */
  is_frontier?: boolean
  /** 二维码 PNG 的 base64（不含 data:image/png;base64, 前缀） */
  qrcode: string
  /** 二维码索引地址 */
  qrcode_index_url: string
  /** 轮询扫码状态用的 token */
  token: string
  /** 网页名称 */
  web_name: string
}

export type IPassportQrcodeRes = IPassportResult<IPassportQrcodeData>

/**
 * 轮询扫码状态 data
 * status 常见取值：new（未扫码）、scaned（已扫码待确认）、confirmed（已确认）、expired（已过期）
 */
export interface IPassportCheckQrconnectData {
  captcha?: string
  desc_url?: string
  description?: string
  error_code?: number
  status?: string | number
  redirect_url?: string
  [key: string]: unknown
}

export type IPassportCheckQrconnectRes = IPassportResult<IPassportCheckQrconnectData>

/**
 * 当前登录账号信息 data
 */
export interface IPassportAccountInfoData {
  app_id?: number
  avatar_url?: string
  country_code?: number
  description?: string
  email?: string
  error_code?: number
  gender?: number
  mobile?: string
  name?: string
  [key: string]: unknown
}

export type IPassportAccountInfoRes = IPassportResult<IPassportAccountInfoData>

/**
 * 发送短信验证码 / 短信登录的返回 data
 */
export interface IPassportActionData {
  error_code?: number
  description?: string
  [key: string]: unknown
}

export type IPassportSendCodeRes = IPassportResult<IPassportActionData>

export type IPassportSmsLoginRes = IPassportResult<IPassportActionData>