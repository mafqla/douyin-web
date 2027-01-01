const escapeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

const renderInline = (text: string) => {
  const codeSpans: string[] = []
  let output = escapeHtml(text)

  output = output.replace(/`([^`\n]+)`/g, (_match, code: string) => {
    const index = codeSpans.push(code) - 1
    return `\u0000${index}\u0000`
  })

  output = output.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
  output = output.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
  output = output.replace(
    /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
  )
  output = output.replace(
    /(^|[\s(])(https?:\/\/[^\s<)]+)/g,
    '$1<a href="$2" target="_blank" rel="noopener noreferrer">$2</a>'
  )

  output = output.replace(/\u0000(\d+)\u0000/g, (_match, index: string) => {
    return `<code>${codeSpans[Number(index)] || ''}</code>`
  })

  return output
}

const renderPlainBlock = (source: string) => {
  const lines = source.replace(/\r\n/g, '\n').split('\n')
  const html: string[] = []
  let paragraph: string[] = []
  let listType: 'ul' | 'ol' | null = null
  let quoteLines: string[] = []

  const flushParagraph = () => {
    if (!paragraph.length) return
    html.push(`<p>${paragraph.map((line) => renderInline(line)).join('<br>')}</p>`)
    paragraph = []
  }

  const flushList = () => {
    if (!listType) return
    html.push(`</${listType}>`)
    listType = null
  }

  const flushQuote = () => {
    if (!quoteLines.length) return
    html.push(`<blockquote>${quoteLines.map((line) => renderInline(line)).join('<br>')}</blockquote>`)
    quoteLines = []
  }

  const flushAll = () => {
    flushParagraph()
    flushList()
    flushQuote()
  }

  for (const rawLine of lines) {
    const line = rawLine.trimEnd()
    const trimmed = line.trim()

    if (!trimmed) {
      flushAll()
      continue
    }

    const heading = trimmed.match(/^(#{1,3})\s+(.+)$/)
    if (heading) {
      flushAll()
      const level = Math.min(heading[1].length + 1, 4)
      html.push(`<h${level}>${renderInline(heading[2])}</h${level}>`)
      continue
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      flushAll()
      html.push('<hr>')
      continue
    }

    const quote = trimmed.match(/^>\s?(.*)$/)
    if (quote) {
      flushParagraph()
      flushList()
      quoteLines.push(quote[1])
      continue
    }
    flushQuote()

    const unordered = trimmed.match(/^[-*+]\s+(.+)$/)
    if (unordered) {
      flushParagraph()
      if (listType && listType !== 'ul') flushList()
      if (!listType) {
        listType = 'ul'
        html.push('<ul>')
      }
      html.push(`<li>${renderInline(unordered[1])}</li>`)
      continue
    }

    const ordered = trimmed.match(/^\d+[.)、]\s+(.+)$/)
    if (ordered) {
      flushParagraph()
      if (listType && listType !== 'ol') flushList()
      if (!listType) {
        listType = 'ol'
        html.push('<ol>')
      }
      html.push(`<li>${renderInline(ordered[1])}</li>`)
      continue
    }

    flushList()
    paragraph.push(trimmed)
  }

  flushAll()
  return html.join('')
}

/**
 * 轻量、安全的 Markdown 渲染：
 * 仅支持 AI 回答常用的标题、粗体、斜体、列表、引用、代码块与链接，并在渲染前转义 HTML。
 */
export const renderAiMarkdown = (source: string): string => {
  const text = (source || '').replace(/\r\n/g, '\n')
  if (!text.trim()) return ''

  const segments: string[] = []
  const fencePattern = /```([\w-]*)\n?([\s\S]*?)```/g
  let cursor = 0
  let match: RegExpExecArray | null

  while ((match = fencePattern.exec(text))) {
    if (match.index > cursor) {
      segments.push(renderPlainBlock(text.slice(cursor, match.index)))
    }
    const language = match[1] || ''
    const code = escapeHtml(match[2].replace(/\n$/, ''))
    segments.push(
      `<pre><code${language ? ` class="language-${escapeHtml(language)}"` : ''}>${code}</code></pre>`
    )
    cursor = fencePattern.lastIndex
  }

  if (cursor < text.length) {
    segments.push(renderPlainBlock(text.slice(cursor)))
  }

  return segments.join('')
}
