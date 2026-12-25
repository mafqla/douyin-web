/**
 * 视频播放地址整理
 *
 * 抖音接口返回的 url_list 通常是：[签名 CDN 地址, 签名 CDN 地址, aweme/v1/play 地址]
 * - 签名 CDN 地址有防盗链校验，在第三方页面中经常直接 403
 * - aweme/v1/play 地址不带签名，但有频率限制，请求密集时会偶发 403
 *
 * 因此这里把 aweme/v1/play 地址排在最前，并为它生成“换线路 / 换域名”的备用地址，
 * 签名 CDN 地址放到最后兜底。播放器按顺序尝试，出错后切换到下一个。
 */

/** 从 aweme/v1/play 地址中提取 video_id */
const getVideoId = (url: string): string | null => {
  const match = url.match(/[?&]video_id=([^&]+)/)
  return match ? match[1] : null
}

/** 替换地址中的某个查询参数，不存在则追加 */
const withParam = (url: string, key: string, value: string): string => {
  if ([`?${key}=`, `&${key}=`].some((token) => url.includes(token))) {
    return url.replace(new RegExp(`([?&]${key}=)[^&]*`), `$1${value}`)
  }
  return `${url}${url.includes('?') ? '&' : '?'}${key}=${value}`
}

export const buildVideoSources = (urls: (string | undefined | null)[]): string[] => {
  const valid = (urls || []).filter((url): url is string => !!url)
  const playUrls = valid.filter((url) => /\/aweme\/v1\/play\//.test(url))
  const otherUrls = valid.filter((url) => !playUrls.includes(url))

  const sources: string[] = []
  const push = (url: string | null | undefined) => {
    if (url && !sources.includes(url)) sources.push(url)
  }

  // 1. 接口给出的 play 地址
  playUrls.forEach(push)

  // 2. 同一 video_id 的其它线路与域名，用于被限流时重试
  playUrls.forEach((url) => {
    const videoId = getVideoId(url)
    if (!videoId) return
    push(withParam(url, 'line', '1'))
    push(
      `https://aweme.snssdk.com/aweme/v1/play/?video_id=${encodeURIComponent(videoId)}&ratio=720p&line=0`
    )
  })

  // 3. 签名 CDN 地址兜底
  otherUrls.forEach(push)

  return sources
}
