<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import apis from '@/api/apis'
import { formatCount, pickUrl } from '@/utils/channelFormat'
import { toMediaProxyUrl } from '@/utils/mediaProxy'
import VideoComment from '@/components/video/video-comment/VideoComment.vue'
import RelatedVideoItem from '@/views/video/components/RelatedVideoItem.vue'
import ErrorPage from '@/components/base/error-page/ErrorPage.vue'
import {
  getPaidBadgeText,
  getPaidMaskText,
  getPaidUnlockText,
  getSeriesPurchaseUrl,
  isPaidLockedAweme
} from '@/utils/seriesPaid'

interface SeriesEpisode {
  awemeId: string
  seq: number
  title: string
  cover: string
  durationMs: number
  diggCount: number
  diggText: string
  createTime: number
  locked: boolean
  raw: any
}

interface RelatedSeries {
  id: string
  awemeId: string
  name: string
  cover: string
  statusDesc: string
}

function unwrap(res: any) {
  if (!res) return {}
  return res?.data && typeof res.data === 'object' && !res?.aweme_list && !res?.series_info
    ? res.data
    : res
}

function formatMs(ms: number) {
  const n = Number(ms || 0)
  if (!Number.isFinite(n) || n <= 0) return ''
  const total = Math.floor(n / 1000)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function formatClock(sec: number) {
  if (!Number.isFinite(sec) || sec < 0) return '00:00'
  const total = Math.floor(sec)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const mm = String(m).padStart(2, '0')
  const ss = String(s).padStart(2, '0')
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

function formatShortDate(ts: number) {
  if (!ts) return ''
  const d = new Date(ts < 1e12 ? ts * 1000 : ts)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getMonth() + 1}月${d.getDate()}日`
}

function parseCompassTagNames(raw: string) {
  const names: string[] = []
  if (!raw || typeof raw !== 'string') return names
  try {
    const extra = JSON.parse(raw)
    const map = extra?.compass_playlet_tag
    if (map && typeof map === 'object') {
      Object.keys(map)
        .sort()
        .forEach((key) => {
          const arr = map[key]
          if (!Array.isArray(arr)) return
          arr.forEach((t: any) => {
            if (t?.name && !names.includes(t.name)) names.push(t.name)
          })
        })
    }
  } catch {
    // ignore
  }
  return names
}

const route = useRoute()
const router = useRouter()

const seriesId = computed(() => String(route.params.id || ''))

const loading = ref(true)
const errorMsg = ref('')
const detailLoading = ref(false)
const loadingMoreEpisodes = ref(false)

const seriesInfo = ref<any>({})
const seriesName = ref('短剧')
const seriesRealName = ref('')
const seriesDesc = ref('')
const seriesCover = ref('')
const seriesTags = ref<string[]>([])
const playVv = ref(0)
const totalEpisode = ref(0)
const updatedEpisode = ref(0)

const episodes = ref<SeriesEpisode[]>([])
const currentAwemeId = ref('')
const nextCursor = ref(0)
const hasMoreEpisodes = ref(false)

const activeTab = ref<'comment' | 'ai' | 'works' | 'drama' | 'related'>('drama')
const relatedList = ref<RelatedSeries[]>([])
const relatedLoading = ref(false)
let relatedLoaded = false

const liked = ref(false)
const collected = ref(false)
const followed = ref(false)
const collectionOpen = ref(false)
const searchQuery = ref('')
const toast = ref('')
let toastTimer: number | null = null

const videoRef = ref<HTMLVideoElement | null>(null)
const pageRef = ref<HTMLElement | null>(null)
const playing = ref(false)
const currentTime = ref(0)
const duration = ref(0)
const volumeMuted = ref(false)
const playbackRate = ref(1)
const speedMenuOpen = ref(false)
const sequenceLoop = ref(true)
const smartMode = ref(false)
const danmakuCleared = ref(false)
const isFullscreen = ref(false)
const videoError = ref('')

const speedOptions = [2, 1.5, 1.25, 1, 0.75, 0.5]
const tabList: Array<{ key: 'comment' | 'ai' | 'works' | 'drama' | 'related'; label: string }> = [
  { key: 'comment', label: '评论' },
  { key: 'ai', label: 'AI' },
  { key: 'works', label: 'TA的作品' },
  { key: 'drama', label: '短剧' },
  { key: 'related', label: '相关推荐' }
]

const currentEpisode = computed(() => {
  return episodes.value.find((ep) => ep.awemeId === currentAwemeId.value) || null
})

const currentIndex = computed(() => {
  return episodes.value.findIndex((ep) => ep.awemeId === currentAwemeId.value)
})

const currentAweme = computed(() => currentEpisode.value?.raw || null)

const isCurrentEpisodeLocked = computed(() =>
  Boolean(currentEpisode.value?.locked)
)
const paidMaskText = computed(() =>
  getPaidMaskText(currentEpisode.value?.raw || currentAweme.value)
)
const paidUnlockText = computed(() =>
  getPaidUnlockText(
    currentEpisode.value?.raw || currentAweme.value,
    seriesInfo.value || currentEpisode.value?.raw?.series_info
  )
)
const paidBadgeLabel = computed(() => getPaidBadgeText(seriesInfo.value))

const author = computed(() => currentAweme.value?.author || seriesInfo.value?.author || {})
const authorUid = computed(() => String(author.value?.uid || ''))
const authorName = computed(() => String(author.value?.nickname || ''))
const authorAvatar = computed(() => pickUrl(author.value?.avatar_thumb) || pickUrl(author.value?.avatar_medium))
const authorFollowerCount = computed(() => formatCount(author.value?.follower_count || 0))
const authorWorksCount = computed(() => formatCount(author.value?.aweme_count || 0))

const stats = computed(() => currentAweme.value?.statistics || {})
const baseDigg = computed(() => Number(stats.value.digg_count || 0))
const baseCollect = computed(() => Number(stats.value.collect_count || seriesInfo.value?.stats?.collect_vv || 0))
const commentCount = computed(() => Number(stats.value.comment_count || 0))
const shareCount = computed(() => Number(stats.value.share_count || 0))

const likeCount = computed(() => baseDigg.value + (liked.value ? 1 : 0))
const collectCount = computed(() => baseCollect.value + (collected.value ? 1 : 0))
const likeText = computed(() => formatCount(likeCount.value) || '0')
const commentText = computed(() => formatCount(commentCount.value) || '0')
const collectText = computed(() => formatCount(collectCount.value) || '0')
const shareText = computed(() => formatCount(shareCount.value) || '0')

const currentSeq = computed(() => {
  if (currentEpisode.value) return currentEpisode.value.seq
  const rawSeq = currentAweme.value?.series_info?.stats?.current_episode
  return Number(rawSeq || 1)
})

const currentEpisodeTitle = computed(() => {
  const name = seriesRealName.value || seriesName.value.replace(/^短剧\s*·\s*/, '') || '精彩短剧'
  return `第${currentSeq.value}集：${name}`
})

const authorDateText = computed(() => {
  const ts = Number(currentAweme.value?.create_time || 0)
  return formatShortDate(ts)
})

const videoUrl = computed(() => {
  if (isCurrentEpisodeLocked.value) return ''
  const aw = currentAweme.value
  const video = aw?.video || {}
  const raw =
    pickUrl(video.play_addr) ||
    pickUrl(video.play_addr_h264) ||
    pickUrl(video.play_addr_lowbr) ||
    pickUrl(video.new_download_addr) ||
    pickUrl(video.download_addr) ||
    ''
  return toMediaProxyUrl(raw)
})

const posterUrl = computed(() => {
  const aw = currentAweme.value
  const video = aw?.video || {}
  return (
    pickUrl(video.cover) ||
    pickUrl(video.origin_cover) ||
    pickUrl(video.dynamic_cover) ||
    pickUrl(currentEpisode.value?.cover) ||
    seriesCover.value
  )
})

const progressPercent = computed(() => {
  if (!duration.value) return 0
  return Math.min(100, Math.max(0, (currentTime.value / duration.value) * 100))
})

const seriesHeadline = computed(() => {
  const raw = seriesName.value || ''
  if (raw.includes('·')) return raw
  return `短剧 · ${raw || seriesRealName.value || '精彩短剧'}`
})

const payBadgeText = computed(() => {
  const info = seriesInfo.value || {}
  const count = Number(
    info?.charge_info?.charge_count || info?.charge_info?.unpaid_count || 0
  )
  const isCharge = Number(info?.is_charge_series || 0) !== 0 || count > 0
  return isCharge && count > 0 ? `含${count}集付费` : ''
})

const subLine = computed(() => {
  const parts: string[] = []
  if (playVv.value > 0) parts.push(`${formatCount(playVv.value)}次播放`)
  if (updatedEpisode.value > 0) parts.push(`更新至第${updatedEpisode.value}集`)
  else if (totalEpisode.value > 0) parts.push(`共${totalEpisode.value}集`)
  return parts.join(' · ')
})

const aiSummary = computed(() => {
  if (seriesDesc.value) return seriesDesc.value
  return '暂无剧情简介'
})

function showToast(text: string) {
  toast.value = text
  if (toastTimer) window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    toast.value = ''
  }, 1800)
}

function normalizeEpisode(item: any): SeriesEpisode {
  const info = item?.series_info || {}
  const st = info.stats || {}
  const seq = Number(st.current_episode || 0)
  const fallbackName =
    info.real_name ||
    seriesRealName.value ||
    String(item?.desc || '').replace(/^短剧\s*·\s*/, '') ||
    '精彩短剧'
  const episodeDesc = String(item?.desc || '')
    .replace(/^短剧\s*·\s*/, '')
    .trim()
  const digg = Number(item?.statistics?.digg_count || 0)
  return {
    awemeId: String(item?.aweme_id || ''),
    seq: seq || episodes.value.length + 1,
    title: `第${seq || episodes.value.length + 1}集：${episodeDesc || fallbackName}`,
    cover:
      pickUrl(item?.video?.cover) ||
      pickUrl(item?.video?.origin_cover) ||
      pickUrl(item?.video?.thumb) ||
      seriesCover.value,
    durationMs: Number(item?.duration || item?.video?.duration || 0),
    diggCount: digg,
    diggText: formatCount(digg) || '0',
    createTime: Number(item?.create_time || 0),
    locked: isPaidLockedAweme(item),
    raw: item
  }
}

async function fetchEpisodePage(cursor: number, count = 20) {
  const res: any = await apis.getSeriesAweme(seriesId.value, cursor, count, {
    pull_type: 2,
    source: 'playlet_homepage_hot'
  })
  const data = unwrap(res)
  const list = Array.isArray(data?.aweme_list) ? data.aweme_list : []
  const normalized = list.map((item: any) => normalizeEpisode(item)).filter((ep: SeriesEpisode) => ep.awemeId)
  const existing = new Set(episodes.value.map((ep) => ep.awemeId))
  const add = normalized.filter((ep: SeriesEpisode) => !existing.has(ep.awemeId))
  episodes.value = [...episodes.value, ...add]
  // 保持按集数升序
  episodes.value.sort((a, b) => a.seq - b.seq)
  const maxCursor = Number(data?.max_cursor ?? cursor + normalized.length)
  nextCursor.value = maxCursor
  hasMoreEpisodes.value = !!data?.has_more && normalized.length > 0
}

async function loadAllEpisodes(targetAwemeId: string) {
  let guard = 0
  while (hasMoreEpisodes.value && guard < 8) {
    const foundTarget = targetAwemeId && episodes.value.some((ep) => ep.awemeId === targetAwemeId)
    // 目标集已找到时继续后台补全列表（最多 8 页，避免循环风险）
    loadingMoreEpisodes.value = true
    try {
      await fetchEpisodePage(nextCursor.value, 20)
      guard += 1
    } catch {
      break
    }
    if (foundTarget && guard >= 3) break
  }
  loadingMoreEpisodes.value = false
}

async function loadMoreEpisodes() {
  if (loadingMoreEpisodes.value || !hasMoreEpisodes.value) return
  loadingMoreEpisodes.value = true
  try {
    await fetchEpisodePage(nextCursor.value, 20)
  } catch {
    // ignore
  } finally {
    loadingMoreEpisodes.value = false
  }
}

function applySeriesDetail(info: any) {
  if (!info) return
  seriesInfo.value = info
  seriesRealName.value = String(info.real_name || '')
  const rawName = String(info.real_name || info.series_name || '').replace(/^短剧\s*·\s*/, '')
  seriesName.value = info.series_name ? String(info.series_name) : rawName ? `短剧 · ${rawName}` : '短剧'
  seriesDesc.value = String(info.desc || '')
  seriesCover.value = pickUrl(info.cover_url) || pickUrl(info.horizontal_cover_url)
  const st = info.stats || {}
  playVv.value = Number(st.play_vv || 0)
  totalEpisode.value = Number(st.total_episode || st.updated_to_episode || 0)
  updatedEpisode.value = Number(st.updated_to_episode || totalEpisode.value || 0)
  seriesTags.value = parseCompassTagNames(String(info.extra || ''))
}

function syncSeriesStatsFromEpisode(ep: SeriesEpisode | null) {
  const info = ep?.raw?.series_info
  if (!info) return
  const st = info.stats || {}
  if (!playVv.value && st.play_vv) playVv.value = Number(st.play_vv)
  if (!totalEpisode.value && st.total_episode) totalEpisode.value = Number(st.total_episode)
  if (!updatedEpisode.value && st.updated_to_episode) updatedEpisode.value = Number(st.updated_to_episode)
}

function resetPlayerState() {
  playing.value = false
  currentTime.value = 0
  duration.value = 0
  videoError.value = ''
  speedMenuOpen.value = false
}

function selectEpisodeByAweme(awemeId: string, updateQuery = true) {
  if (!awemeId) return
  const exists = episodes.value.some((ep) => ep.awemeId === awemeId)
  if (!exists) return
  if (currentAwemeId.value !== awemeId) {
    currentAwemeId.value = awemeId
    liked.value = false
    collected.value = false
    collectionOpen.value = false
    resetPlayerState()
    syncSeriesStatsFromEpisode(currentEpisode.value)
    if (updateQuery) {
      router.replace({ path: `/series/${seriesId.value}`, query: { aweme_id: awemeId } }).catch(() => {})
    }
    nextTick(() => {
      autoScrollActiveEpisode()
      attemptAutoplay()
    })
  } else if (!playing.value) {
    attemptAutoplay()
  }
}

function autoScrollActiveEpisode() {
  const active = document.querySelector('.sd-episode-list .list-item.is-playing') as HTMLElement | null
  if (active && typeof active.scrollIntoView === 'function') {
    active.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }
}

function attemptAutoplay() {
  if (isCurrentEpisodeLocked.value) {
    playing.value = false
    return
  }
  const video = videoRef.value
  if (!video || !videoUrl.value) return
  video.muted = volumeMuted.value
  const p = video.play()
  if (p && typeof p.catch === 'function') {
    p.catch(() => {
      // 浏览器限制有声自动播放时降级为静音播放
      volumeMuted.value = true
      video.muted = true
      const p2 = video.play()
      if (p2 && typeof p2.catch === 'function') p2.catch(() => {})
    })
  }
}

async function initPage() {
  loading.value = true
  errorMsg.value = ''
  loadingMoreEpisodes.value = false
  seriesInfo.value = {}
  episodes.value = []
  currentAwemeId.value = ''
  relatedLoaded = false
  relatedList.value = []
  activeTab.value = 'drama'
  liked.value = false
  collected.value = false
  collectionOpen.value = false
  resetPlayerState()

  try {
    const queryAwemeId = String(route.query.aweme_id || '')
    const [detailRes, listRes]: any[] = await Promise.all([
      apis.getSeriesDetail(seriesId.value).catch(() => null),
      apis.getSeriesAweme(seriesId.value, 0, 20, {
        pull_type: 2,
        source: 'playlet_homepage_hot'
      })
    ])

    const detailData = unwrap(detailRes)
    applySeriesDetail(detailData?.series_info || null)

    const listData = unwrap(listRes)
    const list = Array.isArray(listData?.aweme_list) ? listData.aweme_list : []
    const normalized = list.map((item: any) => normalizeEpisode(item)).filter((ep: SeriesEpisode) => ep.awemeId)
    // 若详情接口未拿到基础信息，用首集 series_info 兜底
    if (!seriesInfo.value || !Object.keys(seriesInfo.value).length) {
      const firstSeriesInfo = list[0]?.series_info
      if (firstSeriesInfo) applySeriesDetail(firstSeriesInfo)
    }
    episodes.value = normalized
    nextCursor.value = Number(listData?.max_cursor ?? normalized.length)
    hasMoreEpisodes.value = !!listData?.has_more && normalized.length > 0

    const preferredAwemeId =
      (queryAwemeId && (normalized.some((ep: SeriesEpisode) => ep.awemeId === queryAwemeId) ? queryAwemeId : '')) ||
      (() => {
        const watched = String(seriesInfo.value?.watched_item || '')
        if (watched && normalized.some((ep: SeriesEpisode) => ep.awemeId === watched)) return watched
        return ''
      })() ||
      normalized[0]?.awemeId ||
      queryAwemeId

    currentAwemeId.value = preferredAwemeId
    syncSeriesStatsFromEpisode(currentEpisode.value)

    if (hasMoreEpisodes.value) {
      await loadAllEpisodes(preferredAwemeId)
    }

    if (!currentAwemeId.value && episodes.value.length) {
      currentAwemeId.value = episodes.value[0].awemeId
    }
    if (!episodes.value.length) {
      throw new Error('暂时没有获取到短剧剧集')
    }
    if (!episodes.value.some((ep) => ep.awemeId === currentAwemeId.value)) {
      currentAwemeId.value = episodes.value[0].awemeId
    }

    loading.value = false
    await nextTick()
    autoScrollActiveEpisode()
    attemptAutoplay()
  } catch (err: any) {
    loading.value = false
    errorMsg.value = err?.message || '加载短剧详情失败'
  }
}

async function loadSeriesDetailOnly() {
  if (seriesInfo.value && Object.keys(seriesInfo.value).length) return
  try {
    const res: any = await apis.getSeriesDetail(seriesId.value)
    const data = unwrap(res)
    applySeriesDetail(data?.series_info || null)
  } catch {
    // ignore
  }
}

function onEpisodeClick(ep: SeriesEpisode) {
  if (!ep.awemeId) return
  selectEpisodeByAweme(ep.awemeId, true)
}

function goPrevEpisode() {
  const idx = currentIndex.value
  if (idx > 0) selectEpisodeByAweme(episodes.value[idx - 1].awemeId, true)
}

function goNextEpisode() {
  const idx = currentIndex.value
  if (idx >= 0 && idx < episodes.value.length - 1) {
    selectEpisodeByAweme(episodes.value[idx + 1].awemeId, true)
  }
}

function togglePlay() {
  if (isCurrentEpisodeLocked.value) return
  const video = videoRef.value
  if (!video || !videoUrl.value) return
  if (video.paused) {
    video.muted = volumeMuted.value
    const p = video.play()
    if (p && typeof p.catch === 'function') p.catch(() => {})
  } else {
    video.pause()
  }
}

function handlePlay() {
  playing.value = true
}

function handlePause() {
  playing.value = false
}

function handleTimeUpdate() {
  const video = videoRef.value
  if (!video) return
  currentTime.value = Number.isFinite(video.currentTime) ? video.currentTime : 0
  if (Number.isFinite(video.duration) && video.duration > 0) {
    duration.value = video.duration
  }
}

function handleLoadedMetadata() {
  const video = videoRef.value
  if (!video) return
  if (Number.isFinite(video.duration) && video.duration > 0) duration.value = video.duration
  else if (currentEpisode.value?.durationMs) duration.value = currentEpisode.value.durationMs / 1000
}

function handleEnded() {
  playing.value = false
  const idx = currentIndex.value
  if (idx < 0) return
  if (idx < episodes.value.length - 1) {
    selectEpisodeByAweme(episodes.value[idx + 1].awemeId, true)
  } else if (sequenceLoop.value && episodes.value.length) {
    selectEpisodeByAweme(episodes.value[0].awemeId, true)
  }
}

function handleVideoError() {
  if (isCurrentEpisodeLocked.value || !videoUrl.value) return
  videoError.value = '视频加载失败，请切换选集或稍后重试'
  playing.value = false
}

function openPurchase() {
  const url = getSeriesPurchaseUrl(
    seriesId.value,
    seriesInfo.value || currentEpisode.value?.raw?.series_info
  )
  if (!url) {
    showToast('请在抖音客户端购买后观看')
    return
  }
  window.open(url, '_blank', 'noopener,noreferrer')
}

function handleSeek(e: Event) {
  if (isCurrentEpisodeLocked.value) return
  const input = e.target as HTMLInputElement
  const percent = Number(input.value)
  const video = videoRef.value
  if (!video || !duration.value) return
  const target = (percent / 100) * duration.value
  video.currentTime = target
  currentTime.value = target
}

function toggleVolume() {
  volumeMuted.value = !volumeMuted.value
  const video = videoRef.value
  if (video) video.muted = volumeMuted.value
  if (!volumeMuted.value) showToast('已开启声音')
}

function setSpeed(rate: number) {
  playbackRate.value = rate
  const video = videoRef.value
  if (video) video.playbackRate = rate
  speedMenuOpen.value = false
}

function toggleFullscreen() {
  const el = pageRef.value
  if (!el) return
  if (!document.fullscreenElement) {
    const req = el.requestFullscreen?.()
    if (req && typeof req.then === 'function') req.catch(() => {})
  } else {
    document.exitFullscreen?.()
  }
}

function handleFullscreenChange() {
  isFullscreen.value = !!document.fullscreenElement
}

function toggleLike() {
  liked.value = !liked.value
}

function toggleCollect() {
  collected.value = !collected.value
  collectionOpen.value = collected.value
  showToast(collected.value ? '已收藏' : '已取消收藏')
}

function toggleFollow() {
  followed.value = !followed.value
  showToast(followed.value ? '已关注' : '已取消关注')
}

async function copyShare() {
  const link = `${window.location.origin}/series/${seriesId.value}?aweme_id=${currentAwemeId.value}`
  try {
    await navigator.clipboard.writeText(link)
    showToast('已复制链接')
  } catch {
    showToast('复制链接失败')
  }
}

function goBack() {
  if (window.history.length > 1) router.back()
  else router.push('/series')
}

function doSearch() {
  const q = searchQuery.value.trim()
  if (!q) return
  router.push(`/search/${encodeURIComponent(q)}`)
}

function goAuthorPage() {
  const id = String(author.value?.sec_uid || author.value?.uid || '')
  if (id) router.push(`/user/${id}`)
}

async function switchTab(key: 'comment' | 'ai' | 'works' | 'drama' | 'related') {
  activeTab.value = key
  if (key === 'comment' && currentAwemeId.value) {
    loadSeriesDetailOnly()
  }
  if (key === 'related' && !relatedLoaded) {
    relatedLoading.value = true
    try {
      const res: any = await apis.getSeriesCardFeed(0, 18)
      const cards = res?.card_list || []
      relatedList.value = (Array.isArray(cards) ? cards : [])
        .map((card: any) => {
          const s = card?.series || {}
          return {
            id: String(s.series_id || ''),
            awemeId: String(card?.aweme_id || ''),
            name: String(s.series_name || '精彩短剧'),
            cover: pickUrl(s.cover_url) || pickUrl(s.horizontal_cover_url),
            statusDesc: String(s.status?.status_desc || '')
          }
        })
        .filter((item: RelatedSeries) => item.id && item.id !== seriesId.value && item.cover)
        .slice(0, 12)
      relatedLoaded = true
    } catch {
      relatedList.value = []
    } finally {
      relatedLoading.value = false
    }
  }
}

function openRelated(item: RelatedSeries) {
  router.push({
    path: `/series/${item.id}`,
    query: item.awemeId ? { aweme_id: item.awemeId } : undefined
  })
}

function handleKeydown(e: KeyboardEvent) {
  const target = e.target as HTMLElement | null
  if (target && ['INPUT', 'TEXTAREA'].includes(target.tagName)) return
  if (e.code === 'Space') {
    e.preventDefault()
    togglePlay()
  } else if (e.code === 'Escape' && !document.fullscreenElement) {
    goBack()
  }
}

watch(
  () => route.params.id,
  (val, oldVal) => {
    if (route.name === 'drama-detail' && val && val !== oldVal) {
      initPage()
    }
  }
)

watch(
  () => route.query.aweme_id,
  (val) => {
    if (route.name !== 'drama-detail') return
    const id = String(val || '')
    if (id && id !== currentAwemeId.value && episodes.value.some((ep) => ep.awemeId === id)) {
      selectEpisodeByAweme(id, false)
    }
  }
)

onMounted(() => {
  document.addEventListener('fullscreenchange', handleFullscreenChange)
  window.addEventListener('keydown', handleKeydown)
  initPage()
})

onBeforeUnmount(() => {
  document.removeEventListener('fullscreenchange', handleFullscreenChange)
  window.removeEventListener('keydown', handleKeydown)
  if (toastTimer) window.clearTimeout(toastTimer)
})
</script>

<template>
  <div ref="pageRef" class="sd-page" :class="{ fullscreen: isFullscreen }">
    <div
      class="sd-backdrop"
      :style="posterUrl ? { backgroundImage: `url(${posterUrl})` } : undefined"
    ></div>
    <div class="sd-backdrop-shade"></div>

    <div v-if="loading" class="sd-loading">
      <Loading :show="true" :isShowText="true" :center="true" />
    </div>

    <div v-else-if="errorMsg" class="sd-error">
      <ErrorPage
        :show="false"
        variant="page"
        image="serverError-image"
        title="加载失败"
        description="请稍后重试"
        :showRetry="true"
        retryText="重新加载"
        :showHome="true"
        homeText="返回短剧频道"
        @retry="initPage"
        @home="router.push('/series')"
      />
    </div>

    <template v-else>
      <header class="sd-top-left">
        <button type="button" class="sd-back-btn" title="返回" @click="goBack">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
            <path d="M14.5 5.5L8 12l6.5 6.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>
        <div class="sd-search">
          <input
            v-model="searchQuery"
            type="text"
            placeholder="搜索你感兴趣的内容"
            @keydown.enter="doSearch"
            @keydown.stop
          />
          <span class="sd-search-btn">
            <svg viewBox="0 0 20 20" width="15" height="15" fill="none">
              <circle cx="9" cy="9" r="5.6" stroke="currentColor" stroke-width="1.6" />
              <path d="M13.4 13.4L17 17" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
            </svg>
            搜索
          </span>
        </div>
      </header>

      <div class="sd-stage">
        <div class="sd-video-box">
          <video
            v-if="!isCurrentEpisodeLocked"
            ref="videoRef"
            class="sd-video"
            :src="videoUrl"
            :poster="posterUrl"
            :muted="volumeMuted"
            playsinline
            preload="metadata"
            @click="togglePlay"
            @play="handlePlay"
            @pause="handlePause"
            @timeupdate="handleTimeUpdate"
            @loadedmetadata="handleLoadedMetadata"
            @durationchange="handleLoadedMetadata"
            @ended="handleEnded"
            @error="handleVideoError"
          ></video>
          <div
            v-else
            class="sd-paid-cover"
            :style="posterUrl ? { backgroundImage: `url(${posterUrl})` } : undefined"
          ></div>

          <div v-if="videoError" class="sd-video-mask">
            <span>{{ videoError }}</span>
          </div>

          <div v-if="isCurrentEpisodeLocked" class="sd-paywall">
            <div class="sd-paywall-inner">
              <div class="sd-paywall-lock">
                <svg viewBox="0 0 24 24" width="26" height="26" fill="none">
                  <rect x="5" y="10" width="14" height="10" rx="2.4" fill="currentColor" />
                  <path d="M8 10V7.8a4 4 0 018 0V10" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
                </svg>
              </div>
              <div class="sd-paywall-title">{{ paidMaskText }}</div>
              <div class="sd-paywall-desc">本集为付费内容，购买后可观看完整剧集</div>
              <button type="button" class="sd-paywall-btn" @click.stop="openPurchase">
                {{ paidUnlockText }}
              </button>
            </div>
          </div>

          <div v-if="!isCurrentEpisodeLocked && !playing && !videoError && videoUrl" class="sd-big-play" @click.stop="togglePlay">
            <svg viewBox="0 0 24 24" width="40" height="40" fill="currentColor">
              <path d="M8 5.5v13l11-6.5-11-6.5z" />
            </svg>
          </div>

          <div class="sd-info">
            <div class="sd-author-line">
              <span class="sd-author-name">@{{ authorName || '短剧作者' }}</span>
              <span v-if="authorDateText" class="sd-author-dot">·</span>
              <span v-if="authorDateText" class="sd-author-date">{{ authorDateText }}</span>
            </div>
            <div class="sd-episode-line">{{ currentEpisodeTitle }}</div>
            <div class="sd-disclaimer">疑似使用了AI生成技术，请谨慎甄别</div>
          </div>
        </div>

        <div class="sd-actions">
          <button type="button" class="sd-action sd-ai-btn" title="AI 总结" @click="switchTab('ai')">
            <span class="sd-ai-glyph">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none">
                <path d="M12 3.5l1.7 4.4 4.4 1.7-4.4 1.7L12 15.7l-1.7-4.4-4.4-1.7 4.4-1.7L12 3.5z" fill="currentColor" />
                <path d="M18.2 14.5l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9.9-2.3z" fill="currentColor" />
              </svg>
            </span>
            <span class="sd-action-label">AI</span>
          </button>

          <button type="button" class="sd-action sd-avatar-action" title="关注作者" @click="toggleFollow">
            <span class="sd-avatar-wrap">
              <img v-if="authorAvatar" :src="authorAvatar" alt="" />
              <span v-else class="sd-avatar-fallback">{{ (authorName || '短').slice(0, 1) }}</span>
              <span class="sd-follow-plus" :class="{ followed }">
                <svg v-if="followed" viewBox="0 0 16 16" width="10" height="10" fill="none">
                  <path d="M3.5 8.2l3 3 6-6.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
                <svg v-else viewBox="0 0 16 16" width="10" height="10" fill="none">
                  <path d="M8 3.2v9.6M3.2 8h9.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
                </svg>
              </span>
            </span>
          </button>

          <button type="button" class="sd-action" @click="toggleLike">
            <span class="sd-action-icon" :class="{ active: liked }">
              <svg viewBox="0 0 24 24" width="26" height="26" :fill="liked ? '#fe2c55' : 'currentColor'">
                <path d="M12 20.4l-1.2-1.1C6.2 15.2 3.5 12.7 3.5 9.6 3.5 7.1 5.5 5.2 8 5.2c1.5 0 3 .7 4 1.9 1-1.2 2.5-1.9 4-1.9 2.5 0 4.5 1.9 4.5 4.4 0 3.1-2.7 5.6-7.3 9.7L12 20.4z" />
              </svg>
            </span>
            <span class="sd-action-label">{{ likeText }}</span>
          </button>

          <button type="button" class="sd-action" @click="switchTab('comment')">
            <span class="sd-action-icon">
              <svg viewBox="0 0 24 24" width="25" height="25" fill="currentColor">
                <path d="M12 4.2c-4.7 0-8.4 3.2-8.4 7.2 0 2.1 1 3.9 2.6 5.2-.2 1.2-.8 2.4-1.7 3.4 1.8-.2 3.4-.9 4.5-1.7.9.2 1.9.4 3 .4 4.7 0 8.4-3.2 8.4-7.2s-3.7-7.3-8.4-7.3z" />
                <circle cx="8.6" cy="11.4" r="1.1" fill="var(--color-bg-b0)" />
                <circle cx="12" cy="11.4" r="1.1" fill="var(--color-bg-b0)" />
                <circle cx="15.4" cy="11.4" r="1.1" fill="var(--color-bg-b0)" />
              </svg>
            </span>
            <span class="sd-action-label">{{ commentText }}</span>
          </button>

          <button type="button" class="sd-action" @click="toggleCollect">
            <span class="sd-action-icon" :class="{ active: collected }">
              <svg viewBox="0 0 24 24" width="26" height="26" :fill="collected ? '#fe2c55' : 'currentColor'">
                <path d="M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8L12 3.6z" />
              </svg>
            </span>
            <span class="sd-action-label">{{ collectText }}</span>
          </button>

          <button type="button" class="sd-action" @click="copyShare">
            <span class="sd-action-icon">
              <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor">
                <path d="M14.3 5.2l1.4-1.4c1.1-1.1 2.9-1.1 4 0s1.1 2.9 0 4l-3.2 3.2c-1.1 1.1-2.9 1.1-4 0-.4-.4-.7-.9-.8-1.4l-1.9.5c.2 1.1.8 2.1 1.6 2.9 2.1 2.1 5.5 2.1 7.6 0l3.2-3.2c2.1-2.1 2.1-5.5 0-7.6s-5.5-2.1-7.6 0l-1.4 1.4 1.1 1.6zM9.7 18.8l-1.4 1.4c-1.1 1.1-2.9 1.1-4 0s-1.1-2.9 0-4l3.2-3.2c1.1-1.1 2.9-1.1 4 0 .4.4.7.9.8 1.4l1.9-.5c-.2-1.1-.8-2.1-1.6-2.9-2.1-2.1-5.5-2.1-7.6 0l-3.2 3.2c-2.1 2.1-2.1 5.5 0 7.6s5.5 2.1 7.6 0l1.4-1.4-1.1-1.6z" />
              </svg>
            </span>
            <span class="sd-action-label">{{ shareText }}</span>
          </button>

          <button type="button" class="sd-action" @click="showToast('听抖音功能仅做前端交互演示')">
            <span class="sd-action-icon">
              <svg viewBox="0 0 24 24" width="25" height="25" fill="none">
                <path d="M5 13v-1a7 7 0 0114 0v1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
                <rect x="3.5" y="12.5" width="4" height="6.5" rx="1.8" fill="currentColor" />
                <rect x="16.5" y="12.5" width="4" height="6.5" rx="1.8" fill="currentColor" />
              </svg>
            </span>
            <span class="sd-action-label">听抖音</span>
          </button>

          <button type="button" class="sd-action sd-more-btn" title="更多" @click="showToast('更多功能仅做前端交互演示')">
            <span class="sd-action-icon">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
                <circle cx="5" cy="12" r="1.6" />
                <circle cx="12" cy="12" r="1.6" />
                <circle cx="19" cy="12" r="1.6" />
              </svg>
            </span>
          </button>
        </div>

        <div class="sd-controls" :class="{ 'is-locked': isCurrentEpisodeLocked }" @click.stop>
          <div class="sd-progress-row">
            <input
              class="sd-progress"
              type="range"
              min="0"
              max="100"
              step="0.01"
              :value="progressPercent"
              :disabled="isCurrentEpisodeLocked"
              :style="{ '--progress': `${progressPercent}%` }"
              @input="handleSeek"
            />
          </div>
          <div class="sd-controls-main">
            <button type="button" class="sd-ctrl-btn" :title="playing ? '暂停' : '播放'" @click="togglePlay">
              <svg v-if="playing" viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                <rect x="6.5" y="5" width="3.6" height="14" rx="0.8" />
                <rect x="13.9" y="5" width="3.6" height="14" rx="0.8" />
              </svg>
              <svg v-else viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                <path d="M8 5.5v13l11-6.5-11-6.5z" />
              </svg>
            </button>
            <button type="button" class="sd-ctrl-btn sd-prev-btn" title="上一集" :disabled="currentIndex <= 0" @click="goPrevEpisode">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                <path d="M7 5.5v13h2V5.5H7zm3.5 6.5L18 5.8v12.4L10.5 12z" />
              </svg>
            </button>
            <span class="sd-time">{{ formatClock(currentTime) }} / {{ formatClock(duration || (currentEpisode?.durationMs || 0) / 1000) }}</span>

            <div class="sd-danmaku">
              <span class="sd-danmaku-icon">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none">
                  <rect x="3.5" y="5" width="17" height="12" rx="2.4" stroke="currentColor" stroke-width="1.5" />
                  <path d="M7.5 13c1.5-1.6 3-1.6 4.5 0s3 1.6 4.5 0" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
                </svg>
              </span>
              <input
                type="text"
                maxlength="40"
                :placeholder="danmakuCleared ? '弹幕已清屏' : '发一条友好的弹幕吧'"
                @keydown.stop
              />
              <button type="button" class="sd-send-btn" @click="showToast('弹幕已发送（前端演示）')">发送</button>
            </div>

            <div class="sd-controls-right">
              <button type="button" class="sd-switch-btn" :class="{ on: sequenceLoop }" @click="sequenceLoop = !sequenceLoop">
                <span class="switch-dot"></span>
                顺序连播
              </button>
              <button type="button" class="sd-text-btn" @click="danmakuCleared = !danmakuCleared">
                {{ danmakuCleared ? '恢复弹幕' : '清屏' }}
              </button>
              <button type="button" class="sd-text-btn" :class="{ on: smartMode }" @click="smartMode = !smartMode">
                智能
              </button>
              <div class="sd-speed-wrap">
                <button type="button" class="sd-text-btn" @click="speedMenuOpen = !speedMenuOpen">
                  {{ playbackRate === 1 ? '倍速' : `${playbackRate}x` }}
                </button>
                <transition name="fade">
                  <div v-if="speedMenuOpen" class="sd-speed-menu">
                    <button
                      v-for="rate in speedOptions"
                      :key="rate"
                      type="button"
                      class="sd-speed-option"
                      :class="{ active: playbackRate === rate }"
                      @click="setSpeed(rate)"
                    >
                      {{ rate }}x
                    </button>
                  </div>
                </transition>
              </div>
              <button type="button" class="sd-ctrl-icon" :title="volumeMuted ? '取消静音' : '静音'" @click="toggleVolume">
                <svg v-if="volumeMuted" viewBox="0 0 24 24" width="18" height="18" fill="none">
                  <path d="M5 10v4h3.2L13 18V6L8.2 10H5z" fill="currentColor" />
                  <path d="M16.5 9.5l4 5m0-5l-4 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
                </svg>
                <svg v-else viewBox="0 0 24 24" width="18" height="18" fill="none">
                  <path d="M5 10v4h3.2L13 18V6L8.2 10H5z" fill="currentColor" />
                  <path d="M16 9c1.2 1.7 1.2 4.3 0 6M18.6 6.8c2.1 2.9 2.1 7.5 0 10.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
                </svg>
              </button>
              <button type="button" class="sd-ctrl-icon" :title="isFullscreen ? '退出全屏' : '全屏'" @click="toggleFullscreen">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
                  <path d="M4.5 9V4.5H9M15 4.5h4.5V9M19.5 15v4.5H15M9 19.5H4.5V15" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>

      <aside class="sd-sidebar">
        <div class="sd-sidebar-tabs">
          <button
            v-for="tab in tabList"
            :key="tab.key"
            type="button"
            class="sd-tab-btn"
            :class="{ active: activeTab === tab.key }"
            @click="switchTab(tab.key)"
          >
            {{ tab.label }}
          </button>
          <button type="button" class="sd-tab-close" title="关闭" @click="router.push('/series')">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
            </svg>
          </button>
        </div>

        <!-- 短剧选集 -->
        <template v-if="activeTab === 'drama'">
          <div class="sd-series-head">
            <div class="sd-series-title-row">
              <span v-if="payBadgeText" class="sd-pay-badge">{{ payBadgeText }}</span>
              <span class="sd-series-title">{{ seriesHeadline }}</span>
              <button
                type="button"
                class="sd-collect-btn"
                :class="{ collected }"
                @click="toggleCollect"
              >
                <svg viewBox="0 0 16 16" width="13" height="13" fill="none">
                  <path d="M8 1.8l1.9 3.9 4.3.6-3.1 3 .7 4.2L8 11.5l-3.8 2 .7-4.2-3.1-3 4.3-.6L8 1.8z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" />
                </svg>
                {{ collected ? '已收藏' : '收藏' }}
              </button>
            </div>
            <div v-if="subLine" class="sd-series-sub">{{ subLine }}</div>
          </div>

          <div class="sd-episode-list">
            <ul class="sd-episode-ul">
              <RelatedVideoItem
                v-for="ep in episodes"
                :key="ep.awemeId"
                :videoTitle="ep.title"
                :videoLink="`/series/${seriesId}?aweme_id=${ep.awemeId}`"
                :thumbnailSrc="ep.cover || posterUrl"
                :videoDuration="formatMs(ep.durationMs)"
                :likeCount="ep.diggText"
                :isPlaying="ep.awemeId === currentAwemeId"
                :badgeText="ep.locked ? paidBadgeLabel : ''"
                :locked="ep.locked"
                :disableLink="true"
                @click="onEpisodeClick(ep)"
              />
            </ul>
            <div v-if="loadingMoreEpisodes" class="sd-list-loading">
              <Loading :show="true" />
            </div>
          </div>
        </template>

        <!-- 评论 -->
        <div v-else-if="activeTab === 'comment'" class="sd-panel-fill">
          <VideoComment
            v-if="currentAwemeId"
            :key="`comment-${currentAwemeId}`"
            :id="currentAwemeId"
            :author_id="Number(authorUid || 0)"
          />
          <div v-else class="sd-panel-empty">暂无可评论的视频</div>
        </div>

        <!-- AI 总结 -->
        <div v-else-if="activeTab === 'ai'" class="sd-panel-scroll">
          <div class="sd-ai-card">
            <div class="sd-ai-card-title">
              <span class="sd-ai-spark">✦</span>
              AI 智能总结
            </div>
            <p class="sd-ai-summary">{{ aiSummary }}</p>
            <div v-if="seriesTags.length" class="sd-ai-tags">
              <span v-for="tag in seriesTags" :key="tag" class="sd-ai-tag">{{ tag }}</span>
            </div>
            <div class="sd-ai-note">内容由 AI 基于短剧简介生成，仅供观看参考</div>
          </div>
        </div>

        <!-- TA的作品 -->
        <div v-else-if="activeTab === 'works'" class="sd-panel-scroll">
          <div class="sd-author-card">
            <div class="sd-author-head">
              <span class="sd-author-avatar">
                <img v-if="authorAvatar" :src="authorAvatar" alt="" />
                <span v-else>{{ (authorName || '作').slice(0, 1) }}</span>
              </span>
              <div class="sd-author-meta">
                <div class="sd-author-nickname">{{ authorName || '短剧作者' }}</div>
                <div class="sd-author-stats">
                  <span>{{ authorFollowerCount || '0' }} 粉丝</span>
                  <span>·</span>
                  <span>{{ authorWorksCount || '0' }} 作品</span>
                </div>
              </div>
              <button type="button" class="sd-follow-btn" :class="{ followed }" @click="toggleFollow">
                {{ followed ? '已关注' : '关注' }}
              </button>
            </div>
            <p v-if="author.signature" class="sd-author-sign">{{ author.signature }}</p>
            <div class="sd-author-actions">
              <button type="button" class="sd-author-home-btn" @click="goAuthorPage">前往作者主页</button>
            </div>
          </div>
        </div>

        <!-- 相关推荐 -->
        <div v-else class="sd-panel-scroll">
          <div v-if="relatedLoading" class="sd-panel-loading">
            <Loading :show="true" :center="true" />
          </div>
          <div v-else-if="relatedList.length" class="sd-related-grid">
            <button
              v-for="item in relatedList"
              :key="item.id"
              type="button"
              class="sd-related-card"
              @click="openRelated(item)"
            >
              <div class="sd-related-cover">
                <img :src="item.cover" :alt="item.name" loading="lazy" />
              </div>
              <div class="sd-related-title">{{ item.name }}</div>
              <div v-if="item.statusDesc" class="sd-related-sub">{{ item.statusDesc }}</div>
            </button>
          </div>
          <div v-else class="sd-panel-empty">暂无相关推荐</div>
        </div>
      </aside>

      <transition name="fade">
        <div v-if="toast" class="sd-toast">{{ toast }}</div>
      </transition>
    </template>
  </div>
</template>

<style scoped>
.sd-page {
  --sd-side-width: clamp(340px, 27.3vw, 720px);
  position: relative;
  width: 100%;
  height: 100vh;
  overflow: hidden;
  color: var(--color-text-t1);
  background: var(--color-bg-b0);
}

.sd-backdrop {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: center;
  filter: blur(42px) brightness(0.9);
  transform: scale(1.22);
  background-color: var(--color-bg-b1);
  z-index: 0;
}

:global(html[dark]) .sd-backdrop {
  filter: blur(42px) brightness(0.55);
}

.sd-backdrop-shade {
  position: absolute;
  inset: 0;
  background: rgba(15, 17, 25, 0.42);
  z-index: 1;
}

:global(html[dark]) .sd-backdrop-shade {
  background: rgba(0, 0, 0, 0.52);
}

.sd-top-left {
  position: absolute;
  top: 20px;
  left: 22px;
  z-index: 20;
  display: flex;
  align-items: center;
  gap: 12px;
}

.sd-back-btn {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: 0;
  background: rgba(0, 0, 0, 0.35);
  color: rgba(255, 255, 255, 0.88);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.15s ease;
}

.sd-back-btn:hover {
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
}

.sd-search {
  width: 260px;
  height: 34px;
  border-radius: 17px;
  background: rgba(255, 255, 255, 0.16);
  display: flex;
  align-items: center;
  padding: 0 4px 0 14px;
  box-sizing: border-box;
  backdrop-filter: blur(8px);
}

.sd-search input {
  flex: 1;
  min-width: 0;
  height: 100%;
  border: 0;
  outline: none;
  background: transparent;
  color: #fff;
  font-size: 12px;
  font-family: inherit;
}

.sd-search input::placeholder {
  color: rgba(255, 255, 255, 0.65);
}

.sd-search-btn {
  flex: 0 0 auto;
  height: 26px;
  padding: 0 10px;
  border-radius: 13px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.9);
  background: rgba(255, 255, 255, 0.12);
  cursor: default;
}

.sd-stage {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  right: var(--sd-side-width);
  z-index: 3;
  display: flex;
  justify-content: center;
  align-items: stretch;
}

.sd-video-box {
  position: relative;
  height: 100%;
  aspect-ratio: 9 / 16;
  max-width: 100%;
  background: #000;
  overflow: hidden;
}

.sd-video {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
  background: #000;
  cursor: pointer;
}

.sd-paid-cover {
  position: absolute;
  inset: 0;
  background-color: #000;
  background-size: cover;
  background-position: center;
  filter: brightness(0.55) blur(1px);
  transform: scale(1.02);
}

.sd-paywall {
  position: absolute;
  inset: 0;
  z-index: 4;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px 24px 76px;
  box-sizing: border-box;
  background: linear-gradient(180deg, rgba(0, 0, 0, 0.28) 0%, rgba(0, 0, 0, 0.5) 100%);
}

.sd-paywall-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  max-width: 250px;
}

.sd-paywall-lock {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 221, 153, 0.16);
  color: #ffdd99;
  border: 1px solid rgba(255, 221, 153, 0.35);
  margin-bottom: 14px;
}

.sd-paywall-title {
  color: #fff;
  font-size: 18px;
  font-weight: 600;
  line-height: 26px;
}

.sd-paywall-desc {
  margin-top: 7px;
  color: rgba(255, 255, 255, 0.72);
  font-size: 12px;
  line-height: 18px;
}

.sd-paywall-btn {
  margin-top: 16px;
  height: 36px;
  padding: 0 22px;
  border: 0;
  border-radius: 6px;
  background: #ffdd99;
  color: #703a17;
  font-size: 14px;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  transition: background-color 0.15s ease;

  &:hover {
    background: #ffe7b8;
  }
}

.sd-video-mask {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 14px;
  z-index: 4;
  text-align: center;
  padding: 20px;
  box-sizing: border-box;
}

.sd-big-play {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  width: 78px;
  height: 78px;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.42);
  border: 1px solid rgba(255, 255, 255, 0.3);
  color: rgba(255, 255, 255, 0.92);
  display: flex;
  align-items: center;
  justify-content: center;
  padding-left: 5px;
  box-sizing: border-box;
  cursor: pointer;
  z-index: 4;
}

.sd-info {
  position: absolute;
  left: 14px;
  right: 14px;
  bottom: 58px;
  z-index: 5;
  pointer-events: none;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.55);
}

.sd-author-line {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  line-height: 20px;
  color: #fff;
}

.sd-author-name {
  font-weight: 600;
}

.sd-author-dot,
.sd-author-date {
  color: rgba(255, 255, 255, 0.72);
  font-size: 12px;
  font-weight: 400;
}

.sd-episode-line {
  margin-top: 5px;
  font-size: 13px;
  line-height: 18px;
  color: rgba(255, 255, 255, 0.92);
}

.sd-disclaimer {
  margin-top: 6px;
  font-size: 11px;
  line-height: 15px;
  color: rgba(255, 255, 255, 0.5);
}

.sd-actions {
  position: absolute;
  right: calc(var(--sd-side-width) + 16px);
  bottom: 78px;
  z-index: 8;
  width: 52px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18px;
  color: #fff;
}

.sd-action {
  border: 0;
  background: transparent;
  color: #fff;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  padding: 0;
  cursor: pointer;
  font-family: inherit;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.5);
}

.sd-action-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: rgba(255, 255, 255, 0.94);
  transition: transform 0.15s ease;
}

.sd-action:hover .sd-action-icon {
  transform: scale(1.08);
}

.sd-action-icon.active {
  filter: drop-shadow(0 0 4px rgba(254, 44, 85, 0.35));
}

.sd-action-label {
  font-size: 12px;
  line-height: 16px;
  color: rgba(255, 255, 255, 0.92);
  white-space: nowrap;
}

.sd-ai-btn {
  gap: 4px;
}

.sd-ai-glyph {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(8px);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #fff;
}

.sd-avatar-wrap {
  position: relative;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  display: inline-block;
}

.sd-avatar-wrap img {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
  display: block;
}

.sd-avatar-fallback {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.22);
  color: #fff;
  font-size: 14px;
}

.sd-follow-plus {
  position: absolute;
  left: 50%;
  bottom: -6px;
  transform: translateX(-50%);
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #fe2c55;
  color: #fff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.sd-follow-plus.followed {
  background: rgba(0, 0, 0, 0.55);
}

.sd-more-btn {
  margin-top: 2px;
}

.sd-controls {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 9;
  padding: 0 12px 4px;
  background: linear-gradient(180deg, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.5) 40%, rgba(0, 0, 0, 0.78) 100%);
  color: #fff;

  &.is-locked {
    .sd-progress,
    .sd-danmaku,
    .sd-controls-right,
    .sd-ctrl-btn:first-child {
      opacity: 0.4;
      pointer-events: none;
      cursor: default;
    }
  }
}

.sd-progress-row {
  padding: 0 1px 3px;
}

.sd-progress {
  width: 100%;
  height: 2px;
  margin: 0;
  appearance: none;
  -webkit-appearance: none;
  border: 0;
  outline: none;
  border-radius: 1px;
  background: linear-gradient(
    to right,
    rgba(255, 255, 255, 0.9) 0%,
    rgba(255, 255, 255, 0.9) var(--progress, 0%),
    rgba(255, 255, 255, 0.26) var(--progress, 0%),
    rgba(255, 255, 255, 0.26) 100%
  );
  cursor: pointer;
}

.sd-progress::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #fff;
  cursor: pointer;
}

.sd-controls-main {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 38px;
}

.sd-ctrl-btn,
.sd-ctrl-icon {
  width: 26px;
  height: 26px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: rgba(255, 255, 255, 0.9);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex: 0 0 auto;
}

.sd-ctrl-btn:hover,
.sd-ctrl-icon:hover {
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
}

.sd-ctrl-btn:disabled {
  opacity: 0.35;
  cursor: default;
}

.sd-time {
  font-size: 12px;
  line-height: 18px;
  color: rgba(255, 255, 255, 0.86);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  flex: 0 0 auto;
}

.sd-danmaku {
  flex: 1;
  min-width: 150px;
  max-width: 430px;
  height: 28px;
  margin: 0 auto;
  padding: 0 3px 0 8px;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 6px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.14);
}

.sd-danmaku-icon {
  display: inline-flex;
  align-items: center;
  color: rgba(255, 255, 255, 0.8);
  flex: 0 0 auto;
}

.sd-danmaku input {
  flex: 1;
  min-width: 0;
  height: 100%;
  border: 0;
  outline: none;
  background: transparent;
  color: #fff;
  font-size: 12px;
  font-family: inherit;
}

.sd-danmaku input::placeholder {
  color: rgba(255, 255, 255, 0.55);
}

.sd-send-btn {
  flex: 0 0 auto;
  height: 22px;
  padding: 0 10px;
  border: 0;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.2);
  color: rgba(255, 255, 255, 0.9);
  font-size: 11px;
  cursor: pointer;
  font-family: inherit;
}

.sd-send-btn:hover {
  background: rgba(255, 255, 255, 0.3);
  color: #fff;
}

.sd-controls-right {
  display: flex;
  align-items: center;
  gap: 2px;
  flex: 0 0 auto;
}

.sd-switch-btn {
  height: 26px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: rgba(255, 255, 255, 0.7);
  font-size: 12px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 0 5px;
  cursor: pointer;
  white-space: nowrap;
  font-family: inherit;
}

.sd-switch-btn:hover {
  background: rgba(255, 255, 255, 0.12);
}

.sd-switch-btn .switch-dot {
  width: 22px;
  height: 12px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.25);
  position: relative;
  transition: background 0.15s ease;
}

.sd-switch-btn .switch-dot::after {
  content: '';
  position: absolute;
  left: 2px;
  top: 2px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #fff;
  transition: transform 0.15s ease;
}

.sd-switch-btn.on {
  color: rgba(255, 255, 255, 0.88);
}

.sd-switch-btn.on .switch-dot {
  background: #fe2c55;
}

.sd-switch-btn.on .switch-dot::after {
  transform: translateX(10px);
}

.sd-text-btn {
  height: 26px;
  padding: 0 5px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: rgba(255, 255, 255, 0.72);
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
  font-family: inherit;
}

.sd-text-btn:hover {
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
}

.sd-text-btn.on {
  color: #fff;
}

.sd-speed-wrap {
  position: relative;
}

.sd-speed-menu {
  position: absolute;
  right: 0;
  bottom: 32px;
  min-width: 68px;
  padding: 5px;
  border-radius: 6px;
  background: rgba(28, 29, 36, 0.96);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.sd-speed-option {
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: rgba(255, 255, 255, 0.82);
  font-size: 12px;
  line-height: 26px;
  text-align: left;
  padding: 0 8px;
  cursor: pointer;
  font-family: inherit;
}

.sd-speed-option:hover,
.sd-speed-option.active {
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
}

.sd-sidebar {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: var(--sd-side-width);
  z-index: 12;
  display: flex;
  flex-direction: column;
  background: color-mix(in srgb, var(--color-bg-b0) 94%, transparent);
  color: var(--color-text-t1);
  backdrop-filter: blur(18px);
  border-left: 1px solid var(--color-line-l2);
}

.sd-sidebar-tabs {
  flex: 0 0 auto;
  height: 50px;
  padding: 0 14px;
  display: flex;
  align-items: center;
  gap: clamp(12px, 1.1vw, 26px);
  border-bottom: 1px solid var(--color-line-l1);
  box-sizing: border-box;
}

.sd-tab-btn {
  position: relative;
  height: 100%;
  border: 0;
  padding: 0 2px;
  background: transparent;
  color: var(--color-text-t2);
  font-size: 15px;
  font-family: inherit;
  cursor: pointer;
  white-space: nowrap;
}

.sd-tab-btn:hover {
  color: var(--color-text-t1);
}

.sd-tab-btn.active {
  color: var(--color-text-t1);
  font-weight: 600;
}

.sd-tab-btn.active::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 8px;
  width: 16px;
  height: 2px;
  border-radius: 1px;
  background: #fe2c55;
  transform: translateX(-50%);
}

.sd-tab-close {
  margin-left: auto;
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--color-text-t2);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex: 0 0 auto;
}

.sd-tab-close:hover {
  background: var(--color-fill-hover);
  color: var(--color-text-t1);
}

.sd-series-head {
  flex: 0 0 auto;
  padding: 14px 16px 12px;
}

.sd-series-title-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.sd-pay-badge {
  flex: 0 0 auto;
  font-size: 11px;
  line-height: 17px;
  padding: 1px 5px;
  border-radius: 3px;
  background: #ffdd99;
  color: #6b3d00;
  font-weight: 500;
}

.sd-series-title {
  font-size: 14px;
  line-height: 20px;
  font-weight: 600;
  color: var(--color-text-t1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}

.sd-collect-btn {
  margin-left: auto;
  flex: 0 0 auto;
  height: 28px;
  padding: 0 14px;
  border: 0;
  border-radius: 8px;
  background: #fe2c55;
  color: #fff;
  font-size: 12px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  font-family: inherit;
}

.sd-collect-btn:hover {
  background: #f2244d;
}

.sd-collect-btn.collected {
  background: var(--color-secondary-default);
  color: var(--color-text-t1);
}

.sd-series-sub {
  margin-top: 6px;
  font-size: 12px;
  line-height: 17px;
  color: var(--color-text-t3);
}

.sd-episode-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0 10px 18px;
  box-sizing: border-box;
  scrollbar-width: none;
}

.sd-episode-list::-webkit-scrollbar {
  display: none;
}

.sd-episode-ul {
  list-style: none;
  margin: 0;
  padding: 0;
}

.sd-episode-row {
  width: 100%;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 7px 6px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
  font-family: inherit;
  transition: background 0.15s ease;
}

.sd-episode-row:hover {
  background: var(--color-fill-hover);
}

.sd-episode-row.active {
  background: var(--color-secondary-default);
}

.sd-episode-thumb-wrap {
  position: relative;
  width: clamp(46px, 3.9vw, 68px);
  aspect-ratio: 1;
  flex: 0 0 auto;
  border-radius: 5px;
  overflow: hidden;
  background: var(--color-bg-b2);
}

.sd-episode-thumb {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
}

.sd-duration-badge {
  position: absolute;
  right: 3px;
  bottom: 3px;
  padding: 0 3px;
  border-radius: 2px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 10px;
  line-height: 14px;
}

.sd-playing-mask {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  background: rgba(0, 0, 0, 0.52);
  color: #fff;
  font-size: 10px;
  line-height: 12px;
}

.sd-playing-bars {
  display: inline-flex;
  align-items: flex-end;
  gap: 2px;
  height: 10px;
}

.sd-playing-bars i {
  width: 2px;
  height: 9px;
  background: #fff;
  border-radius: 1px;
}

.sd-playing-bars i:last-child {
  height: 6px;
}

.sd-episode-info {
  flex: 1;
  min-width: 0;
  padding-top: 2px;
}

.sd-episode-title {
  font-size: 14px;
  line-height: 20px;
  color: var(--color-text-t1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sd-episode-like {
  margin-top: 5px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  line-height: 16px;
  color: var(--color-text-t3);
}

.sd-list-loading {
  min-height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: var(--color-text-t3);
}

.sd-list-loading :deep(.loading) {
  margin-top: 8px;
  padding-bottom: 12px;
}

.sd-panel-fill {
  flex: 1;
  min-height: 0;
  height: 0;
  padding: 0;
  overflow: hidden;
}

.sd-panel-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 16px;
  box-sizing: border-box;
}

.sd-panel-empty,
.sd-panel-loading {
  height: 200px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  color: var(--color-text-t3);
}

.sd-ai-card {
  padding: 14px;
  border-radius: 8px;
  background: var(--color-secondary-default);
}

.sd-ai-card-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text-t1);
}

.sd-ai-spark {
  color: #fe2c55;
}

.sd-ai-summary {
  margin: 10px 0 0;
  font-size: 13px;
  line-height: 21px;
  color: var(--color-text-t2);
  white-space: pre-wrap;
  word-break: break-word;
}

.sd-ai-tags {
  margin-top: 12px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.sd-ai-tag {
  padding: 3px 8px;
  border-radius: 4px;
  background: var(--color-secondary-default);
  color: var(--color-text-t3);
  font-size: 11px;
}

.sd-ai-note {
  margin-top: 12px;
  font-size: 11px;
  line-height: 16px;
  color: var(--color-text-t4);
}

.sd-author-card {
  padding: 14px;
  border-radius: 8px;
  background: var(--color-secondary-default);
}

.sd-author-head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.sd-author-avatar {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  overflow: hidden;
  flex: 0 0 auto;
  background: var(--color-bg-b2);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--color-text-t1);
  font-size: 16px;
}

.sd-author-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.sd-author-meta {
  flex: 1;
  min-width: 0;
}

.sd-author-nickname {
  font-size: 14px;
  line-height: 20px;
  font-weight: 600;
  color: var(--color-text-t1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sd-author-stats {
  margin-top: 3px;
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--color-text-t3);
}

.sd-follow-btn {
  flex: 0 0 auto;
  height: 28px;
  padding: 0 14px;
  border: 0;
  border-radius: 4px;
  background: #fe2c55;
  color: #fff;
  font-size: 12px;
  cursor: pointer;
  font-family: inherit;
}

.sd-follow-btn.followed {
  background: var(--color-secondary-default);
  color: var(--color-text-t2);
}

.sd-author-sign {
  margin: 12px 0 0;
  font-size: 12px;
  line-height: 19px;
  color: var(--color-text-t3);
  word-break: break-word;
}

.sd-author-actions {
  margin-top: 14px;
}

.sd-author-home-btn {
  width: 100%;
  height: 34px;
  border: 1px solid var(--color-line-l2);
  border-radius: 6px;
  background: transparent;
  color: var(--color-text-t1);
  font-size: 13px;
  cursor: pointer;
  font-family: inherit;
}

.sd-author-home-btn:hover {
  background: var(--color-fill-hover);
}

.sd-related-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(118px, 1fr));
  gap: 16px 12px;
}

.sd-related-card {
  border: 0;
  padding: 0;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
  min-width: 0;
  font-family: inherit;
}

.sd-related-cover {
  width: 100%;
  aspect-ratio: 2 / 3;
  border-radius: 5px;
  overflow: hidden;
  background: var(--color-bg-b2);
}

.sd-related-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.sd-related-title {
  margin-top: 6px;
  font-size: 13px;
  line-height: 18px;
  color: var(--color-text-t1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sd-related-sub {
  margin-top: 2px;
  font-size: 11px;
  line-height: 15px;
  color: var(--color-text-t3);
}

.sd-loading,
.sd-error {
  position: absolute;
  inset: 0;
  z-index: 15;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  background: var(--color-bg-b0);
  color: var(--color-text-t3);
  font-size: 14px;
}

.sd-error {
  align-items: stretch;
  justify-content: stretch;
  gap: 0;
}

.sd-toast {
  position: absolute;
  left: 50%;
  bottom: 90px;
  transform: translateX(-50%);
  z-index: 30;
  padding: 8px 16px;
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.78);
  color: #fff;
  font-size: 13px;
  white-space: nowrap;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.15s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

@media (max-width: 1200px) {
  .sd-page { --sd-side-width: 340px; }
  .sd-actions { right: calc(var(--sd-side-width) + 8px); }
  .sd-send-btn,
  .sd-text-btn:first-of-type {
    display: none;
  }
}

@media (max-width: 900px) {
  .sd-page {
    --sd-side-width: 320px;
    height: 100vh;
  }
  .sd-search { width: 190px; }
  .sd-actions { display: none; }
}
</style>
