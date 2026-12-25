/**
 * 视频播放地址整理
 *
 * 抖音接口返回的 url_list 通常是：[签名 CDN 地址, 签名 CDN 地址, aweme/v1/play 地址]
 * - 签名 CDN 地址有防盗链校验，在第三方页面中经常直接 403
 * - aweme/v1/play 地址不带签名，但有频率限制，请求密集时会偶发 403
 *
 * 因此这里把 aweme/v1/play 地址排在最前，并为它生成“换线路 / 换域名”的备用地址，
 * 签名 CDN 地址放到最后兜底。播放器按顺序尝试，出错后切换到下一个。
 *
 * 同一视频各清晰度档位的 video_id 相同，清晰度由地址中的 ratio 参数决定
 * （不带 ratio 时默认 720p），所以清晰度切换也使用这个地址。
 */

const PLAY_PATH = '/aweme/v1/play/'
const PLAY_HOSTS = ['https://www.douyin.com', 'https://aweme.snssdk.com']

/** 是否为 aweme/v1/play 播放地址 */
export const isPlayUrl = (url: string): boolean => url.includes(PLAY_PATH)

/** 从地址中提取 video_id（优先取 video_id 参数，其次取 uri 本身） */
export const getVideoId = (value: string | undefined | null): string | null => {
  if (!value) return null
  const match = value.match(/[?&]video_id=([^&]+)/)
  if (match) return match[1]
  // 接口中的 play_addr.uri 字段本身就是 video_id
  return /^[a-z0-9]+$/i.test(value) ? value : null
}

/** 从一组地址或 uri 中找出 video_id */
export const findVideoId = (
  values: (string | undefined | null)[]
): string | null => {
  for (const value of values || []) {
    const videoId = getVideoId(value)
    if (videoId) return videoId
  }
  return null
}

/**
 * 生成指定清晰度的播放地址列表（按优先级排列）
 * @param videoId 视频 id
 * @param ratio 清晰度，如 1080p / 720p / 540p，不传则使用默认清晰度
 */
export const buildPlaySources = (
  videoId: string,
  ratio?: string
): string[] => {
  const ratioParam = ratio ? `&ratio=${encodeURIComponent(ratio)}` : ''
  const query = `?video_id=${encodeURIComponent(videoId)}${ratioParam}`
  return [
    `${PLAY_HOSTS[0]}${PLAY_PATH}${query}&line=0`,
    `${PLAY_HOSTS[0]}${PLAY_PATH}${query}&line=1`,
    `${PLAY_HOSTS[1]}${PLAY_PATH}${query}&line=0`
  ]
}

/**
 * 整理播放地址：aweme/v1/play 地址 -> 它的备用线路/域名 -> 签名 CDN 地址
 */
export const buildVideoSources = (
  urls: (string | undefined | null)[]
): string[] => {
  const valid = (urls || []).filter((url): url is string => !!url)
  const sources: string[] = []
  const push = (url: string | null | undefined) => {
    if (url && !sources.includes(url)) sources.push(url)
  }

  // 1. 接口给出的 play 地址及其备用线路
  const playUrls = valid.filter(isPlayUrl)
  const videoId = findVideoId(playUrls)
  if (videoId) {
    buildPlaySources(videoId).forEach(push)
  }
  playUrls.forEach(push)

  // 2. 签名 CDN 地址兜底
  valid
    .filter((url) => !isPlayUrl(url))
    .forEach(push)

  return sources
}
