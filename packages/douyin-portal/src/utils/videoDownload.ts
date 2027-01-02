import type { BitRate } from '@/api/types/common/video'
import type { IAwemeInfo } from '@/api/types/common/aweme'
import { isImageGalleryType } from '@/utils/awemeLink'
import { toMediaProxyUrl } from '@/utils/mediaProxy'

export interface VideoQualityOption {
  value: string
  label: string
  definition: string
  urls: string[]
}

const DEFINITION_LABELS: Record<string, string> = {
  '2160p': '超清 4K',
  '1440p': '超清 2K',
  '1080p': '高清 1080P',
  '720p': '高清 720P',
  '540p': '标清 540P',
  '480p': '标清 480P',
  '360p': '流畅 360P'
}

const DEFINITION_ORDER: Record<string, number> = {
  '2160p': 0,
  '1440p': 1,
  '1080p': 2,
  '720p': 3,
  '540p': 4,
  '480p': 5,
  '360p': 6
}

function normalizeDefinition(raw: string): string {
  const value = String(raw || '').trim().toLowerCase()
  if (!value) return ''
  if (/^\d+p$/.test(value)) return value
  const match = value.match(/(\d{3,4})\s*p?/)
  if (match?.[1]) return `${match[1]}p`
  if (value === '4k' || value === 'uhd') return '2160p'
  if (value === 'fhd' || value === 'fullhd') return '1080p'
  if (value === 'hd') return '720p'
  if (value === 'sd' || value === 'md') return '540p'
  if (value === 'ld') return '360p'
  return ''
}

function parseBitRateDefinition(bitRate: BitRate): string {
  try {
    const extra = JSON.parse(bitRate.video_extra || '{}')
    const fromExtra = normalizeDefinition(String(extra?.definition || ''))
    if (fromExtra) return fromExtra
  } catch {
    // video_extra 可能为空或非 JSON，继续从 gear_name 推断
  }
  const fromGear = normalizeDefinition(String(bitRate.gear_name || ''))
  if (fromGear) return fromGear
  if (bitRate.play_addr?.height) {
    return normalizeDefinition(`${bitRate.play_addr.height}p`)
  }
  return ''
}

function qualityLabel(definition: string): string {
  if (DEFINITION_LABELS[definition]) return DEFINITION_LABELS[definition]
  if (definition) return definition.toUpperCase()
  return '默认清晰度'
}

function qualityWeight(definition: string): number {
  if (definition in DEFINITION_ORDER) return DEFINITION_ORDER[definition]
  const n = Number(definition.replace(/[^\d]/g, ''))
  return Number.isFinite(n) && n > 0 ? 1000 - n : 9999
}

/**
 * 将接口 bit_rate 数组解析为可选清晰度列表（按画质从高到低，优先 H.264 MP4）
 */
export function getVideoQualityOptions(
  bitRates?: BitRate[] | null
): VideoQualityOption[] {
  if (!Array.isArray(bitRates) || bitRates.length === 0) return []

  const map = new Map<string, { h264: string[]; other: string[] }>()
  for (const bitRate of bitRates) {
    if (!bitRate?.play_addr) continue
    const format = String(bitRate.format || '').toLowerCase()
    if (format && format !== 'mp4') continue
    const rawUrls = (bitRate.play_addr.url_list || []).filter(Boolean)
    if (!rawUrls.length) continue
    const definition = parseBitRateDefinition(bitRate) || 'default'
    const bucket = map.get(definition) || { h264: [], other: [] }
    const target = Number(bitRate.is_h265 || 0) === 0 ? bucket.h264 : bucket.other
    rawUrls.forEach((url) => {
      if (!target.includes(url)) target.push(url)
    })
    map.set(definition, bucket)
  }

  // 极少数视频只有 dash 或未知 format，兜底保留可用地址
  if (map.size === 0) {
    for (const bitRate of bitRates) {
      const rawUrls = (bitRate?.play_addr?.url_list || []).filter(Boolean)
      if (!rawUrls.length) continue
      let definition = parseBitRateDefinition(bitRate) || 'default'
      const bucket = map.get(definition) || { h264: [], other: [] }
      rawUrls.forEach((url) => {
        if (!bucket.other.includes(url)) bucket.other.push(url)
      })
      map.set(definition, bucket)
    }
  }

  return Array.from(map.entries())
    .map(([definition, bucket]) => ({
      value: definition,
      definition,
      label: qualityLabel(definition),
      urls: [...bucket.h264, ...bucket.other]
    }))
    .filter((item) => item.urls.length > 0)
    .sort((a, b) => qualityWeight(a.definition) - qualityWeight(b.definition))
}

/**
 * 按用户选择的清晰度挑选当前作品最接近的可用档位
 */
export function selectQualityOption(
  options: VideoQualityOption[],
  preference = 'best'
): VideoQualityOption | null {
  if (!options.length) return null
  if (!preference || preference === 'best') return options[0]
  const exact = options.find(
    (item) => item.definition === preference || item.value === preference
  )
  if (exact) return exact
  const target = Number(preference.replace(/[^\d]/g, ''))
  if (!Number.isFinite(target) || target <= 0) return options[0]
  let best = options[0]
  let bestDiff = Infinity
  for (const option of options) {
    const height = Number(option.definition.replace(/[^\d]/g, '')) || 0
    const diff = Math.abs(height - target) + (height > target ? 1 : 0)
    if (diff < bestDiff) {
      best = option
      bestDiff = diff
    }
  }
  return best
}

export function sanitizeFileName(
  name: string,
  fallback = 'douyin',
  maxLength = 60
): string {
  let value = String(name || '')
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+|\.+$/g, '')
  if (!value) value = fallback
  if (value.length > maxLength) value = value.slice(0, maxLength).trim()
  return value || fallback
}

export function getAwemeDownloadBaseName(aweme: IAwemeInfo): string {
  const desc = String(aweme?.desc || '').trim()
  const fallback = `douyin_${aweme?.aweme_id || Date.now()}`
  const safeDesc = desc ? sanitizeFileName(desc, '', 40) : ''
  return safeDesc
    ? `${safeDesc}_${aweme?.aweme_id || Date.now()}`
    : fallback
}

export function isImageGalleryAweme(aweme: IAwemeInfo): boolean {
  if (!aweme) return false
  if (isImageGalleryType(aweme)) return true
  return Array.isArray(aweme.images) && aweme.images.length > 0
}

export function getGalleryImageCandidates(aweme: IAwemeInfo): string[][] {
  const images = Array.isArray(aweme?.images) ? aweme.images : []
  const groups: string[][] = []
  for (const image of images) {
    const candidates = [
      ...(image?.download_url_list || []),
      ...(image?.url_list || [])
    ].filter(Boolean)
    const unique = Array.from(new Set(candidates))
    if (unique.length) groups.push(unique)
  }
  return groups
}

export function getGalleryImageUrls(aweme: IAwemeInfo): string[] {
  return getGalleryImageCandidates(aweme).map((group) => group[0])
}

/**
 * 根据图片 URL 推断稳定的扩展名（用于判断文件是否已存在）
 */
export function getImageFileExtension(url: string): string {
  const raw = String(url || '').split('?')[0].split('#')[0]
  const match = raw.match(/\.(png|webp|gif|jpeg|jpg)$/i)
  if (!match?.[1]) return 'jpg'
  const ext = match[1].toLowerCase()
  return ext === 'jpeg' ? 'jpg' : ext
}

export function getResponseContentLength(response: Response): number {
  const raw = response.headers.get('content-length')
  const total = Number(raw)
  return Number.isFinite(total) && total > 0 ? total : 0
}

export interface DownloadProgressInfo {
  loaded: number
  total: number
}

/**
 * 读取 Response 流为 Blob，并持续回调下载进度
 */
export async function readResponseToBlobWithProgress(
  response: Response,
  onProgress?: (info: DownloadProgressInfo) => void,
  signal?: AbortSignal
): Promise<Blob> {
  const total = getResponseContentLength(response)
  if (!response.body) {
    const blob = await response.blob()
    onProgress?.({ loaded: blob.size, total: total || blob.size })
    return blob
  }
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let loaded = 0
  while (true) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
    const { done, value } = await reader.read()
    if (done) break
    if (value?.byteLength) {
      chunks.push(value)
      loaded += value.byteLength
      onProgress?.({ loaded, total })
    }
  }
  const contentType = response.headers.get('content-type') || 'application/octet-stream'
  return new Blob(chunks as BlobPart[], { type: contentType })
}

export async function directoryFileExists(
  dirHandle: any,
  fileName: string
): Promise<boolean> {
  try {
    await dirHandle.getFileHandle(fileName)
    return true
  } catch {
    return false
  }
}

/**
 * 将下载响应流式写入用户选择的文件夹，并回调进度
 * 支持传入 initialOffset 从已有文件大小处续写
 */
export async function writeResponseToDirectoryFile(
  dirHandle: any,
  fileName: string,
  response: Response,
  options?: {
    signal?: AbortSignal
    onProgress?: (info: DownloadProgressInfo) => void
    initialOffset?: number
    totalSize?: number
    cleanupOnError?: boolean
  }
): Promise<void> {
  const signal = options?.signal
  const initialOffset = Math.max(0, Number(options?.initialOffset || 0))
  const responseLength = getResponseContentLength(response)
  const total = options?.totalSize
    ? options.totalSize
    : initialOffset + responseLength
  const fileHandle = await dirHandle.getFileHandle(fileName, { create: true })
  const writable =
    initialOffset > 0
      ? await fileHandle.createWritable({ keepExistingData: true })
      : await fileHandle.createWritable()
  let loaded = initialOffset
  try {
    if (initialOffset > 0) {
      await writable.seek(initialOffset)
    }
    if (initialOffset > 0) {
      options?.onProgress?.({ loaded, total })
    }
    if (response.body) {
      const reader = response.body.getReader()
      while (true) {
        if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
        const { done, value } = await reader.read()
        if (done) break
        if (value?.byteLength) {
          await writable.write(value)
          loaded += value.byteLength
          options?.onProgress?.({ loaded, total })
        }
      }
    } else {
      const blob = await response.blob()
      await writable.write(blob)
      loaded += blob.size
      options?.onProgress?.({ loaded, total: total || loaded })
    }
    await writable.close()
  } catch (error) {
    try {
      await writable.abort()
    } catch {
      try {
        await writable.close()
      } catch {
        // ignore
      }
    }
    if (options?.cleanupOnError !== false) {
      try {
        await dirHandle.removeEntry(fileName)
      } catch {
        // ignore
      }
    }
    throw error
  }
}

function buildUrlCandidates(urls: string[]): string[] {
  const candidates: string[] = []
  for (const raw of urls) {
    if (!raw) continue
    const proxied = toMediaProxyUrl(raw)
    if (proxied && !candidates.includes(proxied)) candidates.push(proxied)
    if (raw.startsWith('http') && !candidates.includes(raw)) candidates.push(raw)
    if (raw.startsWith('/') && !candidates.includes(raw)) candidates.push(raw)
  }
  return candidates
}

export async function fetchFirstOkResponse(
  urls: string[],
  signal?: AbortSignal
): Promise<Response> {
  let lastError: unknown = null
  for (const candidate of buildUrlCandidates(urls)) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
    try {
      const response = await fetch(candidate, { signal })
      if (!response.ok) {
        lastError = new Error(`HTTP ${response.status}`)
        continue
      }
      return response
    } catch (error) {
      if ((error as any)?.name === 'AbortError') throw error
      lastError = error
    }
  }
  throw lastError || new Error('没有可用的下载地址')
}

function isAbortLikeError(error: unknown): boolean {
  return (
    (error as any)?.name === 'AbortError' ||
    /aborted?/i.test(String((error as any)?.message || ''))
  )
}

function parseContentRangeTotal(response: Response): number {
  const contentRange = response.headers.get('content-range') || ''
  const match = contentRange.match(/\/(\d+)\s*$/)
  if (!match?.[1]) return 0
  const total = Number(match[1])
  return Number.isFinite(total) && total > 0 ? total : 0
}

export interface ResumableFetchResult {
  response: Response
  // 本次响应实际对应的起始字节偏移（服务器忽略 Range 时为 0）
  offset: number
  // 文件总大小（未知时为 0）
  total: number
}

/**
 * 支持断点续传的请求：从 offset 处请求 Range，服务器不支持时自动回退为从头下载
 */
export async function fetchResumableResponse(
  urls: string[],
  offset: number,
  signal?: AbortSignal
): Promise<ResumableFetchResult> {
  let lastError: unknown = null
  const startOffset = Math.max(0, Math.floor(offset))
  for (const candidate of buildUrlCandidates(urls)) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
    try {
      const headers: Record<string, string> =
        startOffset > 0 ? { Range: `bytes=${startOffset}-` } : {}
      const response = await fetch(candidate, {
        signal,
        headers: Object.keys(headers).length ? headers : undefined
      })
      // 已有文件大小超出当前远端文件（Range 416），从头重新下载
      if (response.status === 416 && startOffset > 0) {
        try {
          await response.body?.cancel()
        } catch {
          // ignore
        }
        const retry = await fetch(candidate, { signal })
        if (retry.ok) {
          return {
            response: retry,
            offset: 0,
            total:
              getResponseContentLength(retry) ||
              parseContentRangeTotal(retry)
          }
        }
        lastError = new Error(`HTTP ${retry.status}`)
        continue
      }
      if (!response.ok) {
        lastError = new Error(`HTTP ${response.status}`)
        continue
      }
      if (startOffset > 0 && response.status === 206) {
        const total =
          parseContentRangeTotal(response) ||
          startOffset + getResponseContentLength(response)
        return { response, offset: startOffset, total }
      }
      return {
        response,
        offset: 0,
        total:
          getResponseContentLength(response) ||
          parseContentRangeTotal(response)
      }
    } catch (error) {
      if (isAbortLikeError(error) || signal?.aborted) throw error
      lastError = error
    }
  }
  throw lastError || new Error('没有可用的下载地址')
}

export interface ResumableDownloadOptions {
  signal?: AbortSignal
  onProgress?: (info: DownloadProgressInfo) => void
  onRetry?: (info: { attempt: number; loaded: number; message: string }) => void
  maxRetries?: number
}

/**
 * 下载地址列表到用户选择的文件夹：
 * - 断线/网络抖动会保留已写入的部分文件，并通过 Range 从断点续传
 * - 持续失败才会清理残缺文件并报错
 */
export async function downloadUrlsToDirectoryFile(
  dirHandle: any,
  fileName: string,
  urls: string[],
  options?: ResumableDownloadOptions
): Promise<void> {
  const signal = options?.signal
  const maxRetries = Math.max(0, options?.maxRetries ?? 5)
  let lastError: unknown = null

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
    try {
      let existingSize = 0
      try {
        const fileHandle = await dirHandle.getFileHandle(fileName)
        const file = await fileHandle.getFile()
        existingSize = Math.max(0, Number(file?.size || 0))
      } catch {
        existingSize = 0
      }
      const { response, offset, total } = await fetchResumableResponse(
        urls,
        existingSize,
        signal
      )
      await writeResponseToDirectoryFile(dirHandle, fileName, response, {
        signal,
        onProgress: options?.onProgress,
        initialOffset: offset,
        totalSize: total,
        // 最后一次仍失败时才删除残缺文件，中间失败保留用于续传
        cleanupOnError: attempt >= maxRetries
      })
      return
    } catch (error) {
      if (isAbortLikeError(error) || signal?.aborted) throw error
      lastError = error
      if (attempt < maxRetries) {
        let loaded = 0
        try {
          const fileHandle = await dirHandle.getFileHandle(fileName)
          const file = await fileHandle.getFile()
          loaded = file?.size || 0
        } catch {
          loaded = 0
        }
        options?.onRetry?.({
          attempt: attempt + 1,
          loaded,
          message: '下载中断，正在从断点重新连接...'
        })
        await sleep(
          Math.min(1500 * (attempt + 1), 8000) + Math.random() * 800,
          signal
        )
      }
    }
  }

  try {
    await dirHandle.removeEntry(fileName)
  } catch {
    // ignore
  }
  throw lastError || new Error('下载失败')
}

/**
 * 下载地址列表为 Blob（用于浏览器默认下载目录）：
 * - 网络中断时保留已接收的分片，并向服务器请求 Range 续传
 * - 服务器不支持 Range 时自动从头重试
 */
export async function downloadUrlsToBlobWithResume(
  urls: string[],
  options?: ResumableDownloadOptions
): Promise<Blob> {
  const signal = options?.signal
  const maxRetries = Math.max(0, options?.maxRetries ?? 4)
  let lastError: unknown = null
  let chunks: BlobPart[] = []
  let received = 0
  let total = 0
  let contentType = 'application/octet-stream'

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
    try {
      const {
        response,
        offset,
        total: serverTotal
      } = await fetchResumableResponse(urls, received, signal)
      // 服务器不支持续传并返回完整响应时，丢弃旧分片从头接收
      if (offset === 0 && received > 0) {
        chunks = []
        received = 0
      }
      contentType =
        response.headers.get('content-type') ||
        contentType ||
        'application/octet-stream'
      if (serverTotal > 0) total = serverTotal
      options?.onProgress?.({ loaded: received, total })

      if (!response.body) {
        const blob = await response.blob()
        if (offset === 0) {
          received = blob.size
          chunks = [blob]
        } else {
          received += blob.size
          chunks.push(blob)
        }
        if (total > 0 && received < total) {
          throw new Error('下载不完整')
        }
        return new Blob(chunks, { type: contentType })
      }

      const reader = response.body.getReader()
      while (true) {
        if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
        const { done, value } = await reader.read()
        if (done) break
        if (value?.byteLength) {
          chunks.push(value)
          received += value.byteLength
          options?.onProgress?.({ loaded: received, total })
        }
      }
      if (total > 0 && received < total) {
        throw new Error('下载中断，正在续传')
      }
      return new Blob(chunks, { type: contentType })
    } catch (error) {
      if (isAbortLikeError(error) || signal?.aborted) throw error
      lastError = error
      if (attempt < maxRetries) {
        options?.onRetry?.({
          attempt: attempt + 1,
          loaded: received,
          message: '下载中断，正在重新连接...'
        })
        await sleep(
          Math.min(1500 * (attempt + 1), 8000) + Math.random() * 800,
          signal
        )
      }
    }
  }
  throw lastError || new Error('下载失败')
}

export async function fetchMediaBlob(
  urls: string[],
  signal?: AbortSignal
): Promise<Blob> {
  const response = await fetchFirstOkResponse(urls, signal)
  const blob = await response.blob()
  if (blob.size < 256) throw new Error('下载内容为空')
  return blob
}

export function saveBlobAsFile(blob: Blob, fileName: string) {
  const blobUrl = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = blobUrl
  link.download = fileName
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.setTimeout(() => window.URL.revokeObjectURL(blobUrl), 1000)
}

export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'))
      return
    }
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      window.clearTimeout(timer)
      reject(new DOMException('Aborted', 'AbortError'))
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}
