/**
 * HTML 转义：用于拼接到 v-html 中的用户文本，保证只有我们自己生成的标签会被解析
 */
export const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, (char) => {
    switch (char) {
      case '&':
        return '&amp;'
      case '<':
        return '&lt;'
      case '>':
        return '&gt;'
      case '"':
        return '&quot;'
      default:
        return '&#39;'
    }
  })

/** 转义正则特殊字符，用于把用户输入安全地构造成 RegExp */
export const escapeRegExp = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * @description 高亮完整关键词：命中的部分包成 `<span class="...">`，其余文本做 HTML 转义
 * @param text 原始文本
 * @param keyword 关键词（按字面匹配，不区分大小写）
 * @param className 高亮 span 的类名
 */
export const highlightKeyword = (
  text: string,
  keyword: string,
  className = 'highlight'
): string => {
  if (!keyword) return escapeHtml(text)
  const parts = text.split(new RegExp(`(${escapeRegExp(keyword)})`, 'gi'))
  return parts
    .map((part, index) =>
      index % 2 === 1
        ? `<span class="${className}">${escapeHtml(part)}</span>`
        : escapeHtml(part)
    )
    .join('')
}
