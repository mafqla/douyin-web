/**
 * 抖音长视频 CENC（cenc-aes-ctr）加密流播放支持
 *
 * 部分电影/版权剧集的 dynamic_video_list 使用真实 CENC 加密（encv/tenc/senc），
 * 原生 <video src> 无法解密会直接报 MEDIA_ERR_DECODE（解码错误）。
 * 这里通过 ClearKey EME + MSE 逐段加载 fMP4 分段，实现前端解密播放，支持视频+音频双轨与拖动跳转。
 */

export interface ClearKeyDrmConfig {
  kidHex: string
  keyHex: string
  audioUrl?: string
  audioUrls?: string[]
  duration?: number
}

interface Mp4Box {
  type: string
  start: number
  size: number
}

interface SidxSegment {
  offset: number
  size: number
  startTime: number
}

type Bytes = Uint8Array<ArrayBuffer>

interface ParsedInit {
  init: Bytes
  segments: SidxSegment[]
  codec: string
  mime: string
  totalDuration: number
}

interface TrackState {
  kind: 'video' | 'audio'
  urls: string[]
  segments: SidxSegment[]
  sb: SourceBuffer
  nextIndex: number
  urlIndex: number
}

export interface ClearKeyMseOptions {
  mediaSource: MediaSource
  video: HTMLVideoElement
  videoUrls: string[]
  audioUrls?: string[]
  kidHex: string
  keyHex: string
  duration?: number
  onError?: (error: Error) => void
}

const INIT_FETCH_SIZE = 262144
const AHEAD_SECONDS = 25
const MAX_CONSECUTIVE_FAILURES = 6

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

const toHexBytes = (hex: string): Uint8Array => {
  const clean = String(hex || '').trim()
  const matched = clean.match(/../g) || []
  return Uint8Array.from(matched.map((item) => parseInt(item, 16)))
}

const hexToBase64Url = (hex: string): string => {
  const bytes = toHexBytes(hex)
  let binary = ''
  bytes.forEach((b) => {
    binary += String.fromCharCode(b)
  })
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

const readAscii = (bytes: Uint8Array, start: number, length: number) => {
  let text = ''
  for (let i = 0; i < length && start + i < bytes.length; i += 1) {
    text += String.fromCharCode(bytes[start + i])
  }
  return text
}

const findSequence = (bytes: Uint8Array, sequence: number[], from = 0): number => {
  const last = bytes.length - sequence.length
  for (let i = Math.max(0, from); i <= last; i += 1) {
    let matched = true
    for (let j = 0; j < sequence.length; j += 1) {
      if (bytes[i + j] !== sequence[j]) {
        matched = false
        break
      }
    }
    if (matched) return i
  }
  return -1
}

const parseBoxes = (bytes: Uint8Array): Mp4Box[] => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const boxes: Mp4Box[] = []
  let offset = 0
  while (offset + 8 <= bytes.length) {
    let size = view.getUint32(offset)
    const type = readAscii(bytes, offset + 4, 4)
    let header = 8
    if (size === 1) {
      if (offset + 16 > bytes.length) break
      size = Number(view.getBigUint64(offset + 8))
      header = 16
    } else if (size === 0) {
      size = bytes.length - offset
    }
    if (size < header || offset + size > bytes.length) break
    boxes.push({ type, start: offset, size })
    offset += size
  }
  return boxes
}

const parseSidx = (bytes: Uint8Array, box: Mp4Box): { segments: SidxSegment[]; duration: number } => {
  const view = new DataView(bytes.buffer, bytes.byteOffset + box.start, box.size)
  const version = view.getUint8(8)
  const timescale = view.getUint32(16) || 1
  let earliest = 0
  let firstOffset = 0
  let cursor = 0
  if (version === 0) {
    earliest = view.getUint32(20)
    firstOffset = view.getUint32(24)
    cursor = 30
  } else {
    earliest = Number(view.getBigUint64(20))
    firstOffset = Number(view.getBigUint64(28))
    cursor = 38
  }
  const count = view.getUint16(cursor)
  cursor += 2
  let byteOffset = box.start + box.size + firstOffset
  let currentTime = earliest / timescale
  const segments: SidxSegment[] = []
  for (let i = 0; i < count; i += 1) {
    if (cursor + 12 > box.size) break
    const reference = view.getUint32(cursor)
    const duration = view.getUint32(cursor + 4)
    cursor += 12
    const size = reference & 0x7fffffff
    if (!size) continue
    segments.push({ offset: byteOffset, size, startTime: currentTime })
    byteOffset += size
    currentTime += duration / timescale
  }
  return { segments, duration: currentTime }
}

const detectVideoCodec = (init: Uint8Array): string => {
  const pos = findSequence(init, [0x61, 0x76, 0x63, 0x43])
  if (pos > 0 && pos + 7 < init.length) {
    return `avc1.${[init[pos + 5], init[pos + 6], init[pos + 7]]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')}`
  }
  return 'avc1.64001f'
}

const detectAudioCodec = (_init: Uint8Array): string => 'mp4a.40.2'

/** 在 moov 头部插入 W3C Common PSSH box，触发浏览器 encrypted 事件 */
const injectClearKeyPssh = (moov: Uint8Array): Bytes => {
  const pssh = new Uint8Array(32)
  const pView = new DataView(pssh.buffer)
  pView.setUint32(0, 32)
  pssh.set([0x70, 0x73, 0x73, 0x68], 4)
  // 1077efec-c0b2-4d02-ace3-3c1e52e2fb4b (W3C Common PSSH)
  pssh.set(
    [0x10, 0x77, 0xef, 0xec, 0xc0, 0xb2, 0x4d, 0x02, 0xac, 0xe3, 0x3c, 0x1e, 0x52, 0xe2, 0xfb, 0x4b],
    12
  )
  pView.setUint32(28, 0)
  const result = new Uint8Array(moov.length + pssh.length)
  result.set(moov.slice(0, 8), 0)
  const resultView = new DataView(result.buffer)
  resultView.setUint32(0, result.length)
  result.set(pssh, 8)
  result.set(moov.slice(8), 8 + pssh.length)
  return result
}

const isTimeBuffered = (sb: SourceBuffer, time: number, tolerance = 0.2): boolean => {
  const ranges = sb.buffered
  for (let i = 0; i < ranges.length; i += 1) {
    if (time >= ranges.start(i) - tolerance && time <= ranges.end(i) + tolerance) return true
  }
  return false
}

const bufferedAhead = (sb: SourceBuffer, time: number): number => {
  const ranges = sb.buffered
  let best = 0
  for (let i = 0; i < ranges.length; i += 1) {
    const start = ranges.start(i)
    const end = ranges.end(i)
    if (time >= start - 0.3 && time <= end + 0.3) {
      best = Math.max(best, end - time)
    }
  }
  return Math.max(0, best)
}

const findSegmentIndex = (segments: SidxSegment[], time: number): number => {
  if (!segments.length) return 0
  if (time <= segments[0].startTime) return 0
  let low = 0
  let high = segments.length - 1
  let result = 0
  while (low <= high) {
    const mid = (low + high) >> 1
    if (segments[mid].startTime <= time) {
      result = mid
      low = mid + 1
    } else {
      high = mid - 1
    }
  }
  return result
}

/**
 * 解析 encrypt_info.spade_a，还原实际内容密钥（十六进制字符串）
 * 对应抖音 spade 密钥解混淆算法（flag=0）
 */
export const resolveSpadeKey = (spadeA: string): string => {
  try {
    const value = String(spadeA || '').trim()
    if (!value) return ''
    const binary = atob(value)
    const spade = Uint8Array.from(binary, (char) => char.charCodeAt(0))
    const length = spade.length
    if (length < 3) return ''
    const bVar5 = spade[0] ^ spade[1] ^ spade[2]
    const iVar9 = bVar5 - 0x30
    if (iVar9 < 1) return ''
    const uVar1 = length - bVar5 + 0x2f
    if (uVar1 < 1 || 1 + uVar1 > length) return ''
    const dest = spade.slice(1, 1 + uVar1)
    let b14 = 0x55
    let b16 = 0xfa
    for (let i = 0; i < uVar1; i += 1) {
      const b6 = dest[i]
      let bits = i >>> 0
      let pop = 0
      while (bits) {
        bits &= bits - 1
        pop += 1
      }
      let b3 = b6
      let b7 = b14
      if (i & 1) {
        b3 = b16
        b7 = b6
        b16 = b14
      }
      const cVar4 = (-0x15 - pop) & 0xff
      dest[i] = (cVar4 + (b16 ^ b6)) & 0xff
      b14 = b7
      b16 = b3
    }
    const b0 = dest[0]
    let u11 = -1
    if (b0 >= 0x30 && b0 <= 0x39) u11 = b0 - 0x30
    else if (b0 >= 0x61 && b0 <= 0x7a) u11 = b0 - 0x57
    if (u11 < 0) return ''
    const end = uVar1 - (u11 & 0xff)
    if (end < 2) return ''
    let key = ''
    for (let i = 1; i < end; i += 1) key += String.fromCharCode(dest[i])
    return key.replace(/\0/g, '').trim()
  } catch {
    return ''
  }
}

export class ClearKeyMseDriver {
  private mediaSource: MediaSource
  private video: HTMLVideoElement
  private videoUrls: string[]
  private audioUrls: string[]
  private kidHex: string
  private keyHex: string
  private onError?: (error: Error) => void
  private destroyed = false
  private started = false
  private videoTrack: TrackState | null = null
  private audioTrack: TrackState | null = null
  private appendChain: Promise<void> = Promise.resolve()
  private activeController: AbortController | null = null
  private initController: AbortController | null = null
  private mediaKeys: MediaKeys | null = null
  private keySession: MediaKeySession | null = null
  private seekTimer: number | null = null
  private seekVersion = 0
  private lastCleanupAt = 0

  constructor(options: ClearKeyMseOptions) {
    this.mediaSource = options.mediaSource
    this.video = options.video
    this.videoUrls = [...options.videoUrls].filter(Boolean)
    this.audioUrls = [...(options.audioUrls || [])].filter(Boolean)
    this.kidHex = options.kidHex
    this.keyHex = options.keyHex
    this.onError = options.onError
  }

  async start(): Promise<void> {
    if (this.started || this.destroyed) return
    this.started = true
    this.initController = new AbortController()
    try {
      if (!this.videoUrls.length) throw new Error('缺少加密视频地址')
      const videoInit = await this.loadInit(this.videoUrls, 'video', this.initController.signal)
      let audioInit: ParsedInit | null = null
      if (this.audioUrls.length) {
        try {
          audioInit = await this.loadInit(this.audioUrls, 'audio', this.initController.signal)
        } catch (error) {
          if (!this.destroyed) {
            console.warn('[ClearKeyMSE] 音频初始化失败，将仅播放视频轨', error)
          }
        }
      }
      if (this.destroyed) return
      await this.setupMediaKeys(videoInit.codec, audioInit?.codec)
      await this.waitSourceOpen()
      if (this.destroyed) return

      const videoSb = this.mediaSource.addSourceBuffer(videoInit.mime)
      this.videoTrack = {
        kind: 'video',
        urls: this.videoUrls,
        segments: videoInit.segments,
        sb: videoSb,
        nextIndex: 0,
        urlIndex: 0
      }
      if (audioInit) {
        try {
          const audioSb = this.mediaSource.addSourceBuffer(audioInit.mime)
          this.audioTrack = {
            kind: 'audio',
            urls: this.audioUrls,
            segments: audioInit.segments,
            sb: audioSb,
            nextIndex: 0,
            urlIndex: 0
          }
        } catch (error) {
          console.warn('[ClearKeyMSE] 音频 SourceBuffer 创建失败', error)
        }
      }

      await this.appendTo(videoSb, videoInit.init)
      if (this.audioTrack && audioInit) {
        await this.appendTo(this.audioTrack.sb, audioInit.init)
      }
      if (this.destroyed) return
      this.video.addEventListener('seeking', this.handleSeeking)
      void this.pumpLoop()
    } catch (error) {
      if (!this.destroyed) {
        this.onError?.(error instanceof Error ? error : new Error(String(error)))
      }
    }
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    if (this.seekTimer !== null) {
      window.clearTimeout(this.seekTimer)
      this.seekTimer = null
    }
    this.initController?.abort()
    this.activeController?.abort()
    this.video.removeEventListener('encrypted', this.handleEncrypted)
    this.video.removeEventListener('seeking', this.handleSeeking)
    if (this.keySession) {
      try {
        void this.keySession.close()
      } catch {
        // ignore
      }
      this.keySession = null
    }
  }

  private async loadInit(urls: string[], kind: 'video' | 'audio', signal?: AbortSignal): Promise<ParsedInit> {
    const { bytes, urlIndex } = await this.fetchRangeFromUrls(
      urls,
      0,
      INIT_FETCH_SIZE - 1,
      signal,
      0
    )
    const boxes = parseBoxes(bytes)
    const ftyp = boxes.find((box) => box.type === 'ftyp')
    const moov = boxes.find((box) => box.type === 'moov')
    const sidx = boxes.find((box) => box.type === 'sidx')
    if (!ftyp || !moov || !sidx) {
      throw new Error(`加密${kind === 'video' ? '视频' : '音频'}初始化段解析失败`)
    }
    let moovBytes = bytes.slice(moov.start, moov.start + moov.size)
    const codec = kind === 'video' ? detectVideoCodec(moovBytes) : detectAudioCodec(moovBytes)
    if (kind === 'video') {
      moovBytes = injectClearKeyPssh(moovBytes)
    }
    const init = new Uint8Array(ftyp.size + moovBytes.length)
    init.set(bytes.slice(ftyp.start, ftyp.start + ftyp.size), 0)
    init.set(moovBytes, ftyp.size)
    const parsedSidx = parseSidx(bytes, sidx)
    if (!parsedSidx.segments.length) {
      throw new Error('加密流分段索引为空')
    }
    // 尽量把 init 优先使用的线路放到第一位，后续分段请求沿用该线路
    if (urlIndex > 0) {
      const [selected] = urls.splice(urlIndex, 1)
      urls.unshift(selected)
    }
    return {
      init,
      segments: parsedSidx.segments,
      totalDuration: parsedSidx.duration,
      codec,
      mime: `${kind === 'video' ? 'video' : 'audio'}/mp4; codecs="${codec}"`
    }
  }

  private async setupMediaKeys(videoCodec: string, audioCodec?: string): Promise<void> {
    if (!navigator.requestMediaKeySystemAccess) {
      throw new Error('当前浏览器不支持加密视频播放（EME）')
    }
    const config: MediaKeySystemConfiguration = {
      initDataTypes: ['cenc'],
      videoCapabilities: [{ contentType: `video/mp4; codecs="${videoCodec}"` }]
    }
    if (audioCodec) {
      config.audioCapabilities = [{ contentType: `audio/mp4; codecs="${audioCodec}"` }]
    }
    let access: MediaKeySystemAccess
    try {
      access = await navigator.requestMediaKeySystemAccess('org.w3.clearkey', [config])
    } catch (error) {
      if (!audioCodec) throw error
      access = await navigator.requestMediaKeySystemAccess('org.w3.clearkey', [
        {
          initDataTypes: ['cenc'],
          videoCapabilities: config.videoCapabilities
        }
      ])
    }
    const mediaKeys = await access.createMediaKeys()
    await this.video.setMediaKeys(mediaKeys)
    this.mediaKeys = mediaKeys
    this.video.addEventListener('encrypted', this.handleEncrypted)
  }

  private waitSourceOpen(): Promise<void> {
    if (this.mediaSource.readyState === 'open') return Promise.resolve()
    return new Promise<void>((resolve) => {
      const onOpen = () => {
        this.mediaSource.removeEventListener('sourceopen', onOpen)
        resolve()
      }
      this.mediaSource.addEventListener('sourceopen', onOpen)
    })
  }

  private handleEncrypted = (): void => {
    if (this.destroyed || this.keySession || !this.mediaKeys) return
    try {
      const session = this.mediaKeys.createSession()
      this.keySession = session
      session.addEventListener('message', (event: Event) => {
        const messageEvent = event as MediaKeyMessageEvent
        void (async () => {
          try {
            const license = new TextEncoder().encode(
              JSON.stringify({
                keys: [
                  {
                    kty: 'oct',
                    k: hexToBase64Url(this.keyHex),
                    kid: hexToBase64Url(this.kidHex)
                  }
                ],
                type: 'temporary'
              })
            )
            await session.update(license)
          } catch (error) {
            console.warn('[ClearKeyMSE] license update 失败', error, messageEvent)
          }
        })()
      })
      session
        .generateRequest(
          'keyids',
          new TextEncoder().encode(JSON.stringify({ kids: [hexToBase64Url(this.kidHex)] }))
        )
        .catch((error) => {
          console.warn('[ClearKeyMSE] generateRequest 失败', error)
        })
    } catch (error) {
      console.warn('[ClearKeyMSE] 初始化 key session 失败', error)
    }
  }

  private handleSeeking = (): void => {
    if (this.destroyed) return
    if (this.seekTimer !== null) window.clearTimeout(this.seekTimer)
    this.seekTimer = window.setTimeout(() => {
      this.seekTimer = null
      if (this.destroyed) return
      const time = this.video.currentTime
      if (!Number.isFinite(time)) return
      const tracks = [this.videoTrack, this.audioTrack].filter(Boolean) as TrackState[]
      let changed = false
      for (const track of tracks) {
        if (!isTimeBuffered(track.sb, time, 0.2)) {
          const index = findSegmentIndex(track.segments, time)
          if (track.nextIndex !== index) {
            track.nextIndex = index
            changed = true
          }
        }
      }
      if (changed) {
        this.seekVersion += 1
        this.activeController?.abort()
      }
    }, 60)
  }

  private async pumpLoop(): Promise<void> {
    let consecutiveFailures = 0
    while (!this.destroyed) {
      const tracks = [this.videoTrack, this.audioTrack].filter(Boolean) as TrackState[]
      if (!tracks.length) return
      const currentTime = Number.isFinite(this.video.currentTime) ? this.video.currentTime : 0
      const jobs: Array<{ track: TrackState; index: number }> = []
      for (const track of tracks) {
        const hasData = isTimeBuffered(track.sb, currentTime, 0.2)
        if (!hasData && track.segments.length) {
          const index = findSegmentIndex(track.segments, currentTime)
          if (track.nextIndex !== index) track.nextIndex = index
        }
        const ahead = bufferedAhead(track.sb, currentTime)
        if (track.nextIndex < track.segments.length && (!hasData || ahead < AHEAD_SECONDS)) {
          jobs.push({ track, index: track.nextIndex })
        }
      }

      if (!jobs.length) {
        await this.maybeCleanup(currentTime)
        await sleep(120)
        continue
      }

      const controller = new AbortController()
      this.activeController = controller
      const token = this.seekVersion
      const results = await Promise.all(
        jobs.map(async (job) => {
          try {
            const bytes = await this.fetchSegment(job.track, job.index, controller.signal)
            return { job, bytes, error: null as unknown }
          } catch (error) {
            return { job, bytes: null as Bytes | null, error }
          }
        })
      )
      if (this.activeController === controller) this.activeController = null
      if (this.destroyed) return
      const aborted = controller.signal.aborted || token !== this.seekVersion
      let hadError = false
      for (const result of results) {
        if (!result.bytes || aborted) {
          if (!aborted) hadError = true
          continue
        }
        try {
          if (token !== this.seekVersion) break
          await this.appendTo(result.job.track.sb, result.bytes)
          if (token === this.seekVersion) {
            result.job.track.nextIndex = Math.max(
              result.job.track.nextIndex,
              result.job.index + 1
            )
          }
          consecutiveFailures = 0
        } catch (error) {
          hadError = true
          console.warn('[ClearKeyMSE] 追加分段失败', error)
        }
      }
      if (aborted) {
        await sleep(20)
        continue
      }
      if (hadError) {
        consecutiveFailures += 1
        if (consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
          this.onError?.(new Error('加密视频分段加载失败'))
          return
        }
        await sleep(350 * consecutiveFailures)
      } else {
        await this.maybeCleanup(currentTime)
      }
    }
  }

  private fetchRangeFromUrls = async (
    urls: string[],
    start: number,
    end: number,
    signal?: AbortSignal,
    preferredIndex = 0
  ): Promise<{ bytes: Bytes; urlIndex: number }> => {
    if (!urls.length) throw new Error('缺少视频地址')
    let lastError: unknown = null
    for (let attempt = 0; attempt < urls.length; attempt += 1) {
      const urlIndex = (preferredIndex + attempt) % urls.length
      const url = urls[urlIndex]
      try {
        const response = await fetch(url, {
          headers: { Range: `bytes=${start}-${end}` },
          signal
        })
        if (!response.ok && response.status !== 206) {
          throw new Error(`HTTP ${response.status}`)
        }
        const raw = new Uint8Array(await response.arrayBuffer())
        if (!raw.length) throw new Error('empty response')
        const expected = end - start + 1
        const bytes = raw.length > expected ? raw.slice(0, expected) : raw
        return { bytes, urlIndex }
      } catch (error) {
        if (signal?.aborted) throw error
        lastError = error
      }
    }
    throw lastError instanceof Error ? lastError : new Error('fetch failed')
  }

  private async fetchSegment(
    track: TrackState,
    index: number,
    signal?: AbortSignal
  ): Promise<Bytes> {
    const segment = track.segments[index]
    if (!segment) throw new Error('分段不存在')
    const { bytes, urlIndex } = await this.fetchRangeFromUrls(
      track.urls,
      segment.offset,
      segment.offset + segment.size - 1,
      signal,
      track.urlIndex
    )
    track.urlIndex = urlIndex
    if (bytes.length < segment.size) throw new Error('分段数据不完整')
    return bytes.length === segment.size ? bytes : bytes.slice(0, segment.size)
  }

  private runBufferTask(task: () => Promise<void>): Promise<void> {
    const run = this.appendChain.then(task)
    this.appendChain = run.catch(() => {})
    return run
  }

  private appendTo(sb: SourceBuffer, data: Bytes): Promise<void> {
    return this.runBufferTask(
      () =>
        new Promise<void>((resolve, reject) => {
          if (this.destroyed) {
            resolve()
            return
          }
          const onEnd = () => {
            cleanup()
            resolve()
          }
          const onError = () => {
            cleanup()
            reject(new Error('appendBuffer error'))
          }
          const cleanup = () => {
            sb.removeEventListener('updateend', onEnd)
            sb.removeEventListener('error', onError)
          }
          sb.addEventListener('updateend', onEnd)
          sb.addEventListener('error', onError)
          try {
            sb.appendBuffer(data)
          } catch (error) {
            cleanup()
            reject(error)
          }
        })
    )
  }

  private async maybeCleanup(currentTime: number): Promise<void> {
    const now = Date.now()
    if (now - this.lastCleanupAt < 5000) return
    this.lastCleanupAt = now
    if (!Number.isFinite(currentTime) || currentTime < 90) return
    const removeEnd = currentTime - 30
    if (removeEnd <= 0) return
    const tracks = [this.videoTrack, this.audioTrack].filter(Boolean) as TrackState[]
    for (const track of tracks) {
      if (track.sb.updating) continue
      const ranges = track.sb.buffered
      if (!ranges.length) continue
      if (ranges.start(0) >= removeEnd - 15) continue
      await this.runBufferTask(
        () =>
          new Promise<void>((resolve) => {
            if (this.destroyed || track.sb.updating) {
              resolve()
              return
            }
            const onEnd = () => {
              track.sb.removeEventListener('updateend', onEnd)
              resolve()
            }
            track.sb.addEventListener('updateend', onEnd)
            try {
              track.sb.remove(0, removeEnd)
            } catch {
              track.sb.removeEventListener('updateend', onEnd)
              resolve()
            }
          })
      ).catch(() => {})
    }
  }
}
