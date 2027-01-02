<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import apis from '@/api/apis'
import type { IAwemeInfo } from '@/api/types/common/aweme'
import ChannelTabs, { type ChannelTabItem } from '@/views/channel/components/ChannelTabs.vue'
import SidebarModalPlayer from '@/views/player/SidebarModalPlayer.vue'
import { Loading } from '@/components/base'
import ErrorPage from '@/components/base/error-page/ErrorPage.vue'
import { formatCount, pickUrl } from '@/utils/channelFormat'
import { useSidebarStore } from '@/stores/sidebar'
import { videosCtrolStore } from '@/stores/videosControl'
import { toMediaProxyUrl } from '@/utils/mediaProxy'
import { isPaidLockedAweme } from '@/utils/seriesPaid'

interface SeriesCard {
  id: string
  awemeId: string
  name: string
  cover: string
  desc: string
  statusDesc: string
  totalEpisode: number
  playVv: number
  collectVv: number
  playCount: string
  collectCount: string
  authorName: string
  authorAvatar: string
  tags: string[]
  displayTag: string
  raw: any
}

interface SeriesVideoCache {
  previewUrl: string
  videos: IAwemeInfo[]
  cursor: number
  hasMore: boolean
  loadingMore: boolean
}

const router = useRouter()
const route = useRoute()
const sidebarStore = useSidebarStore()
const control = videosCtrolStore()

const tabs: ChannelTabItem[] = [
  { label: '推荐', value: 'recommend' },
  { label: '热榜', value: 'hot' },
  { label: '榜单', value: 'rank' },
  { label: '爱情', value: '爱情' },
  { label: '剧情', value: '剧情' },
  { label: '反转', value: '反转' },
  { label: '亲情', value: '亲情' },
  { label: '玄幻', value: '玄幻' },
  { label: '奇幻', value: '奇幻' },
  { label: '古装', value: '古装' },
  { label: '悬疑', value: '悬疑' },
  { label: '友情', value: '友情' },
  { label: '喜剧', value: '喜剧' },
  { label: '青春', value: '青春' },
  { label: '科幻', value: '科幻' },
  { label: '仙侠', value: '仙侠' },
  { label: '其他', value: '其他' }
]

const activeTab = ref<string>('recommend')
const loading = ref(true)
const loadingMore = ref(false)
const errorMsg = ref('')
const seriesList = ref<SeriesCard[]>([])
const offset = ref(0)
const hasMore = ref(true)
const PAGE_SIZE = 24
let scrollEl: HTMLElement | null = null

const hoveredCard = ref<SeriesCard | null>(null)
const hoverPreviewStyle = ref<Record<string, string>>({})
const hoverPreviewUrl = ref('')
let hoverShowTimer: ReturnType<typeof setTimeout> | null = null
let hoverHideTimer: ReturnType<typeof setTimeout> | null = null

const seriesVideoCache = new Map<string, SeriesVideoCache>()
const modalSeriesId = ref('')
const modalVideoList = ref<IAwemeInfo[]>([])
const showModalPlayer = computed(() => Boolean(route.query.modal_id))
let modalOpening = false

const categoryAlias: Record<string, string[]> = {
  爱情: ['爱情', '甜宠', '恋爱', '暗恋', '心动'],
  剧情: ['剧情', '恩怨斗争', '都市', '家庭', '逆袭', '乡村'],
  反转: ['反转', '逆袭', '打脸'],
  亲情: ['亲情', '家庭', '父母', '萌宝', '母女', '父子'],
  玄幻: ['玄幻', '修仙', '神话', '种田经营', '爽感'],
  奇幻: ['奇幻', '穿越', '系统', '重生'],
  古装: ['古装', '宫廷', '古代', '王爷', '王妃', '将军'],
  悬疑: ['悬疑', '罪案', '惊悚', '推理'],
  友情: ['友情', '兄弟', '闺蜜'],
  喜剧: ['喜剧', '搞笑', '沙雕'],
  青春: ['青春', '校园', '学生'],
  科幻: ['科幻', '末世', '未来'],
  仙侠: ['仙侠', '修仙', '剑仙', '仙界']
}

function parseCompassTags(raw: string) {
  const names: string[] = []
  if (!raw || typeof raw !== 'string') return names
  try {
    const extra = JSON.parse(raw)
    const tagMap = extra?.compass_playlet_tag
    const primary: string[] = []
    if (tagMap && typeof tagMap === 'object') {
      Object.keys(tagMap)
        .sort()
        .forEach((key) => {
          const arr = tagMap[key]
          if (!Array.isArray(arr)) return
          arr.forEach((tag: any) => {
            const name = tag?.name
            if (!name) return
            if (!names.includes(name)) names.push(name)
            const g = String(key).slice(-1)
            if (g === '3' || tag?.primary_id) {
              if (!primary.includes(name)) primary.push(name)
            }
          })
        })
    }
    extra.__primaryNames = primary
    return names
  } catch {
    return names
  }
}

function parsePrimaryTag(raw: string) {
  if (!raw || typeof raw !== 'string') return ''
  try {
    const extra = JSON.parse(raw)
    const group3 = extra?.compass_playlet_tag?.['1003']
    if (Array.isArray(group3) && group3[0]?.name) return String(group3[0].name)
    const firstKey = Object.keys(extra?.compass_playlet_tag || {})[0]
    if (firstKey) {
      const arr = extra.compass_playlet_tag[firstKey]
      if (Array.isArray(arr) && arr[0]?.name) return String(arr[0].name)
    }
  } catch {
    // ignore invalid extra
  }
  return ''
}

function normalizeCard(card: any): SeriesCard {
  const s = card?.series || card || {}
  const stats = s.stats || {}
  const author = s.author || {}
  const tags: string[] = []
  const pushTags = (arr: any) => {
    if (!Array.isArray(arr)) return
    arr.forEach((t) => {
      const name = typeof t === 'string' ? t : t?.name
      if (name && !tags.includes(name)) tags.push(name)
    })
  }
  const compassTags = parseCompassTags(s.extra || '')
  compassTags.forEach((t) => {
    if (!tags.includes(t)) tags.push(t)
  })
  pushTags(s.series_content_types_new)
  pushTags(s.series_content_types)

  const primaryTag = parsePrimaryTag(s.extra || '')
  const totalEpisode = Number(stats.total_episode || stats.updated_to_episode || 0)
  const playVv = Number(stats.play_vv || 0)
  const collectVv = Number(stats.collect_vv || 0)
  return {
    id: String(s.series_id || ''),
    awemeId: String(card?.aweme_id || ''),
    name: s.series_name || '精彩短剧',
    cover: pickUrl(s.cover_url) || pickUrl(s.horizontal_cover_url),
    desc: s.desc || '',
    statusDesc: s.status?.status_desc || (totalEpisode ? `${totalEpisode}集` : ''),
    totalEpisode,
    playVv,
    collectVv,
    playCount: formatCount(playVv),
    collectCount: formatCount(collectVv),
    authorName: author.nickname || '',
    authorAvatar: pickUrl(author.avatar_thumb),
    tags,
    displayTag: primaryTag || tags.find((t) => t !== '其他') || '剧情',
    raw: s
  }
}

function matchesCategory(card: SeriesCard, tab: string) {
  const text = `${card.name} ${card.desc} ${card.tags.join(' ')}`
  const aliases = categoryAlias[tab]
  if (aliases) return aliases.some((k) => text.includes(k) || card.tags.includes(k))
  if (tab === '其他') {
    const known = Object.values(categoryAlias).flat()
    return !known.some((k) => text.includes(k) || card.tags.includes(k))
  }
  return true
}

const filteredList = computed(() => {
  const tab = activeTab.value
  let list = seriesList.value.filter((item) => matchesCategory(item, tab))
  if (tab === 'hot') {
    list = [...seriesList.value].sort((a, b) => b.playVv - a.playVv)
  } else if (tab === 'rank') {
    list = [...seriesList.value].sort((a, b) => b.collectVv - a.collectVv)
  }
  return list
})

let feedRequestSeq = 0

async function loadPage(reset = false) {
  if (!reset && (loadingMore.value || !hasMore.value)) return
  const seq = ++feedRequestSeq
  loadingMore.value = true
  try {
    const currentOffset = reset ? 0 : offset.value
    const res: any = await apis.getSeriesCardFeed(currentOffset, PAGE_SIZE)
    if (seq !== feedRequestSeq) return
    const cards = res?.card_list || []
    const normalized = (Array.isArray(cards) ? cards : [])
      .map(normalizeCard)
      .filter((c: SeriesCard) => c.id && c.cover)
    if (reset) {
      seriesList.value = normalized
      offset.value = normalized.length
    } else {
      const existing = new Set(seriesList.value.map((s) => s.id))
      const add = normalized.filter((c) => !existing.has(c.id))
      seriesList.value = [...seriesList.value, ...add]
      offset.value = currentOffset + normalized.length
    }
    hasMore.value = !!res?.has_more && normalized.length > 0
  } finally {
    if (seq === feedRequestSeq) loadingMore.value = false
  }
}

function unwrap(res: any) {
  if (!res) return {}
  return res?.data && typeof res.data === 'object' && !res?.aweme_list && !res?.series_info
    ? res.data
    : res
}

function getVideoPlayUrl(item: any) {
  const video = item?.video || {}
  const raw =
    pickUrl(video.play_addr_h264) ||
    pickUrl(video.play_addr) ||
    pickUrl(video.play_addr_lowbr) ||
    pickUrl(video.download_addr) ||
    ''
  return toMediaProxyUrl(raw)
}

async function ensureSeriesVideos(seriesId: string): Promise<SeriesVideoCache> {
  const cached = seriesVideoCache.get(seriesId)
  if (cached) return cached
  const res: any = await apis.getSeriesAweme(seriesId, 0, 20, {
    pull_type: 2,
    source: 'playlet_homepage_hot'
  })
  const data = unwrap(res)
  const videos: IAwemeInfo[] = Array.isArray(data?.aweme_list)
    ? data.aweme_list
    : []
  const previewableVideo = videos.find((item) => !isPaidLockedAweme(item))
  const entry: SeriesVideoCache = {
    previewUrl: previewableVideo ? getVideoPlayUrl(previewableVideo) : '',
    videos,
    cursor: Number(data?.max_cursor ?? videos.length),
    hasMore: !!data?.has_more && videos.length > 0,
    loadingMore: false
  }
  seriesVideoCache.set(seriesId, entry)
  return entry
}

function clearHoverTimer() {
  if (hoverShowTimer) {
    clearTimeout(hoverShowTimer)
    hoverShowTimer = null
  }
  if (hoverHideTimer) {
    clearTimeout(hoverHideTimer)
    hoverHideTimer = null
  }
}

function computePreviewStyle(target: HTMLElement) {
  const rect = target.getBoundingClientRect()
  const width = Math.round(rect.width)
  const height = Math.round(rect.height)
  let left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))
  let top = rect.top
  if (top + height > window.innerHeight - 8) {
    top = Math.max(8, window.innerHeight - height - 8)
  }
  return {
    top: `${Math.round(top)}px`,
    left: `${Math.round(left)}px`,
    width: `${width}px`,
    height: `${height}px`
  }
}

function showCardPreview(card: SeriesCard, event: MouseEvent) {
  clearHoverTimer()
  const target = event.currentTarget as HTMLElement | null
  if (!target) return
  hoverShowTimer = setTimeout(() => {
    hoverPreviewStyle.value = computePreviewStyle(target)
    const cached = seriesVideoCache.get(card.id)
    hoverPreviewUrl.value = cached?.previewUrl || ''
    hoveredCard.value = card
    if (!cached?.previewUrl) {
      ensureSeriesVideos(card.id)
        .then((entry) => {
          if (hoveredCard.value?.id === card.id && entry.previewUrl) {
            hoverPreviewUrl.value = entry.previewUrl
          }
        })
        .catch(() => {})
    }
  }, 120)
}

function scheduleHidePreview() {
  if (hoverShowTimer) {
    clearTimeout(hoverShowTimer)
    hoverShowTimer = null
  }
  if (hoverHideTimer) clearTimeout(hoverHideTimer)
  hoverHideTimer = setTimeout(() => {
    hoveredCard.value = null
    hoverPreviewUrl.value = ''
  }, 140)
}

function cancelHoverHide() {
  if (hoverHideTimer) {
    clearTimeout(hoverHideTimer)
    hoverHideTimer = null
  }
}

function hidePreviewNow() {
  clearHoverTimer()
  hoveredCard.value = null
  hoverPreviewUrl.value = ''
}

function onPreviewWheel(event: WheelEvent) {
  hidePreviewNow()
  scrollEl?.scrollBy({ top: event.deltaY, left: event.deltaX })
}

const hoverVideoRef = ref<HTMLVideoElement | null>(null)
function playHoverVideo() {
  const video = hoverVideoRef.value
  if (!video) return
  video.muted = true
  const p = video.play()
  if (p && typeof p.catch === 'function') p.catch(() => {})
}

async function openWatchModal(card: SeriesCard) {
  if (modalOpening) return
  modalOpening = true
  hidePreviewNow()
  try {
    const [entry, detailRes] = await Promise.all([
      ensureSeriesVideos(card.id),
      apis.getSeriesDetail(card.id).catch(() => null)
    ])
    if (!entry.videos.length) return
    const detailData = unwrap(detailRes)
    const firstVideo = entry.videos[0] as any
    const seriesInfo =
      (detailData as any)?.series_info || firstVideo?.series_info || card.raw
    const cardVideo = card.awemeId
      ? entry.videos.find((item) => item.aweme_id === card.awemeId)
      : undefined
    const targetId =
      cardVideo && !isPaidLockedAweme(cardVideo)
        ? cardVideo.aweme_id
        : (entry.videos.find((item) => !isPaidLockedAweme(item))?.aweme_id ||
          firstVideo?.aweme_id ||
          '')
    if (!targetId) return
    modalSeriesId.value = card.id
    modalVideoList.value = [...entry.videos]
    sidebarStore.setSeriesSidebar({
      seriesInfo,
      videos: entry.videos,
      cursor: entry.cursor,
      hasMore: entry.hasMore
    })
    sidebarStore.setActiveTab('drama')
    await router.push({
      path: '/series',
      query: { ...route.query, modal_id: targetId }
    })
  } catch (error) {
    console.error('打开短剧播放弹框失败:', error)
  } finally {
    modalOpening = false
  }
}

async function handleModalLoadMore() {
  if (!modalSeriesId.value) return
  await sidebarStore.loadMoreSeriesVideos()
  if (sidebarStore.dramaVideoList.length) {
    modalVideoList.value = [...sidebarStore.dramaVideoList]
  }
}

function handleModalClose() {
  hidePreviewNow()
  sidebarStore.clearSeriesSidebar()
  modalSeriesId.value = ''
  modalVideoList.value = []
}

watch(
  () => sidebarStore.dramaVideoList,
  (list) => {
    if (modalSeriesId.value && showModalPlayer.value && list.length) {
      modalVideoList.value = [...list]
    }
  }
)

watch(
  () => route.query.modal_id,
  () => {
    if (!showModalPlayer.value) {
      sidebarStore.clearSeriesSidebar()
      modalSeriesId.value = ''
      modalVideoList.value = []
      return
    }
    if (modalSeriesId.value && sidebarStore.dramaVideoList.length) {
      modalVideoList.value = [...sidebarStore.dramaVideoList]
    }
  }
)

function onSeriesScroll(e: Event) {
  const el = e.target as HTMLElement
  scrollEl = el
  hidePreviewNow()
  if (el.scrollHeight - el.scrollTop - el.clientHeight < 260) {
    loadPage(false).catch(() => {})
  }
}

async function handleTabChange() {
  let guard = 0
  while (filteredList.value.length < 8 && hasMore.value && guard < 4) {
    guard += 1
    await loadPage(false).catch(() => {})
  }
}

let initRunSeq = 0

async function init() {
  const runSeq = ++initRunSeq
  loading.value = true
  errorMsg.value = ''
  try {
    await loadPage(true)
    if (runSeq !== initRunSeq) return
    await handleTabChange()
    if (runSeq !== initRunSeq) return
    if (!seriesList.value.length) errorMsg.value = '暂时没有获取到短剧内容，请稍后重试'
  } catch (e: any) {
    if (runSeq !== initRunSeq) return
    errorMsg.value = e?.message || '短剧加载失败，请稍后重试'
  } finally {
    if (runSeq === initRunSeq) loading.value = false
  }
}

watch(activeTab, () => {
  handleTabChange()
  nextTick(() => {
    if (scrollEl) scrollEl.scrollTop = 0
  })
})

onMounted(init)

watch(
  () => control.refreshVersion,
  (newVal, oldVal) => {
    if (oldVal !== undefined) {
      hidePreviewNow()
      if (scrollEl) scrollEl.scrollTop = 0
      init()
    }
  }
)

onBeforeUnmount(() => {
  clearHoverTimer()
})
</script>

<template>
  <div class="series-page">
    <div class="series-top-tabs">
      <ChannelTabs v-model="activeTab" :tabs="tabs" @change="handleTabChange" />
    </div>

    <div class="series-scroll" @scroll="onSeriesScroll">
      <div v-if="loading" class="series-loading">
        <Loading :show="true" :isShowText="true" :center="true" />
      </div>

      <template v-else-if="!errorMsg">
        <div v-if="filteredList.length" class="series-grid">
          <button
            v-for="card in filteredList"
            :key="card.id"
            type="button"
            class="series-card"
            @mouseenter="showCardPreview(card, $event)"
            @mouseleave="scheduleHidePreview"
            @click="openWatchModal(card)"
          >
            <div class="series-cover-wrap">
              <img class="series-cover" :src="card.cover" :alt="card.name" loading="lazy" />
              <div class="series-cover-shade"></div>
              <span v-if="card.playCount" class="series-play-count">
                <svg viewBox="0 0 16 16" width="11" height="11" fill="currentColor">
                  <path d="M5 3.2v9.6L12.5 8 5 3.2z" />
                </svg>
                {{ card.playCount }}
              </span>
            </div>
            <div class="series-card-info">
              <div class="series-card-title">{{ card.name }}</div>
              <div class="series-card-meta">
                <span class="series-tag">{{ card.displayTag }}</span>
                <template v-if="card.statusDesc">
                  <span class="meta-dot">·</span>
                  <span>{{ card.statusDesc.replace(/全$/, '') }}</span>
                </template>
              </div>
            </div>
          </button>
        </div>
        <div v-else class="series-empty">
          <span>该分类暂时没有短剧</span>
          <button type="button" @click="activeTab = 'recommend'">返回推荐</button>
        </div>

        <div class="series-load-footer">
          <Loading :show="loadingMore" />
        </div>
      </template>

      <div v-else class="series-error">
        <ErrorPage
          :show="false"
          variant="inline"
          image="serverError-image"
          title="加载失败"
          description="请稍后重试"
          :showRetry="true"
          retryText="重新加载"
          @retry="init"
        />
      </div>
    </div>

    <Teleport to="body">
      <div
        v-if="hoveredCard"
        class="series-hover-preview"
        :style="hoverPreviewStyle"
        @mouseenter="cancelHoverHide"
        @mouseleave="scheduleHidePreview"
        @wheel.prevent="onPreviewWheel"
        @click="openWatchModal(hoveredCard)"
      >
        <div class="series-preview-media">
          <video
            v-if="hoverPreviewUrl"
            ref="hoverVideoRef"
            :key="`preview-${hoveredCard.id}-${hoverPreviewUrl}`"
            class="series-preview-video"
            :src="hoverPreviewUrl"
            :poster="hoveredCard.cover"
            autoplay
            muted
            loop
            playsinline
            preload="auto"
            @loadeddata="playHoverVideo"
            @canplay="playHoverVideo"
          ></video>
          <img
            v-else
            class="series-preview-poster"
            :src="hoveredCard.cover"
            :alt="hoveredCard.name"
          />
        </div>
        <div class="series-preview-body">
          <div class="series-preview-title">{{ hoveredCard.name }}</div>
          <div class="series-preview-meta">
            <span>{{ hoveredCard.displayTag }}</span>
            <template v-if="hoveredCard.statusDesc">
              <span class="dot">·</span>
              <span>{{ hoveredCard.statusDesc }}</span>
            </template>
          </div>
          <button
            type="button"
            class="series-preview-watch"
            @click.stop="openWatchModal(hoveredCard)"
          >
            去观看
          </button>
        </div>
      </div>
    </Teleport>

    <SidebarModalPlayer
      v-if="showModalPlayer && modalVideoList.length"
      :videoList="modalVideoList"
      :seriesMode="true"
      @close="handleModalClose"
      @loadMore="handleModalLoadMore"
    />
  </div>
</template>

<style scoped>
.series-page {
  position: relative;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: var(--color-text-t1);
  background: var(--color-bg-b0);
}

.series-top-tabs {
  flex: 0 0 auto;
  padding: 0 16px;
}

.series-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 16px 16px 30px;
  box-sizing: border-box;
  scrollbar-gutter: stable;
}

.series-loading {
  height: 60vh;
  display: flex;
  align-items: center;
  justify-content: center;
}

.series-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 22px 18px;
}

.series-card {
  border: 0;
  padding: 0;
  background: var(--color-bg-b1-white);
  color: var(--color-text-t1);
  text-align: left;
  cursor: pointer;
  min-width: 0;
  font-family: inherit;
  display: flex;
  flex-direction: column;
  border-radius: 10px;
  overflow: hidden;
}

.series-cover-wrap {
  position: relative;
  width: 100%;
  aspect-ratio: 1 / 1.42;
  border-radius: 0;
  overflow: hidden;
  background: var(--color-bg-b2);
}

.series-cover {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.25s ease;
}

.series-card:hover .series-cover {
  transform: scale(1.035);
}

.series-cover-shade {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 26%;
  background: linear-gradient(180deg, transparent, rgba(0, 0, 0, 0.45));
  pointer-events: none;
}

.series-play-count {
  position: absolute;
  left: 12px;
  bottom: 10px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: clamp(13px, calc(0.714286vw + 2.5px), 17px);
  font-weight: 600;
  line-height: 1.25;
  color: #fff;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.6);
}

.series-play-count svg {
  width: 1em;
  height: 1em;
  flex: 0 0 auto;
}

.series-hover-mask {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.24);
  opacity: 0;
  transition: opacity 0.18s ease;
}

.series-card:hover .series-hover-mask {
  opacity: 1;
}

.series-play-icon {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.55);
  background: rgba(0, 0, 0, 0.52);
  color: #fff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding-left: 2px;
  box-sizing: border-box;
}

.series-card-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  padding: clamp(12px, calc(0.714286vw + 4px), 18px) 16px 16px;
  box-sizing: border-box;
  background: var(--color-bg-b1-white);
}

.series-card-title {
  margin-top: 0;
  font-size: clamp(14px, calc(0.535714vw + 7px), 18px);
  line-height: 1.35;
  font-weight: 500;
  color: var(--color-text-t1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.series-card-meta {
  margin-top: 6px;
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: clamp(11px, calc(0.357143vw + 6px), 13px);
  line-height: 1.45;
  color: var(--color-text-t3);
  overflow: hidden;
  white-space: nowrap;
}

.series-tag {
  max-width: 120px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.series-load-footer {
  min-height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding-top: 8px;
}

.series-load-footer :deep(.loading) {
  margin-top: 0;
  padding-bottom: 16px;
}

.series-empty,
.series-error {
  height: 55vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: var(--color-text-t3);
  font-size: 14px;
}

.series-error {
  height: auto;
  min-height: 55vh;
}

.series-empty button {
  border: 1px solid var(--color-line-l2);
  background: var(--color-secondary-default);
  color: var(--color-text-t1);
  border-radius: 6px;
  padding: 7px 16px;
  font-size: 13px;
  cursor: pointer;
  font-family: inherit;
}

/* 短剧卡片悬浮预览 */
.series-hover-preview {
  position: fixed;
  z-index: 1200;
  display: flex;
  flex-direction: column;
  background: var(--color-bg-b1-white);
  border-radius: 10px;
  overflow: hidden;
  box-shadow: 0 10px 36px rgba(0, 0, 0, 0.3);
  cursor: pointer;
}

.series-preview-media {
  width: 100%;
  flex: 0 0 auto;
  aspect-ratio: 1 / 1;
  background: #000;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.series-preview-video,
.series-preview-poster {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: contain;
  background: #000;
}

.series-preview-body {
  flex: 1;
  min-height: 0;
  padding: 10px 12px 12px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  background: var(--color-bg-b1-white);
  overflow: hidden;
}

.series-preview-title {
  font-size: clamp(12px, calc(0.446429vw + 5.94px), 17px);
  line-height: 1.4;
  font-weight: 600;
  color: var(--color-text-t1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.series-preview-meta {
  margin-top: 3px;
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: clamp(10px, calc(0.267857vw + 5.56px), 12px);
  line-height: 1.5;
  color: var(--color-text-t3);
  overflow: hidden;
  white-space: nowrap;
}

.series-preview-watch {
  margin-top: auto;
  width: 100%;
  height: clamp(34px, calc(1.25vw + 15px), 46px);
  border: 0;
  border-radius: 7px;
  background: #fe2c55;
  color: #fff;
  font-size: clamp(12px, calc(0.267857vw + 8.56px), 15px);
  font-weight: 500;
  line-height: clamp(34px, calc(1.25vw + 15px), 46px);
  cursor: pointer;
  font-family: inherit;
}

.series-preview-watch:hover {
  background: #f2244d;
}

@media (max-width: 1100px) {
  .series-top-tabs { padding: 0 20px; }
  .series-scroll { padding: 16px 20px 28px; }
  .series-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}

@media (max-width: 700px) {
  .series-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
