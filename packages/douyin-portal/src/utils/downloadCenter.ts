import { reactive } from 'vue'

export type DownloadTaskStatus = 'downloading' | 'done' | 'skipped' | 'error'
export type DownloadTaskMode = 'direct' | 'folder'

export interface DownloadTask {
  id: string
  name: string
  mode: DownloadTaskMode
  status: DownloadTaskStatus
  loaded: number
  total: number
  percent: number | null
  message: string
  createdAt: number
  // 批量/多文件任务进度（0 表示普通单文件任务）
  itemTotal: number
  itemDone: number
  currentName: string
  retrying: boolean
}

export const downloadTasks = reactive<DownloadTask[]>([])

let taskSeed = 0
const cleanupTimers = new Map<string, number>()

export function createDownloadTask(
  name: string,
  mode: DownloadTaskMode,
  message = '准备下载...'
): DownloadTask {
  const id = `download-${Date.now()}-${++taskSeed}`
  const task: DownloadTask = {
    id,
    name,
    mode,
    status: 'downloading',
    loaded: 0,
    total: 0,
    percent: null,
    message,
    createdAt: Date.now(),
    itemTotal: 0,
    itemDone: 0,
    currentName: '',
    retrying: false
  }
  // 最多保留最近 5 个任务，避免面板过长
  while (downloadTasks.length >= 5) {
    const removed = downloadTasks.shift()
    if (removed) clearAutoCleanup(removed.id)
  }
  downloadTasks.push(task)
  return task
}

export function updateDownloadTaskProgress(
  id: string,
  loaded: number,
  total: number
) {
  const task = downloadTasks.find((item) => item.id === id)
  if (!task) return
  task.loaded = Math.max(0, loaded)
  task.retrying = false
  if (task.itemTotal > 0) {
    task.total = total > 0 ? total : 0
    task.message = '正在下载'
    return
  }
  if (total > 0) {
    task.total = total
    task.percent = Math.min(100, Math.round((task.loaded / total) * 100))
  } else {
    task.total = 0
    task.percent = null
  }
  task.message = '正在下载'
}

export function updateDownloadTaskItems(
  id: string,
  info: {
    done: number
    total: number
    currentName?: string
    message?: string
  }
) {
  const task = downloadTasks.find((item) => item.id === id)
  if (!task) return
  task.itemTotal = Math.max(0, info.total)
  task.itemDone = Math.max(0, Math.min(info.total, info.done))
  if (info.currentName !== undefined) task.currentName = info.currentName
  if (info.message) task.message = info.message
  if (task.itemTotal > 0) {
    task.percent = Math.min(
      100,
      Math.round((task.itemDone / task.itemTotal) * 100)
    )
  }
  if (!task.message) task.message = '正在下载'
}

export function markDownloadTaskRetrying(
  id: string,
  message = '下载中断，正在从断点重新连接...'
) {
  const task = downloadTasks.find((item) => item.id === id)
  if (!task) return
  task.retrying = true
  task.message = message
}

export function finishDownloadTask(
  id: string,
  status: Exclude<DownloadTaskStatus, 'downloading'>,
  message: string
) {
  const task = downloadTasks.find((item) => item.id === id)
  if (!task) return
  task.status = status
  task.message = message
  if (status === 'done' || status === 'skipped') {
    task.percent = 100
    if (task.total > 0) task.loaded = task.total
  }
  const delay = status === 'error' ? 10000 : 5000
  clearAutoCleanup(id)
  const timer = window.setTimeout(() => {
    removeDownloadTask(id)
  }, delay)
  cleanupTimers.set(id, timer)
}

export function removeDownloadTask(id: string) {
  clearAutoCleanup(id)
  const index = downloadTasks.findIndex((item) => item.id === id)
  if (index >= 0) downloadTasks.splice(index, 1)
}

export function clearFinishedDownloadTasks() {
  for (let i = downloadTasks.length - 1; i >= 0; i--) {
    if (downloadTasks[i].status !== 'downloading') {
      removeDownloadTask(downloadTasks[i].id)
    }
  }
}

function clearAutoCleanup(id: string) {
  const timer = cleanupTimers.get(id)
  if (timer) {
    window.clearTimeout(timer)
    cleanupTimers.delete(id)
  }
}

export function formatDownloadBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
}
