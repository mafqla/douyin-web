import type { IAwemeInfo, IRecommendChapterItem } from '@/api/types/common/aweme'

export interface IVideoChapter {
  // 章节开始时间（毫秒）
  startMs: number
  // 章节标题
  title: string
  // 章节简介
  detail: string
  // 格式化后的起始时间，如 00:03 / 01:02:03
  timeText: string
}

export interface IVideoChapterInfo {
  // 章节要点总述
  abstract: string
  // 按开始时间升序排列的章节列表
  chapters: IVideoChapter[]
}

export function formatChapterTime(ms: number) {
  const totalSeconds = Math.max(0, Math.floor((Number(ms) || 0) / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const pad = (value: number) => String(value).padStart(2, '0')
  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
  }
  return `${pad(minutes)}:${pad(seconds)}`
}

function normalizeChapter(
  raw: IRecommendChapterItem,
  index: number
): IVideoChapter | null {
  if (!raw || typeof raw !== 'object') return null
  const timestamp = Number(raw.timestamp ?? raw.start_time ?? 0)
  const startMs = Number.isFinite(timestamp) && timestamp > 0 ? timestamp : 0
  const title = String(
    raw.desc ?? raw.title ?? raw.chapter_title ?? raw.time ?? ''
  ).trim()
  const detail = String(
    raw.detail ?? raw.summary ?? raw.chapter_detail ?? ''
  ).trim()
  if (!title && !detail) return null
  return {
    startMs,
    title: title || `第${index + 1}章`,
    detail,
    timeText: formatChapterTime(startMs)
  }
}

/**
 * 从视频详情/推荐流数据中解析章节要点。
 * 仅当存在有效章节时返回结果，供控制栏按钮和章节侧栏展示。
 */
export function parseVideoChapters(
  aweme?: IAwemeInfo | null
): IVideoChapterInfo | null {
  if (!aweme) return null
  const info: any = (aweme as any).recommend_chapter_info
  const rawList: IRecommendChapterItem[] = Array.isArray(
    info?.recommend_chapter_list
  )
    ? info.recommend_chapter_list
    : Array.isArray((aweme as any).chapter_list)
      ? (aweme as any).chapter_list
      : []

  const chapters = rawList
    .map((item, index) => normalizeChapter(item, index))
    .filter((item): item is IVideoChapter => Boolean(item))
    .sort((a, b) => a.startMs - b.startMs)

  if (!chapters.length) return null

  return {
    abstract: String(info?.chapter_abstract ?? '').trim(),
    chapters
  }
}
