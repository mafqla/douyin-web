export function pickUrl(source: any): string {
  if (!source) return ''
  if (typeof source === 'string') return source
  const list = source.url_list || source.urlList
  if (Array.isArray(list) && list.length) return list[0] || ''
  if (typeof source.uri === 'string' && source.uri) {
    if (source.uri.startsWith('http')) return source.uri
  }
  return ''
}

export function formatCount(value: any): string {
  if (value === null || value === undefined || value === '') return ''
  if (typeof value === 'string') {
    if (/[万亿亿]/.test(value)) return value
    const n = Number(value)
    if (!Number.isFinite(n)) return value
    return formatCount(n)
  }
  const n = Number(value)
  if (!Number.isFinite(n) || n <= 0) return ''
  if (n >= 100000000) {
    return `${(n / 100000000).toFixed(1).replace(/\.0$/, '')}亿`
  }
  if (n >= 10000) {
    return `${(n / 10000).toFixed(1).replace(/\.0$/, '')}万`
  }
  return n.toLocaleString('zh-CN')
}

export function formatDuration(secondsOrUs: any): string {
  let n = Number(secondsOrUs || 0)
  if (!Number.isFinite(n) || n <= 0) return ''
  // 上游视频 duration 常以微秒返回
  if (n > 100000) n = n / 1000000
  const total = Math.max(0, Math.floor(n))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function getStreamUrls(streamUrl: any): string[] {
  if (!streamUrl) return []
  const urls: string[] = []
  const push = (v: any) => {
    if (!v) return
    if (typeof v === 'string') {
      if (v && !urls.includes(v)) urls.push(v)
      return
    }
    const u = pickUrl(v)
    if (u && !urls.includes(u)) urls.push(u)
  }
  const flv = streamUrl.flv_pull_url || {}
  const hlsMap = streamUrl.hls_pull_url_map || {}
  const order = ['FULL_HD1', 'HD1', 'SD1', 'SD2', 'LD1', 'LD2']

  // 旧版 flv_pull_url 的 FULL_HD1 通常是兼容性最好的 H.264 1080P 线路，优先使用。
  // 接口 options.qualities / main.sdk_params.VCodec 经常标错编码（标 h265 实际为 h264），
  // 不能据此过滤清晰度，否则首条直播只剩 md 640×360 的兼容流导致画面模糊。
  push(flv.FULL_HD1)

  try {
    const pullData = streamUrl?.live_core_sdk_data?.pull_data || {}
    const rawStreamData = pullData?.stream_data
    const parsedStreamData =
      typeof rawStreamData === 'string' ? JSON.parse(rawStreamData) : rawStreamData
    const data = parsedStreamData?.data || {}
    const qualities = Array.isArray(pullData?.options?.qualities)
      ? pullData.options.qualities
      : []
    const parseSdkParams = (main: any) => {
      try {
        const raw = main?.sdk_params
        return typeof raw === 'string' ? JSON.parse(raw) : raw || {}
      } catch {
        return {}
      }
    }
    const sorted = [...qualities]
      .filter((q: any) => q && Number(q?.disable || 0) === 0)
      .sort((a: any, b: any) => Number(b?.level || 0) - Number(a?.level || 0))
    const pushQuality = (key: string) => {
      const main = data?.[key]?.main
      if (!main) return false
      const before = urls.length
      // FLV 经本地媒体代理流式转发（补 Referer），首帧更快且无需处理 m3u8 子清单鉴权
      push(main.flv)
      push(main.hls)
      return urls.length > before
    }
    for (const q of sorted) {
      pushQuality(String(q?.sdk_key || ''))
    }
    // 补充 options 未列出但 stream_data 存在的清晰度（排除 ao 音频流），按码率从高到低兜底
    const extraKeys = Object.keys(data)
      .filter((key) => key !== 'ao' && data?.[key]?.main)
      .sort((a, b) => {
        const pa = parseSdkParams(data?.[a]?.main)
        const pb = parseSdkParams(data?.[b]?.main)
        return Number(pb?.vbitrate || 0) - Number(pa?.vbitrate || 0)
      })
    for (const key of extraKeys) {
      pushQuality(key)
    }
    if (!urls.length) {
      ;['origin', 'uhd', 'hd', 'sd', 'md', 'ld'].forEach(pushQuality)
    }
  } catch {
    // 忽略 stream_data 解析异常，继续使用分辨率映射兜底
  }

  // 其余旧版清晰度映射与 HLS 兜底；播放出错时 LivePreviewPlayer 会自动切到下一条线路
  order.forEach((k) => {
    push(flv[k])
    push(hlsMap[k])
  })
  Object.values(flv).forEach(push)
  Object.values(hlsMap).forEach(push)
  if (typeof streamUrl.hls_pull_url === 'string') push(streamUrl.hls_pull_url)
  return urls
}
