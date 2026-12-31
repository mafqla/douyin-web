import { pickUrl } from '@/utils/channel-format'
import { toMediaProxyUrl } from '@/utils/media-proxy'

export interface TheaterCard {
  id: string
  episodeId: string
  awemeId: string
  type: number
  albumType: string
  title: string
  subtitle: string
  cover: string
  desc: string
  previewUrl: string
  authorName: string
  authorAvatar: string
  actors: string[]
  labelText: string
  seqsCount: number
  raw: any
}

export interface TheaterCategory {
  type: number
  key: string
  title: string
  subtitle: string
  color: string
}

export const THEATER_CATEGORIES: TheaterCategory[] = [
  { type: 4, key: 'variety', title: '综艺', subtitle: '自制综艺热播中', color: 'variety' },
  { type: 2, key: 'tv', title: '电视剧', subtitle: '经典剧集随心看', color: 'tv' },
  { type: 1, key: 'movie', title: '电影', subtitle: '免费大片看不停', color: 'movie' },
  { type: 5, key: 'doc', title: '纪录片', subtitle: '记录世间万象', color: 'doc' },
  { type: 3, key: 'anime', title: '动画', subtitle: '乐享精彩番剧', color: 'anime' }
]

// 与抖音网页版 /vschannel/<key> 路径保持一致
export const THEATER_CHANNEL_PATH_MAP: Record<string, string> = {
  variety: 'vs',
  tv: 'tv',
  movie: 'movie',
  doc: 'documentary',
  anime: 'anime'
}

const CHANNEL_KEY_ALIAS: Record<string, string> = {
  vs: 'variety',
  variety: 'variety',
  '4': 'variety',
  tv: 'tv',
  '2': 'tv',
  movie: 'movie',
  '1': 'movie',
  documentary: 'doc',
  doc: 'doc',
  '5': 'doc',
  anime: 'anime',
  '3': 'anime'
}

export function getTheaterChannelKey(category: Pick<TheaterCategory, 'key'>): string {
  return THEATER_CHANNEL_PATH_MAP[category.key] || category.key
}

export function findTheaterCategoryByChannelKey(keyOrType: string): TheaterCategory | null {
  const normalized = CHANNEL_KEY_ALIAS[String(keyOrType || '').toLowerCase()]
  if (!normalized) return null
  return THEATER_CATEGORIES.find((item) => item.key === normalized) || null
}

export function getTheaterChannelPath(category: Pick<TheaterCategory, 'key'>): string {
  return `/vschannel/${getTheaterChannelKey(category)}`
}

export function buildTheaterPreviewUrl(item: any): string {
  const video = item?.video || {}
  let videoModel: any = {}
  const raw = video?.video_model
  if (typeof raw === 'string') {
    try {
      videoModel = JSON.parse(raw)
    } catch {
      videoModel = {}
    }
  } else if (raw && typeof raw === 'object') {
    videoModel = raw
  }
  const list: any[] = Array.isArray(videoModel?.dynamic_video?.dynamic_video_list)
    ? videoModel.dynamic_video.dynamic_video_list
    : []
  const candidates = list.filter((entry) => entry && (entry.main_url || entry.backup_url))
  // 悬浮预览优先选择 720P 档位，不存在时再按清晰度从高到低取第一路
  let chosen = candidates.find((entry) => Number(entry.quality_type || 0) === 10)
  if (!chosen && candidates.length) {
    chosen = [...candidates].sort(
      (a, b) => Number(a.quality_type || 999) - Number(b.quality_type || 999)
    )[0]
  }
  const rawUrl =
    String(chosen?.main_url || chosen?.backup_url || '') ||
    pickUrl(video?.play_addr_h264?.url_list) ||
    pickUrl(video?.play_addr?.url_list) ||
    pickUrl(video?.play_addr_lowbr?.url_list)
  return toMediaProxyUrl(rawUrl)
}

export function normalizeTheaterCard(item: any, type: number): TheaterCard {
  const brief = item?.lvideo_brief || {}
  const album = brief.album_info || {}
  const episode = brief.episode_info || {}
  const actorList = Array.isArray(album.actor_list) ? album.actor_list : []
  const actors = actorList.map((a: any) => a?.name).filter(Boolean)
  const cover =
    pickUrl(album.cover) ||
    pickUrl(album.large_cover_list) ||
    pickUrl(album.medium_cover_list) ||
    pickUrl(album.thumb_cover_list) ||
    pickUrl(album.cover_list) ||
    pickUrl(item?.video?.cover) ||
    pickUrl(item?.video?.origin_cover)
  const fallbackTitle = String(album.title || item?.item_title || item?.desc || '精彩影视内容')
  const previewUrl = buildTheaterPreviewUrl(item)
  return {
    id: String(album.album_id || episode.aweme_id || item?.aweme_id || `${type}-${fallbackTitle}`),
    episodeId: String(episode.episode_id || item?.aweme_id || ''),
    awemeId: String(episode.aweme_id || item?.aweme_id || ''),
    type,
    albumType: album.album_type || '',
    title: fallbackTitle,
    subtitle: album.sub_title || '',
    cover,
    desc: album.intro || '',
    previewUrl,
    authorName: actors[0] || '',
    authorAvatar: pickUrl(actorList[0]?.avatar),
    actors,
    labelText: album.label_text || '',
    seqsCount: Number(album.seqs_count || 0),
    raw: album
  }
}
