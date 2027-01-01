import type { INoticeItem } from '@/api/types/request-response/noticeRes'

export type NoticeKind =
  | 'comment'
  | 'digg'
  | 'follow'
  | 'danmaku'
  | 'unknown'

export interface NoticeView {
  /** 通知 ID（nid_str），用于删除 */
  nid: string
  /** 原始通知类型 */
  rawType: number
  kind: NoticeKind
  userName: string
  userAvatar: string
  userSecUid: string
  /** 互动动作文案，如「赞了你的评论」 */
  actionText: string
  /** 评论 / 点赞评论 / 弹幕内容 */
  content: string
  /** 视频封面 */
  cover: string
  dateText: string
  unread: boolean
  /** 合并的点赞人数 */
  mergeCount: number
  /** 点击后跳转路径 */
  targetPath: string
}

const pickUrl = (obj: any): string => {
  const list = obj?.url_list
  return Array.isArray(list) && list.length ? String(list[0]) : ''
}

const pickUser = (user: any) => ({
  name: String(user?.nickname || ''),
  avatar:
    pickUrl(user?.avatar_300x300) ||
    pickUrl(user?.avatar_thumb) ||
    pickUrl(user?.avatar_168x168) ||
    pickUrl(user?.avatar_larger),
  secUid: String(user?.sec_uid || '')
})

const pickCover = (aweme: any): string =>
  pickUrl(aweme?.video?.cover) ||
  pickUrl(aweme?.video?.origin_cover) ||
  pickUrl(aweme?.cover) ||
  pickUrl(aweme?.images?.[0]) ||
  ''

const pad = (n: number) => String(n).padStart(2, '0')

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()

/** 将通知时间格式化为抖音风格：刚刚 / x分钟前 / HH:mm / 昨天 HH:mm / x天前 / MM-DD / YYYY-MM-DD */
export function formatNoticeTime(time?: number): string {
  if (!time) return ''
  const ms = time < 1e12 ? time * 1000 : time
  const date = new Date(ms)
  if (Number.isNaN(date.getTime())) return ''
  const now = new Date()
  const diffMs = now.getTime() - ms
  if (diffMs < 0) return '刚刚'
  const diffDays = Math.floor((startOfDay(now) - startOfDay(date)) / 86400000)

  if (diffDays <= 0) {
    const diffMin = Math.floor(diffMs / 60000)
    if (diffMin < 1) return '刚刚'
    if (diffMin < 60) return `${diffMin}分钟前`
    return `${pad(date.getHours())}:${pad(date.getMinutes())}`
  }
  if (diffDays === 1) {
    return `昨天 ${pad(date.getHours())}:${pad(date.getMinutes())}`
  }
  if (diffDays < 7) return `${diffDays}天前`
  if (date.getFullYear() === now.getFullYear()) {
    return `${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  }
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** 将后端通知条目转换为页面展示用的视图模型 */
export function normalizeNotice(item: INoticeItem): NoticeView {
  const rawType = Number(item.type ?? 0)
  const base: NoticeView = {
    nid: String(item.nid_str ?? item.nid ?? ''),
    rawType,
    kind: 'unknown',
    userName: '',
    userAvatar: '',
    userSecUid: '',
    actionText: '与你互动',
    content: '',
    cover: '',
    dateText: formatNoticeTime(item.create_time),
    unread: item.has_read === false,
    mergeCount: 0,
    targetPath: ''
  }

  // 评论 / 回复 / @我的
  if (rawType === 31 && item.comment) {
    const c: any = item.comment
    const commentUser = pickUser(c.comment?.user)
    const aweme = c.aweme || {}
    const awemeId = aweme.aweme_id || item.aweme_id || ''
    const text = String(c.comment?.text || c.content || '')
    const replyText = String(c.reply_comment?.text || '')
    return {
      ...base,
      kind: 'comment',
      userName: commentUser.name || '用户',
      userAvatar: commentUser.avatar,
      userSecUid: commentUser.secUid,
      actionText: replyText ? '回复了你的评论' : '评论了你的视频',
      content: text || replyText,
      cover: pickCover(aweme),
      targetPath: awemeId ? `/video/${awemeId}` : ''
    }
  }

  // 点赞（点赞作品 / 点赞评论）
  if (rawType === 41 && item.digg) {
    const d: any = item.digg
    const likers: any[] = Array.isArray(d.from_user)
      ? d.from_user
      : d.from_user &&
          typeof d.from_user === 'object' &&
          Object.keys(d.from_user).length
        ? [d.from_user]
        : []
    const liker = pickUser(likers[0])
    const isCommentLike = !!d.comment?.text
    const verb = isCommentLike ? '赞了你的评论' : '赞了你的作品'
    const aweme = d.aweme || {}
    const awemeId = aweme.aweme_id || item.aweme_id || ''
    const mergeCount = Number(d.merge_count || likers.length || 1)
    return {
      ...base,
      kind: 'digg',
      userName: liker.name || '有人',
      userAvatar: liker.avatar,
      userSecUid: liker.secUid,
      actionText: mergeCount > 1 ? `等${mergeCount}人${verb}` : verb,
      content: isCommentLike ? String(d.comment.text) : String(aweme.desc || ''),
      cover: pickCover(aweme),
      mergeCount,
      targetPath: awemeId ? `/video/${awemeId}` : ''
    }
  }

  // 新粉丝
  if (rawType === 33 && item.follow) {
    const f: any = item.follow
    const u = pickUser(f.from_user)
    return {
      ...base,
      kind: 'follow',
      userName: u.name || '用户',
      userAvatar: u.avatar,
      userSecUid: u.secUid,
      actionText: String(f.content || '关注了你'),
      content: '',
      cover: '',
      targetPath: u.secUid ? `/user/${u.secUid}` : ''
    }
  }

  // 互动通知（弹幕等）
  if (item.interactive_notice) {
    const n: any = item.interactive_notice
    const u = pickUser(n.from_user)
    const aweme = n.aweme || {}
    const awemeId = aweme.aweme_id || item.aweme_id || ''
    const isDanmaku = rawType === 9009
    return {
      ...base,
      kind: isDanmaku ? 'danmaku' : 'unknown',
      userName: String(n.author || u.name || '用户'),
      userAvatar: pickUrl(n.avatar_url) || u.avatar,
      userSecUid: u.secUid,
      actionText: isDanmaku ? '发了一条弹幕' : String(n.label_text || '与你互动'),
      content: String(n.title || n.desc || n.content || ''),
      cover: pickCover(aweme),
      targetPath: awemeId ? `/video/${awemeId}` : ''
    }
  }

  // 兜底：通用通知文案
  const g: any = item.general_notice || {}
  return {
    ...base,
    content: String(g.content || g.title || ''),
    targetPath: item.aweme_id ? `/video/${item.aweme_id}` : ''
  }
}