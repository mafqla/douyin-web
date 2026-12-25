import type { TextExtraItem } from '@/api/tyeps/request_response/commentListRes'
import emojiList from '@/components/common/dy-input/emojiList'

/** 评论内容解析后的片段，由模板渲染，不再拼接 HTML 字符串 */
export type CommentSegment =
  | { type: 'text'; text: string }
  | { type: 'user'; text: string; secUid: string }
  | { type: 'emoji'; text: string; url: string }

export const getEmojiUrl = (emojiCode: string): string | null => {
  const emoji = emojiList.find((emoji) => emoji.display_name === emojiCode)
  if (
    emoji &&
    emoji.emoji_url &&
    emoji.emoji_url.url_list &&
    emoji.emoji_url.url_list.length > 0
  ) {
    return emoji.emoji_url.url_list[0]
  } else {
    return null
  }
}

const EMOJI_SPLIT_RE = /(\[[^\[\]]+\])/g

/** 把纯文本按 [表情] 切成文本片段和表情片段 */
const pushTextWithEmoji = (segments: CommentSegment[], text: string) => {
  if (!text) return
  text.split(EMOJI_SPLIT_RE).forEach((part) => {
    if (!part) return
    const emojiUrl = part.startsWith('[') ? getEmojiUrl(part) : null
    if (emojiUrl) {
      segments.push({ type: 'emoji', text: part, url: emojiUrl })
    } else {
      segments.push({ type: 'text', text: part })
    }
  })
}

/**
 * @description 解析评论文本：@用户 与 [表情] 识别为独立片段，其余为纯文本
 * @param content 评论原文
 * @param textExtra 接口返回的文本额外信息
 * @returns 片段数组，交给模板渲染（文本会被 Vue 自动转义）
 */
export const parseComment = (
  content: string,
  textExtra?: TextExtraItem[]
): CommentSegment[] => {
  const segments: CommentSegment[] = []

  // 按 start 位置升序遍历，依次切出：普通文本 -> @用户 片段
  const extras = [...(textExtra ?? [])]
    .filter(
      (item) =>
        Number.isInteger(item.start) &&
        Number.isInteger(item.end) &&
        item.end > item.start &&
        item.start >= 0 &&
        item.end <= content.length
    )
    .sort((a, b) => a.start - b.start)

  let cursor = 0
  extras.forEach((item) => {
    if (item.start < cursor) return
    pushTextWithEmoji(segments, content.slice(cursor, item.start))
    segments.push({
      type: 'user',
      text: content.slice(item.start, item.end).trim(),
      secUid: item.sec_uid ?? ''
    })
    cursor = item.end
  })
  pushTextWithEmoji(segments, content.slice(cursor))

  return segments
}
