import { reactive, ref } from 'vue'
import { Toast } from '@/components/ui/toast'
import { saveBlobAsFile, sanitizeFileName } from '@/utils/videoDownload'
import {
  createDownloadTask,
  finishDownloadTask,
  updateDownloadTaskProgress
} from '@/utils/downloadCenter'

export type RecordingResolution = 'source' | '1080p' | '720p' | '480p'

export const RECORDING_RESOLUTION_OPTIONS: {
  value: RecordingResolution
  label: string
  desc: string
}[] = [
  { value: 'source', label: '原画', desc: '跟随当前播放清晰度' },
  { value: '1080p', label: '1080P', desc: '最大高度 1080' },
  { value: '720p', label: '720P', desc: '最大高度 720' },
  { value: '480p', label: '480P', desc: '较小体积' }
]

export interface LiveRecordingRecord {
  id: string
  name: string
  mime: string
  size: number
  duration: number
  createdAt: number
  roomId: string
  roomTitle: string
  ownerName: string
  blob: Blob
  resolutionLabel?: string
  width?: number
  height?: number
}

export interface LiveRecordingMeta {
  roomId?: string
  roomTitle?: string
  ownerName?: string
}

export const liveRecordState = reactive({
  isRecording: false,
  isStarting: false,
  isPaused: false,
  elapsedMs: 0,
  videoEl: null as HTMLVideoElement | null,
  // 录制分辨率选择（仅影响录制输出，不切换播放器清晰度）
  resolution: 'source' as RecordingResolution,
  outputWidth: 0,
  outputHeight: 0
})

export const liveRecordContext = reactive<LiveRecordingMeta>({
  roomId: '',
  roomTitle: '',
  ownerName: ''
})

export const liveRecordings = ref<LiveRecordingRecord[]>([])

const DB_NAME = 'douyin-portal-live-recordings'
const DB_VERSION = 1
const STORE_NAME = 'recordings'

let dbPromise: Promise<IDBDatabase> | null = null
let recorder: MediaRecorder | null = null
let recordedChunks: Blob[] = []
let recordingStream: MediaStream | null = null
let sourceCaptureStream: MediaStream | null = null
let scaledCanvas: HTMLCanvasElement | null = null
let scaledCanvasCtx: CanvasRenderingContext2D | null = null
let canvasCaptureStream: MediaStream | null = null
let drawFrameRaf: number | null = null
let videoTrackEndedHandler: (() => void) | null = null
let elapsedTimer: number | null = null
let recordingStartedAt = 0
let pausedAt = 0
let currentMeta: LiveRecordingMeta = {}
let currentHasAudio = true
let currentMimeType = ''
let currentOutputWidth = 0
let currentOutputHeight = 0
let currentResolutionLabel = ''
let currentResolutionSuffix = ''

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('当前浏览器不支持本地录播存储'))
      return
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () =>
      reject(request.error || new Error('打开录播存储失败'))
  })
  return dbPromise
}

async function dbGetAll(): Promise<LiveRecordingRecord[]> {
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly')
    const request = tx.objectStore(STORE_NAME).getAll()
    request.onsuccess = () =>
      resolve((request.result || []) as LiveRecordingRecord[])
    request.onerror = () => reject(request.error)
  })
}

async function dbPut(record: LiveRecordingRecord): Promise<void> {
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).put(record)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

async function dbDelete(id: string): Promise<void> {
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export async function loadLiveRecordings() {
  try {
    const list = await dbGetAll()
    liveRecordings.value = list.sort((a, b) => b.createdAt - a.createdAt)
  } catch (error) {
    console.warn('[LiveRecord] 读取本地录播失败:', error)
  }
}

export function registerLiveVideoElement(el: HTMLVideoElement | null) {
  liveRecordState.videoEl = el
}

export function getRecordingResolutionLabel(
  value: RecordingResolution
): string {
  return (
    RECORDING_RESOLUTION_OPTIONS.find((item) => item.value === value)?.label ||
    '原画'
  )
}

export function formatRecordingDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const mm = String(minutes).padStart(2, '0')
  const ss = String(seconds).padStart(2, '0')
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`
}

export function formatRecordingSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`
}

function pickRecorderMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return ''
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4'
  ]
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || ''
}

function pickRecordingBitrate(
  resolution: RecordingResolution,
  width: number,
  height: number
): number {
  if (resolution === '1080p') return 8_000_000
  if (resolution === '720p') return 4_500_000
  if (resolution === '480p') return 2_500_000
  const pixels = width * height
  if (pixels >= 1920 * 1080) return 8_000_000
  if (pixels >= 1280 * 720) return 5_000_000
  return 3_000_000
}

function clearElapsedTimer() {
  if (elapsedTimer) {
    window.clearInterval(elapsedTimer)
    elapsedTimer = null
  }
}

function stopScaledDrawLoop() {
  if (drawFrameRaf !== null) {
    cancelAnimationFrame(drawFrameRaf)
    drawFrameRaf = null
  }
}

function startScaledDrawLoop() {
  if (drawFrameRaf !== null) return
  const canvas = scaledCanvas
  const ctx = scaledCanvasCtx
  const video = liveRecordState.videoEl
  if (!canvas || !ctx || !video) return
  const draw = () => {
    if (
      !liveRecordState.isRecording ||
      liveRecordState.isPaused ||
      !liveRecordState.videoEl
    ) {
      drawFrameRaf = null
      return
    }
    try {
      ctx.drawImage(
        liveRecordState.videoEl,
        0,
        0,
        canvas.width,
        canvas.height
      )
    } catch {
      // 视频帧尚未就绪时忽略
    }
    drawFrameRaf = requestAnimationFrame(draw)
  }
  drawFrameRaf = requestAnimationFrame(draw)
}

function buildRecordingFileName(
  meta: LiveRecordingMeta,
  extension: string,
  suffix = ''
): string {
  const owner = sanitizeFileName(meta.ownerName || '', '', 20)
  const title = sanitizeFileName(meta.roomTitle || '', '', 30)
  const date = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  const stamp = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  const base =
    [owner, title].filter(Boolean).join('_') ||
    `直播录播_${meta.roomId || 'room'}`
  const suffixPart = suffix ? `_${suffix}` : ''
  return `${base}${suffixPart}_${stamp}.${extension}`
}

function cleanupStream() {
  stopScaledDrawLoop()
  const tracks = new Set<MediaStreamTrack>()
  recordingStream?.getTracks().forEach((track) => tracks.add(track))
  sourceCaptureStream?.getTracks().forEach((track) => tracks.add(track))
  canvasCaptureStream?.getTracks().forEach((track) => tracks.add(track))
  tracks.forEach((track) => {
    if (videoTrackEndedHandler) {
      track.removeEventListener('ended', videoTrackEndedHandler)
    }
    try {
      track.stop()
    } catch {
      // ignore
    }
  })
  recordingStream = null
  sourceCaptureStream = null
  canvasCaptureStream = null
  scaledCanvas = null
  scaledCanvasCtx = null
  videoTrackEndedHandler = null
  liveRecordState.isPaused = false
  liveRecordState.outputWidth = 0
  liveRecordState.outputHeight = 0
  pausedAt = 0
}

function saveBlobWithProgress(blob: Blob, fileName: string) {
  const task = createDownloadTask(fileName, 'direct', '正在保存录播...')
  updateDownloadTaskProgress(task.id, blob.size, blob.size || 1)
  saveBlobAsFile(blob, fileName)
  finishDownloadTask(task.id, 'done', '已保存到默认下载文件夹')
}

export async function startLiveRecording(meta: LiveRecordingMeta = {}) {
  if (liveRecordState.isRecording || liveRecordState.isStarting) return
  if (recorder) {
    throw new Error('正在保存上一次录播，请稍候再试')
  }
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('当前浏览器不支持录制功能')
  }
  const video = liveRecordState.videoEl
  if (!video) {
    throw new Error('播放器尚未准备好，请稍后再试')
  }
  if (video.readyState < 2) {
    throw new Error('直播画面尚未加载完成，请稍后再试')
  }
  const captureStream =
    (video as any).captureStream || (video as any).mozCaptureStream
  if (typeof captureStream !== 'function') {
    throw new Error('当前浏览器不支持捕获直播画面')
  }

  liveRecordState.isStarting = true
  liveRecordState.isPaused = false
  let instance: MediaRecorder | null = null
  let createdSourceStream: MediaStream | null = null
  let createdCanvasStream: MediaStream | null = null
  try {
    const sourceStream = captureStream.call(video) as MediaStream
    createdSourceStream = sourceStream
    if (!sourceStream || !sourceStream.getVideoTracks().length) {
      sourceStream?.getTracks().forEach((track) => track.stop())
      throw new Error('未获取到直播视频画面，请刷新直播后重试')
    }
    const mimeType = pickRecorderMimeType()
    if (!mimeType) {
      sourceStream.getTracks().forEach((track) => track.stop())
      throw new Error('当前浏览器不支持录制编码')
    }

    const resolution = liveRecordState.resolution || 'source'
    const resolutionLabel = getRecordingResolutionLabel(resolution)
    const sourceWidth = Math.max(0, Number(video.videoWidth || 0))
    const sourceHeight = Math.max(0, Number(video.videoHeight || 0))
    let outputWidth = sourceWidth
    let outputHeight = sourceHeight
    let outputStream: MediaStream = sourceStream
    let resolutionSuffix = ''

    if (resolution !== 'source' && sourceWidth > 0 && sourceHeight > 0) {
      const targetHeight =
        resolution === '1080p' ? 1080 : resolution === '720p' ? 720 : 480
      if (sourceHeight > targetHeight) {
        const scale = targetHeight / sourceHeight
        outputWidth = Math.max(2, Math.round((sourceWidth * scale) / 2) * 2)
        outputHeight = Math.max(2, Math.round(targetHeight / 2) * 2)
        const canvas = document.createElement('canvas')
        canvas.width = outputWidth
        canvas.height = outputHeight
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('无法创建录制画布')
        // 画布只绘制视频画面，音频轨道从原直播流合并
        try {
          ctx.drawImage(video, 0, 0, outputWidth, outputHeight)
        } catch {
          // ignore
        }
        const captureCanvas =
          (canvas as any).captureStream || (canvas as any).mozCaptureStream
        if (typeof captureCanvas !== 'function') {
          throw new Error('当前浏览器不支持选择录制分辨率')
        }
        const scaledStream = captureCanvas.call(canvas, 30) as MediaStream
        if (!scaledStream?.getVideoTracks().length) {
          throw new Error('无法创建录制视频轨道')
        }
        createdCanvasStream = scaledStream
        scaledCanvas = canvas
        scaledCanvasCtx = ctx
        canvasCaptureStream = scaledStream
        outputStream = new MediaStream([
          ...scaledStream.getVideoTracks(),
          ...sourceStream.getAudioTracks()
        ])
        resolutionSuffix = resolution
        startScaledDrawLoop()
      }
    }

    const options: MediaRecorderOptions = {
      mimeType,
      videoBitsPerSecond: pickRecordingBitrate(
        resolution,
        outputWidth,
        outputHeight
      ),
      audioBitsPerSecond: 128_000
    }
    instance = new MediaRecorder(outputStream, options)
    recordedChunks = []
    currentMeta = { ...liveRecordContext, ...meta }
    currentHasAudio = sourceStream.getAudioTracks().length > 0
    currentMimeType = mimeType
    currentOutputWidth = outputWidth
    currentOutputHeight = outputHeight
    currentResolutionLabel = resolutionLabel
    currentResolutionSuffix = resolutionSuffix
    recordingStream = outputStream
    sourceCaptureStream = sourceStream
    liveRecordState.outputWidth = outputWidth
    liveRecordState.outputHeight = outputHeight

    instance.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) recordedChunks.push(event.data)
    }
    instance.onerror = (event: any) => {
      console.error('[LiveRecord] 录制出错:', event?.error || event)
      Toast.error('录播发生错误，已停止并尝试保存已录制内容')
      void stopLiveRecording()
    }
    instance.onstop = () => {
      void finalizeRecording()
    }
    videoTrackEndedHandler = () => {
      if (liveRecordState.isRecording) {
        Toast.info('直播流中断，录播已停止并保存')
        void stopLiveRecording()
      }
    }
    sourceStream
      .getVideoTracks()[0]
      ?.addEventListener('ended', videoTrackEndedHandler)
    recorder = instance
    recordingStartedAt = Date.now()
    pausedAt = 0
    liveRecordState.elapsedMs = 0
    instance.start(1000)
    liveRecordState.isRecording = true
    clearElapsedTimer()
    elapsedTimer = window.setInterval(() => {
      if (!liveRecordState.isRecording || liveRecordState.isPaused) return
      liveRecordState.elapsedMs = Date.now() - recordingStartedAt
    }, 500)
    const sizeText =
      outputWidth > 0 && outputHeight > 0
        ? `（${outputWidth}×${outputHeight}）`
        : ''
    Toast.success(`已开始录播：${resolutionLabel}${sizeText}`)
  } catch (error) {
    if (recorder === instance) recorder = null
    if (createdCanvasStream) {
      createdCanvasStream.getTracks().forEach((track) => {
        try {
          track.stop()
        } catch {
          // ignore
        }
      })
    }
    if (createdSourceStream) {
      createdSourceStream.getTracks().forEach((track) => {
        try {
          track.stop()
        } catch {
          // ignore
        }
      })
    }
    if (recordingStream && recordingStream !== createdSourceStream) {
      recordingStream.getTracks().forEach((track) => {
        try {
          track.stop()
        } catch {
          // ignore
        }
      })
    }
    recordedChunks = []
    recordingStream = null
    sourceCaptureStream = null
    canvasCaptureStream = null
    scaledCanvas = null
    scaledCanvasCtx = null
    stopScaledDrawLoop()
    clearElapsedTimer()
    liveRecordState.isRecording = false
    liveRecordState.isPaused = false
    liveRecordState.outputWidth = 0
    liveRecordState.outputHeight = 0
    liveRecordState.elapsedMs = 0
    pausedAt = 0
    throw error
  } finally {
    liveRecordState.isStarting = false
  }
}

export function pauseLiveRecording() {
  if (!recorder || recorder.state !== 'recording' || liveRecordState.isPaused) {
    return
  }
  try {
    recorder.pause()
    liveRecordState.isPaused = true
    pausedAt = Date.now()
    liveRecordState.elapsedMs = Math.max(0, pausedAt - recordingStartedAt)
    stopScaledDrawLoop()
    Toast.info('录播已暂停')
  } catch (error) {
    console.warn('[LiveRecord] 暂停录制失败:', error)
  }
}

export function resumeLiveRecording() {
  if (!recorder || recorder.state !== 'paused' || !liveRecordState.isPaused) {
    return
  }
  try {
    if (pausedAt > 0) {
      recordingStartedAt += Date.now() - pausedAt
      pausedAt = 0
    }
    recorder.resume()
    liveRecordState.isPaused = false
    if (scaledCanvas && scaledCanvasCtx) {
      startScaledDrawLoop()
    }
    Toast.success('已继续录播')
  } catch (error) {
    console.warn('[LiveRecord] 继续录制失败:', error)
  }
}

export async function stopLiveRecording() {
  if (!recorder) return
  if (recorder.state === 'inactive') {
    cleanupStream()
    clearElapsedTimer()
    liveRecordState.isRecording = false
    return
  }
  liveRecordState.isRecording = false
  const now = pausedAt || Date.now()
  liveRecordState.elapsedMs = Math.max(0, now - recordingStartedAt)
  liveRecordState.isPaused = false
  stopScaledDrawLoop()
  clearElapsedTimer()
  try {
    recorder.stop()
  } catch (error) {
    console.warn('[LiveRecord] 停止录制失败:', error)
    cleanupStream()
    recorder = null
  }
}

async function finalizeRecording() {
  const duration =
    liveRecordState.elapsedMs ||
    Math.max(0, (pausedAt || Date.now()) - recordingStartedAt)
  const mimeType = currentMimeType || 'video/webm'
  const blob = new Blob(recordedChunks, { type: mimeType })
  const extension = mimeType.includes('mp4') ? 'mp4' : 'webm'
  const width = currentOutputWidth
  const height = currentOutputHeight
  const resolutionLabel = currentResolutionLabel
  const name = buildRecordingFileName(
    currentMeta,
    extension,
    currentResolutionSuffix
  )
  recordedChunks = []
  recorder = null
  cleanupStream()
  clearElapsedTimer()
  liveRecordState.isRecording = false
  liveRecordState.isPaused = false

  if (blob.size < 256) {
    Toast.warning('录播内容为空，请重新录制')
    return
  }

  const record: LiveRecordingRecord = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    name,
    mime: mimeType,
    size: blob.size,
    duration,
    createdAt: Date.now(),
    roomId: String(currentMeta.roomId || ''),
    roomTitle: String(currentMeta.roomTitle || ''),
    ownerName: String(currentMeta.ownerName || ''),
    blob,
    resolutionLabel,
    width,
    height
  }

  try {
    const latest = await dbGetAll()
    liveRecordings.value = [record, ...latest].sort(
      (a, b) => b.createdAt - a.createdAt
    )
    await dbPut(record)
  } catch (error) {
    console.warn('[LiveRecord] 保存录播到本地失败:', error)
    liveRecordings.value = [record, ...liveRecordings.value]
  }

  // 录制结束后自动保存一份到系统下载目录，同时保留在录播列表中可回放/再次下载
  saveBlobWithProgress(blob, name)
  if (!currentHasAudio) {
    Toast.info('当前直播流未检测到音轨，已保存录制画面')
  } else {
    Toast.success('录播已保存，可在录播列表中回放')
  }
}

export async function deleteLiveRecording(id: string) {
  liveRecordings.value = liveRecordings.value.filter((item) => item.id !== id)
  try {
    await dbDelete(id)
  } catch (error) {
    console.warn('[LiveRecord] 删除本地录播失败:', error)
  }
}

export function downloadLiveRecording(record: LiveRecordingRecord) {
  saveBlobWithProgress(record.blob, record.name)
}
