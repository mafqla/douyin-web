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
  // 优先按接口清晰度从高到低取浏览器可解码的 H.264 流（原画/超清优先）。
  // 注意 options.qualities 里的 v_codec 经常标错（如标 bytevc1 实际为 h264），
  // 真实编码以每条流 main.sdk_params.VCodec 为准；H.265 流在普通 Edge/Chrome MSE 中会黑屏。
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
    const getCodec = (main: any, q?: any) => {
      const sdkCodec = String(parseSdkParams(main)?.VCodec || '').toLowerCase()
      const optionCodec = String(q?.v_codec || '').toLowerCase()
      return sdkCodec || optionCodec
    }
    const isH264 = (codec: string) =>
      !codec || codec === '264' || codec === 'h264' || codec === 'avc'
    const sorted = [...qualities]
      .filter((q: any) => q && Number(q?.disable || 0) === 0)
      .sort((a: any, b: any) => Number(b?.level || 0) - Number(a?.level || 0))
    const pushQuality = (key: string) => {
      const main = data?.[key]?.main
      if (!main) return false
      const before = urls.length
      push(main.hls)
      push(main.flv)
      return urls.length > before
    }
    for (const q of sorted) {
      const key = String(q?.sdk_key || '')
      const main = data?.[key]?.main
      if (!main) continue
      if (!isH264(getCodec(main, q))) continue
      pushQuality(key)
    }
    // 没有 H.264 清晰度选项时，从 stream_data 里寻找兼容的 H.264 流（常见为 md），避免黑屏
    if (!urls.length) {
      const extraKeys = Object.keys(data)
        .filter((key) => key !== 'ao' && data?.[key]?.main)
        .sort((a, b) => {
          const ma = data?.[a]?.main || {}
          const mb = data?.[b]?.main || {}
          const pa = parseSdkParams(ma)
          const pb = parseSdkParams(mb)
          return Number(pb?.vbitrate || 0) - Number(pa?.vbitrate || 0)
        })
      for (const key of extraKeys) {
        const main = data?.[key]?.main
        if (!isH264(getCodec(main))) continue
        pushQuality(key)
      }
    }
    // 所有流均为 H.265 时最后兜底，交给浏览器判断是否支持
    if (!urls.length) {
      for (const q of sorted) {
        pushQuality(String(q?.sdk_key || ''))
      }
    }
    if (!urls.length) {
      ;['origin', 'uhd', 'hd', 'sd', 'md', 'ld'].forEach(pushQuality)
    }
  } catch {
    // 忽略 stream_data 解析异常，继续使用分辨率映射兜底
  }
  const flv = streamUrl.flv_pull_url || {}
  const hlsMap = streamUrl.hls_pull_url_map || {}
  const order = ['FULL_HD1', 'HD1', 'SD1', 'SD2', 'LD1', 'LD2']
  // FLV 经本地媒体代理流式转发（补 Referer），首帧更快且无需处理 m3u8 子清单鉴权；HLS 兜底
  order.forEach((k) => {
    push(flv[k])
    push(hlsMap[k])
  })
  Object.values(flv).forEach(push)
  Object.values(hlsMap).forEach(push)
  if (typeof streamUrl.hls_pull_url === 'string') push(streamUrl.hls_pull_url)
  return urls
}
