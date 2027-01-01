/**
 * 搜索页通用格式化工具
 */

/** 点赞 / 粉丝等大数字格式化，始终保留单位 */
export function formatSearchCount(count?: number | string | null): string {
  const value = Number(count)
  if (!value || Number.isNaN(value)) return '0'
  if (value < 10000) return String(Math.trunc(value))
  if (value < 100000000) {
    const n = value / 10000
    return `${n.toFixed(1).replace(/\.0$/, '')}万`
  }
  const n = value / 100000000
  return `${n.toFixed(1).replace(/\.0$/, '')}亿`
}

/** 毫秒时长格式化为 mm:ss 或 hh:mm:ss */
export function formatSearchDuration(ms?: number | null): string {
  if (!ms || ms < 0) return ''
  const totalSeconds = Math.floor(Number(ms) / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const mm = String(minutes).padStart(2, '0')
  const ss = String(seconds).padStart(2, '0')
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`
}

/** 生成用户主页链接 */
export function getUserLink(secUid?: string): string {
  return secUid ? `/user/${secUid}` : 'javascript:;'
}

/** 生成视频 / 图集链接 */
export function getSearchAwemeLink(aweme: {
  aweme_id?: string
  aweme_type?: number
  is_live_photo?: number
}): string {
  if (!aweme?.aweme_id) return 'javascript:;'
  const isImageGallery = aweme.aweme_type === 68 && aweme.is_live_photo !== 1
  return isImageGallery
    ? `/note/${aweme.aweme_id}`
    : `/video/${aweme.aweme_id}`
}

/** 解析直播搜索条目的 rawdata，获取标题、观看人数、封面等 */
export function parseLiveRawData(raw?: string): {
  title?: string
  user_count?: number
  cover?: string
} {
  if (!raw) return {}
  try {
    const data = JSON.parse(raw)
    return {
      title: data?.title || '',
      user_count: Number(data?.user_count) || 0,
      cover: data?.cover?.url_list?.[0] || ''
    }
  } catch {
    return {}
  }
}