<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { Toast } from '@/components/ui/toast'
import type { IAwemeInfo } from '@/api/types/common/aweme'
import {
  directoryFileExists,
  downloadUrlsToBlobWithResume,
  downloadUrlsToDirectoryFile,
  getAwemeDownloadBaseName,
  getGalleryImageCandidates,
  getImageFileExtension,
  getVideoQualityOptions,
  isImageGalleryAweme,
  sanitizeFileName,
  saveBlobAsFile,
  selectQualityOption,
  sleep,
  type DownloadProgressInfo
} from '@/utils/videoDownload'
import {
  createDownloadTask,
  finishDownloadTask,
  markDownloadTaskRetrying,
  updateDownloadTaskItems,
  updateDownloadTaskProgress
} from '@/utils/downloadCenter'

interface Props {
  modelValue: boolean
  items: IAwemeInfo[]
  selectedIds?: string[]
  hasMore?: boolean
  loadAll?: (signal: AbortSignal) => Promise<IAwemeInfo[]>
}

const props = withDefaults(defineProps<Props>(), {
  selectedIds: () => [],
  hasMore: false,
  loadAll: undefined
})

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
}>()

type DownloadScope = 'selected' | 'all'
type QualityPreference = 'best' | '1080p' | '720p' | '540p'
type DownloadStage = 'config' | 'loading' | 'downloading' | 'done'
type DownloadItemResult = 'downloaded' | 'skipped'

const scope = ref<DownloadScope>('selected')
const quality = ref<QualityPreference>('best')
const stage = ref<DownloadStage>('config')
const isPickingFolder = ref(false)
const isCancelling = ref(false)
const isLoadingAll = ref(false)
const loadAllError = ref('')
const loadedAllItems = ref<IAwemeInfo[] | null>(null)
const hasLoadedAll = ref(false)

const progress = reactive({
  total: 0,
  currentIndex: 0,
  success: 0,
  skipped: 0,
  failed: 0,
  galleryCount: 0,
  currentName: '',
  cancelled: false,
  failedNames: [] as string[]
})

let abortController: AbortController | null = null
let loadAbortController: AbortController | null = null

const selectedSet = computed(() => new Set(props.selectedIds || []))
const allItems = computed<IAwemeInfo[]>(() => {
  const source = loadedAllItems.value ?? props.items
  const seen = new Set<string>()
  const result: IAwemeInfo[] = []
  for (const item of source) {
    if (!item?.aweme_id || seen.has(item.aweme_id)) continue
    seen.add(item.aweme_id)
    result.push(item)
  }
  return result
})
const selectedCount = computed(() =>
  allItems.value.filter((item) => selectedSet.value.has(item.aweme_id)).length
)
const allCount = computed(() => allItems.value.length)
const allLoaded = computed(() => !props.hasMore || hasLoadedAll.value)
const canLoadAll = computed(() => !!props.loadAll && props.hasMore)
const canPickFolder = computed(
  () =>
    typeof window !== 'undefined' &&
    typeof (window as any).showDirectoryPicker === 'function'
)

const folderUnavailableReason = computed(() => {
  if (typeof window === 'undefined') return ''
  if (canPickFolder.value) return ''
  if (!window.isSecureContext) {
    return '当前页面不是 HTTPS 或 localhost，浏览器已禁用文件夹选择；请改用 http://localhost 或 HTTPS 访问。'
  }
  return '当前浏览器不支持选择文件夹，请使用最新版 Edge 或 Chrome 打开。'
})

const localhostUrl = computed(() => {
  if (typeof window === 'undefined') return ''
  if (canPickFolder.value || window.isSecureContext) return ''
  const { protocol, hostname, port, pathname, search, hash } = window.location
  if (
    protocol !== 'http:' ||
    !hostname ||
    ['localhost', '127.0.0.1', '[::1]', '::1'].includes(hostname)
  ) {
    return ''
  }
  return `http://localhost${port ? `:${port}` : ''}${pathname}${search}${hash}`
})

const targetItems = computed<IAwemeInfo[]>(() => {
  if (scope.value === 'all') return allItems.value
  return allItems.value.filter((item) => selectedSet.value.has(item.aweme_id))
})

const progressPercent = computed(() => {
  if (!progress.total) return 0
  return Math.min(
    100,
    Math.round((progress.currentIndex / progress.total) * 100)
  )
})

const qualityOptions: { value: QualityPreference; label: string; desc: string }[] = [
  { value: 'best', label: '最高可用', desc: '优先最高清晰度' },
  { value: '1080p', label: '高清 1080P', desc: '缺失时选最接近' },
  { value: '720p', label: '高清 720P', desc: '省流量' },
  { value: '540p', label: '标清 540P', desc: '更小体积' }
]

const resetState = () => {
  if (abortController) {
    abortController.abort()
    abortController = null
  }
  if (loadAbortController) {
    loadAbortController.abort()
    loadAbortController = null
  }
  isPickingFolder.value = false
  isCancelling.value = false
  isLoadingAll.value = false
  loadAllError.value = ''
  loadedAllItems.value = null
  hasLoadedAll.value = false
  stage.value = 'config'
  quality.value = 'best'
  scope.value = selectedCount.value > 0 ? 'selected' : 'all'
  progress.total = 0
  progress.currentIndex = 0
  progress.success = 0
  progress.skipped = 0
  progress.failed = 0
  progress.galleryCount = 0
  progress.currentName = ''
  progress.cancelled = false
  progress.failedNames = []
}

const startLoadAll = async () => {
  if (isLoadingAll.value || !props.loadAll || stage.value === 'downloading') return
  scope.value = 'all'
  loadAllError.value = ''
  loadedAllItems.value = null
  hasLoadedAll.value = false
  stage.value = 'loading'
  isLoadingAll.value = true
  loadAbortController = new AbortController()
  const signal = loadAbortController.signal
  try {
    const result = await props.loadAll(signal)
    loadedAllItems.value = Array.isArray(result)
      ? result
      : [...props.items]
    hasLoadedAll.value = true
    stage.value = 'config'
  } catch (error) {
    loadedAllItems.value = null
    if (isAbortError(error) || signal.aborted) {
      loadAllError.value = '已停止加载，仅可下载当前已加载的作品'
      stage.value = 'config'
    } else {
      console.warn('[BatchDownload] 加载全部作品失败:', error)
      loadAllError.value = '加载全部作品失败，仅可下载当前已加载的作品'
      stage.value = 'config'
      Toast.warning('加载全部作品失败，将仅下载已加载的作品')
    }
  } finally {
    isLoadingAll.value = false
    loadAbortController = null
  }
}

watch(
  () => props.modelValue,
  (visible) => {
    if (!visible) return
    resetState()
    // 默认进入“全部下载”且列表未加载完时，自动按顺序加载全部作品
    if (scope.value === 'all' && canLoadAll.value) {
      startLoadAll()
    }
  },
  { immediate: true }
)

const requestClose = () => {
  if (stage.value === 'downloading') return
  if (stage.value === 'loading') {
    loadAbortController?.abort()
    isLoadingAll.value = false
    stage.value = 'config'
  }
  emit('update:modelValue', false)
}

const isAbortError = (error: unknown) =>
  (error as any)?.name === 'AbortError' ||
  /aborted?/i.test(String((error as any)?.message || ''))

const handleSelectScope = (nextScope: DownloadScope) => {
  if (isLoadingAll.value || isPickingFolder.value) return
  if (nextScope === 'selected' && selectedCount.value === 0) return
  scope.value = nextScope
  if (
    nextScope === 'all' &&
    !allLoaded.value &&
    canLoadAll.value &&
    !isLoadingAll.value
  ) {
    startLoadAll()
  }
}

const getVideoUrls = (item: IAwemeInfo) => {
  const video = (item as any)?.video || {}
  const options = getVideoQualityOptions(video.bit_rate)
  const option = selectQualityOption(options, quality.value)
  const urls = option?.urls?.length
    ? option.urls
    : [
        ...(video?.play_addr_h264?.url_list || []),
        ...(video?.play_addr?.url_list || [])
      ].filter(Boolean)
  return { option, urls }
}

type DownloadItemCallbacks = {
  onProgress?: (info: DownloadProgressInfo) => void
  onRetry?: (message: string) => void
}

const downloadAwemeToDirectory = async (
  item: IAwemeInfo,
  dirHandle: any,
  signal: AbortSignal,
  callbacks?: DownloadItemCallbacks
): Promise<DownloadItemResult> => {
  const baseName = getAwemeDownloadBaseName(item)
  const onRetry = (info: { message: string }) =>
    callbacks?.onRetry?.(info.message)
  if (isImageGalleryAweme(item)) {
    const imageGroups = getGalleryImageCandidates(item)
    if (!imageGroups.length) throw new Error('图文作品没有可用图片')
    const folderName = sanitizeFileName(baseName, item.aweme_id, 60)
    let subDir: any = null
    try {
      subDir = await dirHandle.getDirectoryHandle(folderName)
    } catch {
      subDir = await dirHandle.getDirectoryHandle(folderName, { create: true })
    }
    let downloadedImages = 0
    for (let i = 0; i < imageGroups.length; i++) {
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError')
      // 先按 URL 后缀推断扩展名，下载前即可判断文件是否已存在
      const ext = getImageFileExtension(imageGroups[i][0] || '')
      const fileName = `${String(i + 1).padStart(2, '0')}.${ext}`
      if (await directoryFileExists(subDir, fileName)) continue
      await downloadUrlsToDirectoryFile(
        subDir,
        fileName,
        imageGroups[i],
        {
          signal,
          onProgress: callbacks?.onProgress,
          onRetry,
          maxRetries: 4
        }
      )
      downloadedImages++
      // 同一作品内图片也稍微错开，避免瞬时并发请求
      if (i < imageGroups.length - 1 && !signal.aborted) {
        await sleep(180 + Math.random() * 220, signal)
      }
    }
    if (downloadedImages > 0) {
      progress.galleryCount++
      return 'downloaded'
    }
    return 'skipped'
  }

  const { option, urls } = getVideoUrls(item)
  if (!urls.length) throw new Error('视频没有可用的下载地址')
  const fileName = `${baseName}${option?.definition ? `_${option.definition}` : ''}.mp4`
  if (await directoryFileExists(dirHandle, fileName)) return 'skipped'

  await downloadUrlsToDirectoryFile(dirHandle, fileName, urls, {
    signal,
    onProgress: callbacks?.onProgress,
    onRetry,
    maxRetries: 5
  })
  return 'downloaded'
}

const downloadAwemeDirect = async (
  item: IAwemeInfo,
  signal: AbortSignal,
  callbacks?: DownloadItemCallbacks
) => {
  const baseName = getAwemeDownloadBaseName(item)
  const onRetry = (info: { message: string }) =>
    callbacks?.onRetry?.(info.message)
  if (isImageGalleryAweme(item)) {
    const imageGroups = getGalleryImageCandidates(item)
    if (!imageGroups.length) throw new Error('图文作品没有可用图片')
    for (let i = 0; i < imageGroups.length; i++) {
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError')
      const ext = getImageFileExtension(imageGroups[i][0] || '')
      const fileName = `${baseName}_${String(i + 1).padStart(2, '0')}.${ext}`
      const blob = await downloadUrlsToBlobWithResume(imageGroups[i], {
        signal,
        onProgress: callbacks?.onProgress,
        onRetry,
        maxRetries: 4
      })
      if (blob.size < 64) throw new Error('图片下载内容为空')
      saveBlobAsFile(blob, fileName)
      if (i < imageGroups.length - 1 && !signal.aborted) {
        await sleep(180 + Math.random() * 220, signal)
      }
    }
    progress.galleryCount++
    return
  }

  const { option, urls } = getVideoUrls(item)
  if (!urls.length) throw new Error('视频没有可用的下载地址')
  const fileName = `${baseName}${option?.definition ? `_${option.definition}` : ''}.mp4`
  const blob = await downloadUrlsToBlobWithResume(urls, {
    signal,
    onProgress: callbacks?.onProgress,
    onRetry,
    maxRetries: 5
  })
  if (blob.size < 256) throw new Error('视频下载内容为空')
  saveBlobAsFile(blob, fileName)
}

const runItemWithRetry = async (
  item: IAwemeInfo,
  dirHandle: any,
  signal: AbortSignal,
  callbacks?: DownloadItemCallbacks
): Promise<DownloadItemResult> => {
  let lastError: unknown = null
  for (let attempt = 0; attempt < 3; attempt++) {
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError')
    try {
      return await downloadAwemeToDirectory(
        item,
        dirHandle,
        signal,
        callbacks
      )
    } catch (error) {
      if (isAbortError(error) || signal.aborted) throw error
      lastError = error
      if (attempt < 2) {
        const backoff = 1800 * (attempt + 1) + Math.random() * 800
        await sleep(backoff, signal)
      }
    }
  }
  throw lastError || new Error('下载失败')
}

const runDirectItemWithRetry = async (
  item: IAwemeInfo,
  signal: AbortSignal,
  callbacks?: DownloadItemCallbacks
) => {
  let lastError: unknown = null
  for (let attempt = 0; attempt < 3; attempt++) {
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError')
    try {
      await downloadAwemeDirect(item, signal, callbacks)
      return
    } catch (error) {
      if (isAbortError(error) || signal.aborted) throw error
      lastError = error
      if (attempt < 2) {
        const backoff = 1800 * (attempt + 1) + Math.random() * 800
        await sleep(backoff, signal)
      }
    }
  }
  throw lastError || new Error('下载失败')
}

const getResultSummary = () => {
  const parts: string[] = []
  if (progress.success > 0 || progress.failed === 0) {
    parts.push(`成功 ${progress.success} 个`)
  }
  if (progress.skipped > 0) parts.push(`跳过已存在 ${progress.skipped} 个`)
  if (progress.failed > 0) parts.push(`失败 ${progress.failed} 个`)
  return parts.join('，')
}

const runDownload = async (dirHandle: any | null) => {
  const targets = targetItems.value
  if (!targets.length) {
    Toast.warning('没有可下载的作品')
    return
  }
  stage.value = 'downloading'
  progress.total = targets.length
  progress.currentIndex = 0
  progress.success = 0
  progress.skipped = 0
  progress.failed = 0
  progress.galleryCount = 0
  progress.cancelled = false
  progress.failedNames = []
  abortController = new AbortController()
  const signal = abortController.signal
  const task = createDownloadTask(
    `批量下载（${targets.length} 个作品）`,
    dirHandle ? 'folder' : 'direct',
    '准备下载...'
  )
  const callbacks: DownloadItemCallbacks = {
    onProgress: ({ loaded, total }) =>
      updateDownloadTaskProgress(task.id, loaded, total),
    onRetry: (message) => markDownloadTaskRetrying(task.id, message)
  }

  for (let i = 0; i < targets.length; i++) {
    if (signal.aborted) break
    const item = targets[i]
    progress.currentIndex = i + 1
    progress.currentName =
      item.desc?.trim() || `作品 ${item.aweme_id}`
    updateDownloadTaskItems(task.id, {
      done: i,
      total: targets.length,
      currentName: progress.currentName,
      message: '正在下载'
    })
    let failedThisItem = false
    try {
      if (dirHandle) {
        const result = await runItemWithRetry(item, dirHandle, signal, callbacks)
        if (result === 'skipped') {
          progress.skipped++
        } else {
          progress.success++
        }
      } else {
        await runDirectItemWithRetry(item, signal, callbacks)
        progress.success++
      }
    } catch (error) {
      if (isAbortError(error) || signal.aborted) {
        progress.cancelled = true
        break
      }
      failedThisItem = true
      progress.failed++
      progress.failedNames.push(progress.currentName)
      console.warn('[BatchDownload] 下载失败:', item.aweme_id, error)
    }
    updateDownloadTaskItems(task.id, {
      done: i + 1,
      total: targets.length,
      currentName: failedThisItem ? `${progress.currentName}（失败）` : progress.currentName,
      message: '正在下载'
    })
    if (i < targets.length - 1 && !signal.aborted) {
      // 顺序下载 + 随机间隔，避免短时间批量请求触发风控
      await sleep(1200 + Math.random() * 1400, signal).catch(() => {
        progress.cancelled = true
      })
      if (signal.aborted) break
    }
  }

  stage.value = 'done'
  isCancelling.value = false
  const summary = getResultSummary()
  const finalMessage = progress.cancelled
    ? `已取消下载：${summary}`
    : progress.failed > 0
      ? `下载完成（部分失败）：${summary}`
      : progress.skipped > 0 && progress.success === 0 && progress.galleryCount === 0
        ? `所选作品均已存在：${summary}`
        : `下载完成：${summary}`
  const finalStatus = progress.cancelled
    ? 'skipped'
    : progress.failed > 0
      ? 'error'
      : progress.success === 0 && progress.skipped > 0 && progress.galleryCount === 0
        ? 'skipped'
        : 'done'
  finishDownloadTask(task.id, finalStatus, finalMessage)
  if (progress.cancelled) {
    Toast.info(`已取消下载，${summary}`)
  } else if (progress.failed > 0) {
    Toast.warning(`下载完成：${summary}`)
  } else if (
    progress.skipped > 0 &&
    progress.success === 0 &&
    progress.galleryCount === 0
  ) {
    Toast.info(`所选作品均已存在，已跳过 ${progress.skipped} 个`)
  } else {
    Toast.success(`下载完成：${summary}`)
  }
}

const handlePickFolderAndStart = async () => {
  if (isPickingFolder.value || stage.value !== 'config') return
  if (!targetItems.value.length) {
    Toast.warning('没有可下载的作品')
    return
  }
  if (!canPickFolder.value) {
    Toast.error(folderUnavailableReason.value || '当前浏览器不支持选择文件夹')
    return
  }
  let dirHandle: any = null
  isPickingFolder.value = true
  try {
    // 必须在用户点击手势内直接调用，先让用户选择保存位置
    dirHandle = await (window as any).showDirectoryPicker({
      mode: 'readwrite'
    })
  } catch (error) {
    if (!isAbortError(error)) {
      console.warn('[BatchDownload] 选择文件夹失败:', error)
      Toast.error('无法打开保存文件夹，请重试')
    }
    return
  } finally {
    isPickingFolder.value = false
  }
  if (!dirHandle) return
  await runDownload(dirHandle)
}

// 无法选择文件夹时降级：逐个保存到浏览器默认下载目录
const handleDirectDownload = async () => {
  if (stage.value !== 'config') return
  if (!targetItems.value.length) {
    Toast.warning('没有可下载的作品')
    return
  }
  Toast.info('开始下载全部作品到默认下载文件夹')
  await runDownload(null)
}

const handleCancelDownload = () => {
  if (stage.value !== 'downloading' || isCancelling.value) return
  isCancelling.value = true
  abortController?.abort()
}

const retryFromDone = () => {
  resetState()
}

onBeforeUnmount(() => {
  abortController?.abort()
  loadAbortController?.abort()
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="modelValue"
      class="batch-download-overlay"
      @click.self="requestClose"
    >
      <div class="batch-download-dialog" role="dialog" aria-label="下载作品">
        <header class="dialog-header">
          <div class="dialog-title">下载作品</div>
          <button
            v-if="stage !== 'downloading'"
            type="button"
            class="dialog-close"
            aria-label="关闭"
            @click="requestClose"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
            </svg>
          </button>
        </header>

        <template v-if="stage === 'loading'">
          <div class="dialog-body">
            <div class="progress-header">
              <span class="progress-title">正在加载全部作品...</span>
              <span class="progress-counts">已加载 {{ allCount }} 个</span>
            </div>
            <div class="progress-bar">
              <div class="progress-fill indeterminate"></div>
            </div>
            <div class="current-item">
              正在按顺序分页拉取全部作品，每页间隔约 1–2 秒，避免触发风控。
            </div>
            <div class="download-note">
              加载完成后会回到下载设置，你可以再选择清晰度并开始下载；关闭弹窗或取消会停止加载。
            </div>
          </div>
          <footer class="dialog-footer">
            <button
              type="button"
              class="btn secondary"
              @click="requestClose"
            >
              取消加载
            </button>
          </footer>
        </template>

        <template v-else-if="stage === 'config'">
          <div class="dialog-body">
            <section class="form-section">
              <div class="form-label">下载范围</div>
              <div class="scope-options">
                <button
                  type="button"
                  class="scope-card"
                  :class="{ active: scope === 'selected' }"
                  :disabled="selectedCount === 0"
                  @click="handleSelectScope('selected')"
                >
                  <span class="scope-radio"></span>
                  <span class="scope-info">
                    <span class="scope-title">已选作品（{{ selectedCount }} 个）</span>
                    <span class="scope-desc">只下载批量管理中勾选的作品</span>
                  </span>
                </button>
                <button
                  type="button"
                  class="scope-card"
                  :class="{ active: scope === 'all' }"
                  :disabled="allCount === 0 && !canLoadAll"
                  @click="handleSelectScope('all')"
                >
                  <span class="scope-radio"></span>
                  <span class="scope-info">
                    <span class="scope-title">
                      <template v-if="allLoaded">
                        全部下载（共 {{ allCount }} 个）
                      </template>
                      <template v-else>
                        全部下载（当前已加载 {{ allCount }} 个）
                      </template>
                    </span>
                    <span class="scope-desc">
                      {{
                        allLoaded
                          ? '下载该列表中的全部作品'
                          : '选择后会自动分页加载全部作品，再开始下载'
                      }}
                    </span>
                  </span>
                </button>
              </div>
            </section>

            <section class="form-section">
              <div class="form-label">视频清晰度</div>
              <div class="quality-options">
                <button
                  v-for="option in qualityOptions"
                  :key="option.value"
                  type="button"
                  class="quality-chip"
                  :class="{ active: quality === option.value }"
                  @click="quality = option.value"
                >
                  <span class="quality-name">{{ option.label }}</span>
                  <span class="quality-desc">{{ option.desc }}</span>
                </button>
              </div>
              <div class="form-hint">
                每个作品会按实际可用清晰度自动匹配最接近的档位；图文作品会保存为独立文件夹（内含图片）。
              </div>
            </section>

            <div class="risk-tip">
              <span class="risk-tip-icon">!</span>
              <span>
                为降低触发风控风险：将按顺序分页加载、按顺序逐个下载，每页/每条之间随机间隔，失败自动退避重试；保存到文件夹时会自动跳过已存在的同名视频。
              </span>
            </div>
            <div v-if="loadAllError" class="more-tip error">
              {{ loadAllError }}
            </div>
            <div v-else-if="canLoadAll && !allLoaded" class="more-tip">
              <template v-if="scope === 'all'">
                点击“全部下载”会自动分页加载全部作品（当前已加载 {{ allCount }} 个）。
              </template>
              <template v-else>
                当前列表还有更多内容未加载，选择“全部下载”会自动加载全部 {{ allCount }} 个之后的剩余作品。
              </template>
            </div>
            <div v-if="canLoadAll && !allLoaded && scope === 'all' && !isLoadingAll" class="load-all-row">
              <button
                type="button"
                class="link-btn"
                @click="startLoadAll"
              >
                {{ loadAllError ? '重新加载全部作品' : '继续加载全部作品' }}
              </button>
            </div>
            <div v-if="!canPickFolder" class="unsupported-tip">
              <div>{{ folderUnavailableReason }}</div>
              <div v-if="localhostUrl" class="localhost-tip">
                可改用安全地址打开：
                <a :href="localhostUrl" target="_blank" rel="noopener">
                  {{ localhostUrl }}
                </a>
              </div>
              <div class="fallback-tip">
                也可点击下方“直接下载到默认文件夹”降级下载；该方式无法跳过已存在文件，首次使用可能需要允许浏览器“下载多个文件”。
              </div>
            </div>
          </div>

          <footer class="dialog-footer">
            <button type="button" class="btn secondary" @click="requestClose">
              取消
            </button>
            <button
              v-if="canPickFolder"
              type="button"
              class="btn primary"
              :disabled="isPickingFolder || targetItems.length === 0"
              @click="handlePickFolderAndStart"
            >
              {{ isPickingFolder ? '请选择文件夹...' : '选择文件夹并开始下载' }}
            </button>
            <button
              v-else
              type="button"
              class="btn primary"
              :disabled="targetItems.length === 0"
              @click="handleDirectDownload"
            >
              直接下载到默认文件夹
            </button>
          </footer>
        </template>

        <template v-else-if="stage === 'downloading'">
          <div class="dialog-body">
            <div class="progress-header">
              <span class="progress-title">
                正在下载 {{ progress.currentIndex }} / {{ progress.total }}
              </span>
              <span class="progress-counts">
                成功 {{ progress.success }} · 跳过 {{ progress.skipped }} · 失败
                {{ progress.failed }}
              </span>
            </div>
            <div class="progress-bar">
              <div
                class="progress-fill"
                :style="{ width: `${progressPercent}%` }"
              ></div>
            </div>
            <div class="current-item" :title="progress.currentName">
              当前：{{ progress.currentName }}
            </div>
            <div class="download-note">
              正在按顺序下载，请保持页面打开；下载间隔与失败重试会自动进行，已存在的同名视频会自动跳过。
            </div>
          </div>
          <footer class="dialog-footer">
            <button
              type="button"
              class="btn secondary"
              :disabled="isCancelling"
              @click="handleCancelDownload"
            >
              {{ isCancelling ? '正在取消...' : '取消下载' }}
            </button>
          </footer>
        </template>

        <template v-else>
          <div class="dialog-body">
            <div class="done-card" :class="{ cancelled: progress.cancelled }">
              <div class="done-title">
                {{ progress.cancelled ? '下载已取消' : '下载完成' }}
              </div>
              <div class="done-stats">
                成功 {{ progress.success }} 个
                <template v-if="progress.skipped > 0">
                  · 跳过已存在 {{ progress.skipped }} 个
                </template>
                · 失败 {{ progress.failed }} 个
                <template v-if="progress.galleryCount > 0">
                  · 其中图文 {{ progress.galleryCount }} 个
                </template>
              </div>
              <div v-if="progress.failedNames.length" class="failed-list">
                失败作品：{{ progress.failedNames.slice(0, 5).join('、') }}
                <template v-if="progress.failedNames.length > 5">
                  等 {{ progress.failedNames.length }} 个
                </template>
              </div>
            </div>
          </div>
          <footer class="dialog-footer">
            <button type="button" class="btn secondary" @click="retryFromDone">
              继续下载
            </button>
            <button type="button" class="btn primary" @click="requestClose">
              完成
            </button>
          </footer>
        </template>
      </div>
    </div>
  </Teleport>
</template>

<style scoped lang="scss">
.batch-download-overlay {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(4px);
}

.batch-download-dialog {
  width: min(520px, 100%);
  max-height: calc(100vh - 48px);
  overflow-y: auto;
  border-radius: 16px;
  background: var(--color-bg-b1);
  color: var(--color-text-t1);
  box-shadow: var(--shadow-2);
}

.dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 20px 10px;
}

.dialog-title {
  font-size: 16px;
  font-weight: 600;
  line-height: 24px;
  color: var(--color-text-t0);
}

.dialog-close {
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--color-text-t3);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;

  &:hover {
    background: var(--color-fill-hover-alpha10);
    color: var(--color-text-t0);
  }
}

.dialog-body {
  padding: 8px 20px 16px;
}

.form-section {
  margin-bottom: 16px;
}

.form-label {
  margin-bottom: 8px;
  color: var(--color-text-t2);
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
}

.scope-options {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.scope-card {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--color-line-l3);
  border-radius: 10px;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.16s ease, background 0.16s ease;

  &:hover:not(:disabled) {
    background: var(--color-fill-hover-alpha10);
  }

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  &.active {
    border-color: #fe2c55;
    background: rgba(254, 44, 85, 0.08);

    .scope-radio {
      border-color: #fe2c55;
      background: #fe2c55;

      &::after {
        transform: scale(1);
      }
    }
  }
}

.scope-radio {
  position: relative;
  flex: 0 0 16px;
  width: 16px;
  height: 16px;
  border: 1px solid var(--color-text-t3);
  border-radius: 50%;
  box-sizing: border-box;

  &::after {
    content: '';
    position: absolute;
    inset: 4px;
    border-radius: 50%;
    background: #fff;
    transform: scale(0);
    transition: transform 0.14s ease;
  }
}

.scope-info {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.scope-title {
  color: var(--color-text-t0);
  font-size: 13px;
  line-height: 18px;
}

.scope-desc {
  color: var(--color-text-t3);
  font-size: 11px;
  line-height: 16px;
}

.quality-options {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}

.quality-chip {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 8px 6px;
  border: 1px solid var(--color-line-l3);
  border-radius: 8px;
  background: transparent;
  color: inherit;
  cursor: pointer;
  transition: border-color 0.16s ease, background 0.16s ease;

  &:hover {
    background: var(--color-fill-hover-alpha10);
  }

  &.active {
    border-color: #fe2c55;
    background: rgba(254, 44, 85, 0.08);
    color: #fe2c55;
  }
}

.quality-name {
  font-size: 12px;
  font-weight: 500;
  line-height: 18px;
  white-space: nowrap;
}

.quality-desc {
  color: var(--color-text-t3);
  font-size: 10px;
  line-height: 14px;
  white-space: nowrap;
}

.quality-chip.active .quality-desc {
  color: inherit;
  opacity: 0.8;
}

.form-hint {
  margin-top: 8px;
  color: var(--color-text-t3);
  font-size: 12px;
  line-height: 18px;
}

.risk-tip {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 8px;
  background: rgba(255, 180, 74, 0.12);
  color: #b97816;
  font-size: 12px;
  line-height: 18px;
}

.risk-tip-icon {
  flex: 0 0 16px;
  width: 16px;
  height: 16px;
  margin-top: 1px;
  border-radius: 50%;
  background: #ffb44a;
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  line-height: 16px;
  text-align: center;
}

.more-tip,
.unsupported-tip {
  margin-top: 8px;
  color: var(--color-text-t3);
  font-size: 12px;
  line-height: 18px;
}

.more-tip.error {
  color: #fe2c55;
}

.load-all-row {
  margin-top: 6px;
}

.link-btn {
  padding: 0;
  border: 0;
  background: transparent;
  color: #fe2c55;
  font-size: 12px;
  line-height: 18px;
  cursor: pointer;

  &:hover {
    opacity: 0.8;
  }
}

.unsupported-tip {
  color: #fe2c55;

  .localhost-tip {
    margin-top: 4px;
    color: var(--color-text-t2);

    a {
      color: #fe2c55;
      word-break: break-all;
      text-decoration: underline;
    }
  }

  .fallback-tip {
    margin-top: 4px;
    color: var(--color-text-t3);
  }
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 12px 20px 18px;
}

.btn {
  height: 36px;
  padding: 0 18px;
  border-radius: 8px;
  border: 1px solid transparent;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: opacity 0.16s ease, background 0.16s ease;

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  &.secondary {
    border-color: var(--color-line-l3);
    background: transparent;
    color: var(--color-text-t1);

    &:hover:not(:disabled) {
      background: var(--color-fill-hover-alpha10);
    }
  }

  &.primary {
    background: #fe2c55;
    color: #fff;

    &:hover:not(:disabled) {
      opacity: 0.88;
    }
  }
}

.progress-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 12px 0 10px;
  font-size: 13px;
}

.progress-title {
  color: var(--color-text-t0);
  font-weight: 500;
}

.progress-counts {
  color: var(--color-text-t3);
  font-size: 12px;
}

.progress-bar {
  width: 100%;
  height: 8px;
  border-radius: 4px;
  background: var(--color-fill-hover-alpha10);
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  border-radius: 4px;
  background: #fe2c55;
  transition: width 0.25s ease;

  &.indeterminate {
    width: 40%;
    animation: batch-download-indeterminate 1.2s ease-in-out infinite;
  }
}

@keyframes batch-download-indeterminate {
  0% {
    transform: translateX(-100%);
  }
  100% {
    transform: translateX(250%);
  }
}

.current-item {
  margin-top: 12px;
  color: var(--color-text-t1);
  font-size: 13px;
  line-height: 20px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.download-note {
  margin-top: 8px;
  color: var(--color-text-t3);
  font-size: 12px;
  line-height: 18px;
}

.done-card {
  margin: 8px 0 4px;
  padding: 16px;
  border-radius: 10px;
  background: rgba(254, 44, 85, 0.08);

  &.cancelled {
    background: var(--color-fill-hover-alpha10);
  }
}

.done-title {
  color: var(--color-text-t0);
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
}

.done-stats {
  margin-top: 6px;
  color: var(--color-text-t2);
  font-size: 13px;
  line-height: 20px;
}

.failed-list {
  margin-top: 8px;
  color: var(--color-text-t3);
  font-size: 12px;
  line-height: 18px;
  word-break: break-all;
}
</style>
