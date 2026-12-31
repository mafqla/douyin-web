<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import apis from '@/api/apis'
import ChannelTabs, { type ChannelTabItem } from '@/components/channel/ChannelTabs.vue'
import LivePreviewPlayer from '@/components/video-player/live-preview-player.vue'
import { formatCount, getStreamUrls, pickUrl } from '@/utils/channel-format'

interface LiveRoomItem {
  id: string
  webRid: string
  title: string
  cover: string
  viewer: string
  ownerName: string
  ownerAvatar: string
  secUid: string
  streams: string[]
  raw: any
}

interface PartitionMeta {
  partition: string
  partitionType: string
  reqFrom: string
  count: number
}

const route = useRoute()
const router = useRouter()

const loading = ref(true)
const loadingMore = ref(false)
const loadingMoreTab = ref(false)
const rooms = ref<LiveRoomItem[]>([])
const moreRooms = ref<LiveRoomItem[]>([])
const followList = ref<LiveRoomItem[]>([])
const mainIndex = ref(0)
const activeTab = ref('all')
const moreTab = ref('all')
const contentRef = ref<HTMLElement | null>(null)
const hoveredSideId = ref<string | null>(null)
const hoveredMoreId = ref<string | null>(null)
const hoveredCategoryId = ref<string | null>(null)

function isFollowedRoom(item: LiveRoomItem | null) {
  if (!item) return false
  return followList.value.some((f) => f.id === item.id)
}

const topTabConfig = [
  { label: '全部', value: 'all' },
  { label: '聊天', value: '101' },
  { label: '音乐', value: '102' },
  { label: '游戏', value: '103' },
  { label: '二次元', value: '104' },
  { label: '舞蹈', value: '105' },
  { label: '文化', value: '106' },
  { label: '生活', value: '107' },
  { label: '运动', value: '108' }
]
const topTabs: ChannelTabItem[] = topTabConfig.map(({ label, value }) => ({ label, value }))

const moreTabConfig: Array<{
  label: string
  value: string
  partition?: string
  partitionType?: string
  reqFrom?: string
  count?: number
}> = [
  { label: '全部', value: 'all' },
  { label: '舞蹈', value: 'dance', partition: '105', partitionType: '4', reqFrom: '1', count: 20 },
  { label: '音乐', value: 'music', partition: '102', partitionType: '4', reqFrom: '1', count: 20 },
  { label: '王者荣耀', value: 'wzry', partition: '1010045', partitionType: '1', reqFrom: '1', count: 20 },
  { label: '和平精英', value: 'hpjy', partition: '1010032', partitionType: '1', reqFrom: '1', count: 20 },
  { label: '无畏契约', value: 'valorant', partition: '1010017', partitionType: '1', reqFrom: '1', count: 20 },
  { label: 'CSGO', value: 'csgo', partition: '1010003', partitionType: '1', reqFrom: '1', count: 20 },
  { label: '三角洲行动', value: 'delta', partition: '1011032', partitionType: '1', reqFrom: '1', count: 20 }
]
const moreTabs: ChannelTabItem[] = moreTabConfig.map(({ label, value }) => ({ label, value }))

// 顶部 tab 对应真实抖音分类页 /categorynew/4_101~4_108
const categoryCid = computed(() => (route.name === 'live-category' ? String(route.params.cid || '') : ''))
const categoryPartition = computed(() => {
  const matched = categoryCid.value.match(/^4_(\d+)$/)
  return matched ? matched[1] : ''
})
const isCategoryPage = computed(() => !!categoryPartition.value)
const categoryMeta = computed<PartitionMeta>(() => ({
  partition: categoryPartition.value,
  partitionType: '4',
  reqFrom: '2',
  count: 15
}))

let feedMaxTime = '0'
let feedHasMore = true
let categoryOffset = 0
let categoryHasMore = false
let moreOffset = 0
let moreHasMore = false
let moreMeta: PartitionMeta | null = null
let requestSeq = 0
let fillSeq = 0

function mapRoom(item: any): LiveRoomItem | null {
  if (!item) return null
  let room = item.UserLiveRecord?.room_data || item.room || item.data || item
  if (Array.isArray(room)) room = room[0]
  if (!room || !room.owner) return null
  const owner = room.owner || {}
  const streams = getStreamUrls(room.stream_url || room.additional_stream_url)
  const id = String(room.id_str || room.room_id_str || owner.room_id_str || room.id || room.room_id || '')
  if (!id) return null
  const viewer =
    room.user_count_str ||
    room.stats?.user_count_str ||
    room.stats?.total_user_str ||
    formatCount(room.user_count || room.stats?.total_user) ||
    ''
  return {
    id,
    webRid: String(
      item.web_rid ||
        item.user_info?.web_rid ||
        room.web_rid ||
        owner.web_rid ||
        owner.short_id ||
        ''
    ),
    title: room.title || '精彩直播',
    cover: pickUrl(room.cover) || pickUrl(owner.avatar_thumb),
    viewer,
    ownerName: owner.nickname || '',
    ownerAvatar: pickUrl(owner.avatar_thumb),
    secUid: owner.sec_uid || '',
    streams,
    raw: room
  }
}

function dedupeRooms(list: LiveRoomItem[]) {
  const seen = new Set<string>()
  return list.filter((item) => {
    if (!item || !item.id || seen.has(item.id)) return false
    seen.add(item.id)
    return true
  })
}

function mapRoomList(raw: any[]): LiveRoomItem[] {
  return dedupeRooms(
    (Array.isArray(raw) ? raw : [])
      .map(mapRoom)
      .filter((it: LiveRoomItem | null): it is LiveRoomItem => !!it)
  )
}

function appendUnique(target: LiveRoomItem[], incoming: LiveRoomItem[]) {
  const seen = new Set(target.map((it) => it.id))
  for (const item of incoming) {
    if (!item || seen.has(item.id)) continue
    seen.add(item.id)
    target.push(item)
  }
}

const mainRoom = computed(() => rooms.value[mainIndex.value] || rooms.value[0] || null)
const sideRooms = computed(() => rooms.value.slice(1, 4))
// 首页顶部 hero + 3 张侧卡已占用前 4 个房间，“更多直播”网格必须排除它们，避免重复子项
const heroRoomIds = computed(() => new Set(rooms.value.slice(0, 4).map((r) => r.id)))
const homeMoreRooms = computed(() => rooms.value.filter((r) => !heroRoomIds.value.has(r.id)))
const displayedGridRooms = computed(() => {
  if (isCategoryPage.value) return rooms.value
  if (moreTab.value === 'all') return homeMoreRooms.value
  return moreRooms.value
})
const moreTabMeta = computed(() => moreTabConfig.find((t) => t.value === moreTab.value) || moreTabConfig[0])

function openRoom(room: LiveRoomItem | null) {
  if (!room) return
  const resolved = router.resolve({
    path: `/live/${room.id}`,
    query: room.webRid ? { web_rid: room.webRid } : undefined
  })
  window.open(resolved.href, '_blank', 'noopener,noreferrer')
}

// hero 播放器内的暂停/刷新/静音等控件点击只交给播放器本身，不触发进入直播间
function handleHeroClick(event: MouseEvent) {
  const target = event.target as HTMLElement | null
  if (target?.closest('.xgplayer-controls, .xgplayer-controls *, button, a, input, [role="button"]')) {
    return
  }
  openRoom(mainRoom.value)
}

function pickMain(room: LiveRoomItem, index: number) {
  mainIndex.value = rooms.value.findIndex((r) => r.id === room.id)
  if (mainIndex.value < 0) mainIndex.value = index
}

function switchTopTab(value: string | number) {
  const val = String(value)
  if (val === 'all') {
    if (route.name !== 'live') router.push('/live')
    return
  }
  router.push(`/categorynew/4_${val}`)
}

async function fetchPartitionPage(meta: PartitionMeta, offset: number) {
  const res: any = await apis.getLivePartitionRooms({
    partition: meta.partition,
    partition_type: meta.partitionType,
    req_from: meta.reqFrom,
    count: meta.count,
    offset
  })
  const body = res?.data || {}
  const raw = Array.isArray(body.data) ? body.data : []
  const mapped = mapRoomList(raw)
  const nextOffset = Number(body.offset ?? (offset + (raw.length || meta.count))) || offset + meta.count
  return {
    mapped,
    nextOffset,
    hasMore: raw.length >= meta.count && nextOffset > offset
  }
}

async function fetchFeedFirst() {
  const seq = ++requestSeq
  loading.value = true
  loadingMore.value = false
  moreTab.value = 'all'
  moreMeta = null
  moreOffset = 0
  moreHasMore = false
  feedMaxTime = '0'
  feedHasMore = true
  try {
    const [feedRes, followRes] = await Promise.allSettled([
      apis.getLiveFeed({ custom_count: 20 }),
      apis.getFollowLiveFeed('aweme_pc_follow_top')
    ])
    if (seq !== requestSeq) return
    if (feedRes.status === 'fulfilled') {
      const res: any = feedRes.value
      const rawList = Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.data?.data)
          ? res.data.data
          : []
      rooms.value = mapRoomList(rawList)
      moreRooms.value = [...rooms.value]
      const extra = res?.extra || res?.data?.extra || {}
      feedMaxTime = String(extra.max_time || '0')
      feedHasMore = extra.has_more !== false && rooms.value.length > 0
    } else {
      rooms.value = []
      moreRooms.value = []
      feedHasMore = false
    }
    if (followRes.status === 'fulfilled') {
      const res: any = followRes.value
      const rawList = res?.data?.data || res?.data || []
      followList.value = mapRoomList(Array.isArray(rawList) ? rawList : [])
    }
  } finally {
    if (seq === requestSeq) loading.value = false
  }
}

async function loadCategoryFirst() {
  const seq = ++requestSeq
  loading.value = true
  loadingMore.value = false
  categoryOffset = 0
  categoryHasMore = false
  try {
    const page = await fetchPartitionPage(categoryMeta.value, 0)
    if (seq !== requestSeq) return
    rooms.value = page.mapped
    categoryOffset = page.nextOffset
    categoryHasMore = page.hasMore
  } catch {
    if (seq !== requestSeq) return
    rooms.value = []
  } finally {
    if (seq === requestSeq) loading.value = false
  }
}

async function loadFeedMore() {
  if (loading.value || loadingMore.value || !feedHasMore) return
  loadingMore.value = true
  try {
    const res: any = await apis.getLiveFeed({ custom_count: 20, maxtime: feedMaxTime || '0' })
    const rawList = Array.isArray(res?.data)
      ? res.data
      : Array.isArray(res?.data?.data)
        ? res.data.data
        : []
    const incoming = mapRoomList(rawList)
    appendUnique(rooms.value, incoming)
    appendUnique(moreRooms.value, incoming)
    const extra = res?.extra || res?.data?.extra || {}
    feedMaxTime = String(extra.max_time || feedMaxTime || '0')
    feedHasMore = extra.has_more !== false && incoming.length > 0
  } finally {
    loadingMore.value = false
  }
}

async function loadCategoryMore() {
  if (loading.value || loadingMore.value || !categoryHasMore) return
  loadingMore.value = true
  try {
    const page = await fetchPartitionPage(categoryMeta.value, categoryOffset)
    appendUnique(rooms.value, page.mapped)
    categoryOffset = page.nextOffset
    categoryHasMore = page.hasMore
  } finally {
    loadingMore.value = false
  }
}

async function selectMoreTab(value: string | number) {
  const val = String(value)
  if (val === moreTab.value && moreTab.value === 'all') return
  moreTab.value = val
  const meta = moreTabConfig.find((t) => t.value === val)
  if (!meta || !meta.partition) {
    moreMeta = null
    moreOffset = 0
    moreHasMore = false
    moreRooms.value = [...rooms.value]
    return
  }
  moreMeta = {
    partition: meta.partition,
    partitionType: meta.partitionType || '4',
    reqFrom: meta.reqFrom || '1',
    count: meta.count || 20
  }
  moreOffset = 0
  moreHasMore = false
  loadingMoreTab.value = true
  moreRooms.value = []
  try {
    const page = await fetchPartitionPage(moreMeta, 0)
    moreRooms.value = page.mapped
    moreOffset = page.nextOffset
    moreHasMore = page.hasMore
  } catch {
    moreRooms.value = []
  } finally {
    loadingMoreTab.value = false
  }
  await ensureContentFill()
}

async function loadMoreTabMore() {
  if (loading.value || loadingMore.value || loadingMoreTab.value || !moreHasMore || !moreMeta) return
  loadingMore.value = true
  try {
    const page = await fetchPartitionPage(moreMeta, moreOffset)
    appendUnique(moreRooms.value, page.mapped)
    moreOffset = page.nextOffset
    moreHasMore = page.hasMore
  } finally {
    loadingMore.value = false
  }
}

async function loadMore() {
  if (loading.value || loadingMore.value || loadingMoreTab.value) return
  if (isCategoryPage.value) {
    await loadCategoryMore()
  } else if (moreTab.value !== 'all') {
    await loadMoreTabMore()
  } else {
    await loadFeedMore()
  }
}

// 首屏内容不足一屏时无法产生滚动事件，主动继续加载直到可滚动或没有更多
async function ensureContentFill() {
  const runSeq = ++fillSeq
  await nextTick()
  let guard = 0
  while (guard++ < 12) {
    if (runSeq !== fillSeq) return
    const el = contentRef.value
    if (!el) return
    if (el.scrollHeight - el.scrollTop - el.clientHeight >= 600) return
    const hasMore = isCategoryPage.value
      ? categoryHasMore
      : moreTab.value !== 'all'
        ? moreHasMore
        : feedHasMore
    if (!hasMore) return
    if (loading.value || loadingMore.value || loadingMoreTab.value) return
    const before = isCategoryPage.value ? rooms.value.length : displayedGridRooms.value.length
    await loadMore()
    if (runSeq !== fillSeq) return
    const after = isCategoryPage.value ? rooms.value.length : displayedGridRooms.value.length
    // 接口返回空页或全部重复时停止，避免死循环
    if (after === before) return
    await nextTick()
  }
}

async function onContentScroll() {
  const el = contentRef.value
  if (!el) return
  if (el.scrollHeight - el.scrollTop - el.clientHeight < 600) {
    await loadMore()
    await ensureContentFill()
  }
}

async function loadByRoute() {
  hoveredSideId.value = null
  hoveredMoreId.value = null
  hoveredCategoryId.value = null
  if (isCategoryPage.value) {
    activeTab.value = categoryPartition.value
    await loadCategoryFirst()
  } else {
    activeTab.value = 'all'
    await fetchFeedFirst()
  }
  await nextTick()
  if (contentRef.value) contentRef.value.scrollTop = 0
  await ensureContentFill()
}

onMounted(loadByRoute)

watch(
  () => route.fullPath,
  () => {
    if (route.name === 'live' || route.name === 'live-category') {
      loadByRoute()
    }
  }
)

onBeforeUnmount(() => {
  requestSeq += 1
})
</script>

<template>
  <div class="live-page">
    <div class="live-top-tabs">
      <ChannelTabs :modelValue="activeTab" :tabs="topTabs" @change="switchTopTab" />
    </div>

    <div v-if="loading" class="channel-loading">
      <Loading :show="true" :isShowText="true" :center="true" />
    </div>

    <div
      v-else
      ref="contentRef"
      class="live-content"
      :class="{ 'category-content': isCategoryPage }"
      @scroll.passive="onContentScroll"
    >
      <!-- 分类页 /categorynew/4_101：顶部 tab 下直接是 6 列 15px 卡片网格 -->
      <template v-if="isCategoryPage">
        <div v-if="displayedGridRooms.length" class="live-card-grid category-live-grid">
          <button
            v-for="item in displayedGridRooms"
            :key="item.id"
            type="button"
            class="live-card"
            @click="openRoom(item)"
            @mouseenter="hoveredCategoryId = item.id"
            @mouseleave="hoveredCategoryId = null"
          >
            <div class="live-card-cover">
              <img :src="item.cover" :alt="item.title" loading="lazy" />
              <div class="live-card-cover-shade"></div>
              <span class="live-card-viewers">
                <svg class="live-viewer-icon" width="12" height="14" viewBox="0 0 12 14" fill="none" aria-hidden="true">
                  <path
                    fill-rule="evenodd"
                    clip-rule="evenodd"
                    d="M8.81 3.615c0 1.485-1.24 2.692-2.777 2.71h-.066C4.43 6.306 3.189 5.1 3.189 3.614v-.904C3.19 1.214 4.45 0 6 0c1.552 0 2.81 1.214 2.81 2.711v.904zM1.163 8.594c1.167-.557 3.512-.864 4.837-.864 1.327 0 3.676.307 4.846.868.679.38 1.155 1.23 1.155 2.225v.572c0 .738-.39 1.357-.928 1.556-1.284.366-3.698.563-5.071.563-1.375 0-3.79-.201-5.078-.565C.391 12.748 0 12.13 0 11.393v-.572c0-.997.478-1.85 1.162-2.227z"
                    fill="#fff"
                    fill-opacity=".9"
                  />
                </svg>
                <span class="live-card-viewers-text">{{ item.viewer }}</span>
              </span>
              <div v-if="hoveredCategoryId === item.id && item.streams.length" class="live-card-hover-video">
                <LivePreviewPlayer
                  :key="`cat-${item.id}`"
                  :url="item.streams"
                  :isPlay="true"
                  :showEnterOverlay="false"
                />
              </div>
            </div>
            <div class="live-card-title">{{ item.title }}</div>
            <div class="live-card-owner">
              <img :src="item.ownerAvatar" alt="" />
              <span>{{ item.ownerName }}</span>
            </div>
          </button>
        </div>
        <div v-else-if="!loadingMore" class="channel-empty">
          <span>该分类暂时没有直播</span>
          <button type="button" @click="switchTopTab('all')">查看全部直播</button>
        </div>
        <div v-if="loadingMore" class="live-load-more">
          <Loading :show="true" :isShowText="false" :center="true" />
        </div>
        <div v-else-if="displayedGridRooms.length && !categoryHasMore" class="live-list-end">
          没有更多直播了
        </div>
      </template>

      <!-- 直播首页 -->
      <template v-else>
        <template v-if="rooms.length">
          <section class="live-hero">
            <div class="hero-player" @click="handleHeroClick">
              <LivePreviewPlayer
                v-if="mainRoom && mainRoom.streams.length"
                :key="mainRoom.id"
                :url="mainRoom.streams"
                :isPlay="true"
                :showEnterOverlay="false"
              />
              <img
                v-else-if="mainRoom"
                class="hero-fallback-cover"
                :src="mainRoom.cover"
                :alt="mainRoom.title"
              />
              <div class="hero-player-shade"></div>
              <div v-if="mainRoom" class="hero-player-meta">
                <div class="hero-anchor-row">
                  <img class="hero-anchor-avatar" :src="mainRoom.ownerAvatar" alt="" />
                  <span class="hero-anchor-name">{{ mainRoom.ownerName }}</span>
                </div>
                <div class="hero-title">{{ mainRoom.title }}</div>
              </div>
              <div
                v-if="mainRoom"
                class="live-portrait-hover hero-player-hover"
                @click.stop="openRoom(mainRoom)"
              >
                <span class="live-portrait-live-tag">直播中</span>
                <div class="live-portrait-enter-wrap">
                  <div class="live-enter-pill">
                    <span class="live-enter-bars"><i></i><i></i><i></i></span>
                    <span class="live-enter-text">点击进入直播间</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="hero-right">
              <section class="follow-panel">
                <div class="follow-panel-head">
                  <span class="follow-panel-title">我的关注</span>
                </div>
                <div class="follow-panel-card">
                  <div v-if="followList.length" class="follow-panel-list">
                    <button
                      v-for="item in followList.slice(0, 8)"
                      :key="item.id"
                      type="button"
                      class="follow-panel-item"
                      @click="openRoom(item)"
                    >
                      <span class="follow-avatar-wrap">
                        <img :src="item.ownerAvatar" :alt="item.ownerName" />
                        <span class="follow-live-label">直播中</span>
                      </span>
                      <span class="follow-name">{{ item.ownerName }}</span>
                    </button>
                  </div>
                  <div v-else class="follow-panel-empty">
                    <span>还没有关注的直播</span>
                    <span class="follow-panel-empty-sub">去关注喜欢的主播，开播会第一时间提醒你</span>
                  </div>
                </div>
              </section>

              <div class="hero-side-grid">
                <button
                  v-for="item in sideRooms"
                  :key="item.id"
                  type="button"
                  class="live-portrait-card side-live-card"
                  @click="openRoom(item)"
                  @mouseenter="hoveredSideId = item.id"
                  @mouseleave="hoveredSideId = null"
                >
                  <img class="live-portrait-media" :src="item.cover" :alt="item.title" />
                  <LivePreviewPlayer
                    v-if="hoveredSideId === item.id && item.streams.length"
                    :key="`side-${item.id}`"
                    class="live-portrait-video"
                    :url="item.streams"
                    :isPlay="true"
                    :showEnterOverlay="false"
                  />
                  <div class="live-portrait-overlay"></div>
                  <div class="live-portrait-shade"></div>
                  <div class="live-portrait-hover">
                    <span class="live-portrait-live-tag">直播中</span>
                    <div class="live-portrait-enter-wrap">
                      <div class="live-enter-pill">
                        <span class="live-enter-bars"><i></i><i></i><i></i></span>
                        <span class="live-enter-text">点击进入直播间</span>
                      </div>
                    </div>
                  </div>
                  <div class="live-portrait-info">
                    <div class="live-portrait-title">{{ item.title }}</div>
                    <div class="live-portrait-meta">
                      <span class="live-portrait-owner">@{{ item.ownerName }}</span>
                      <span class="live-portrait-viewers">
                        <svg width="12" height="14" viewBox="0 0 12 14" fill="none" aria-hidden="true">
                          <path
                            fill-rule="evenodd"
                            clip-rule="evenodd"
                            d="M8.81 3.615c0 1.485-1.24 2.692-2.777 2.71h-.066C4.43 6.306 3.189 5.1 3.189 3.614v-.904C3.19 1.214 4.45 0 6 0c1.552 0 2.81 1.214 2.81 2.711v.904zM1.163 8.594c1.167-.557 3.512-.864 4.837-.864 1.327 0 3.676.307 4.846.868.679.38 1.155 1.23 1.155 2.225v.572c0 .738-.39 1.357-.928 1.556-1.284.366-3.698.563-5.071.563-1.375 0-3.79-.201-5.078-.565C.391 12.748 0 12.13 0 11.393v-.572c0-.997.478-1.85 1.162-2.227z"
                            fill="#fff"
                            fill-opacity=".9"
                          />
                        </svg>
                        <span>{{ item.viewer }}</span>
                      </span>
                    </div>
                  </div>
                </button>
              </div>
            </div>
          </section>

          <section class="more-live-section">
            <div class="more-head">
              <h2 class="section-title">更多直播</h2>
              <div class="more-categories">
                <button
                  v-for="tab in moreTabs"
                  :key="tab.value"
                  type="button"
                  class="more-category"
                  :class="{ active: moreTab === tab.value }"
                  @click="selectMoreTab(tab.value)"
                >
                  {{ tab.label }}
                </button>
              </div>
            </div>

            <div v-if="loadingMoreTab" class="live-load-more">
              <Loading :show="true" :isShowText="false" :center="true" />
            </div>
            <div v-else-if="displayedGridRooms.length" class="live-card-grid more-live-grid">
              <button
                v-for="item in displayedGridRooms"
                :key="item.id"
                type="button"
                class="live-portrait-card live-card"
                @click="openRoom(item)"
                @mouseenter="hoveredMoreId = item.id"
                @mouseleave="hoveredMoreId = null"
              >
                <img class="live-portrait-media" :src="item.cover" :alt="item.title" loading="lazy" />
                <LivePreviewPlayer
                  v-if="hoveredMoreId === item.id && item.streams.length"
                  :key="`more-${item.id}`"
                  class="live-portrait-video"
                  :url="item.streams"
                  :isPlay="true"
                  :showEnterOverlay="false"
                />
                <div class="live-portrait-overlay"></div>
                <div class="live-portrait-shade"></div>
                <span v-if="isFollowedRoom(item)" class="live-portrait-follow-tag">你的关注</span>
                <div class="live-portrait-hover">
                  <span class="live-portrait-live-tag">直播中</span>
                  <div class="live-portrait-enter-wrap">
                    <div class="live-enter-pill">
                      <span class="live-enter-bars"><i></i><i></i><i></i></span>
                      <span class="live-enter-text">点击进入直播间</span>
                    </div>
                  </div>
                </div>
                <div class="live-portrait-info">
                  <div class="live-portrait-title">{{ item.title }}</div>
                  <div class="live-portrait-meta">
                    <span class="live-portrait-owner">@{{ item.ownerName }}</span>
                    <span class="live-portrait-viewers">
                      <svg width="12" height="14" viewBox="0 0 12 14" fill="none" aria-hidden="true">
                        <path
                          fill-rule="evenodd"
                          clip-rule="evenodd"
                          d="M8.81 3.615c0 1.485-1.24 2.692-2.777 2.71h-.066C4.43 6.306 3.189 5.1 3.189 3.614v-.904C3.19 1.214 4.45 0 6 0c1.552 0 2.81 1.214 2.81 2.711v.904zM1.163 8.594c1.167-.557 3.512-.864 4.837-.864 1.327 0 3.676.307 4.846.868.679.38 1.155 1.23 1.155 2.225v.572c0 .738-.39 1.357-.928 1.556-1.284.366-3.697.563-5.071.563-1.375 0-3.79-.201-5.078-.565C.391 12.748 0 12.13 0 11.393v-.572c0-.997.478-1.85 1.162-2.227z"
                          fill="#fff"
                          fill-opacity=".9"
                        />
                      </svg>
                      <span>{{ item.viewer }}</span>
                    </span>
                  </div>
                </div>
              </button>
            </div>
            <div v-else class="channel-empty">
              <span>该分类暂时没有直播</span>
              <button type="button" @click="selectMoreTab('all')">查看全部直播</button>
            </div>
            <div v-if="!loadingMoreTab && displayedGridRooms.length && loadingMore" class="live-load-more">
              <Loading :show="true" :isShowText="false" :center="true" />
            </div>
          </section>
        </template>

        <div v-else class="channel-empty full">
          <span>暂时没有获取到直播内容，请稍后再试</span>
          <button type="button" @click="fetchFeedFirst">重新加载</button>
        </div>
      </template>
    </div>
  </div>
</template>
<style scoped>
.live-page {
  --live-panel-bg: var(--color-bg-b2);
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: var(--color-text-t1);
  background: var(--color-bg-b0);
}

:global(:root[dark]) .live-page {
  --live-panel-bg: var(--color-bg-b1);
}

/* 顶部频道 tab：与抖音直播首页一致 16px/26px、间距 32px、16×3 下划线 */
.live-top-tabs {
  flex: 0 0 auto;
  height: 52px;
  padding: 0 30px;
  box-sizing: border-box;
  display: flex;
  align-items: flex-start;
}

.live-top-tabs :deep(.channel-tabs) {
  width: 100%;
  height: 52px;
  align-items: flex-start;
  gap: 32px;
  padding-top: 7px;
  box-sizing: border-box;
}

.live-top-tabs :deep(.channel-tab) {
  padding: 0;
  height: 26px;
  font-size: 16px;
  line-height: 26px;
  font-weight: 400;
  color: var(--color-text-t2);
  overflow: visible;
}

.live-top-tabs :deep(.channel-tab:hover),
.live-top-tabs :deep(.channel-tab.active) {
  color: var(--color-text-t0);
}

.live-top-tabs :deep(.channel-tab.active) {
  font-weight: 700;
}

.live-top-tabs :deep(.channel-tab.active::after) {
  bottom: -12px;
  width: 16px;
  height: 3px;
  border-radius: 0;
  background: #fe2c55;
}

/* 首页内容区：真实页面 x=182、内容宽 2336（右侧预留滚动条和 20px 边距） */
.live-content {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0 32px 32px 22px;
  box-sizing: border-box;
  scrollbar-gutter: stable;
}

.channel-loading {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* ---------------- 首页 hero ---------------- */
.live-hero {
  display: flex;
  align-items: stretch;
  gap: 20px;
}

.hero-player {
  position: relative;
  flex: 0 0 calc(50% - 10px);
  min-width: 0;
  aspect-ratio: 11 / 7;
  border-radius: 12px;
  overflow: hidden;
  background: #050506;
  cursor: pointer;
}

.hero-player :deep(.live-preview-player),
.hero-player :deep(.xgplayer) {
  width: 100%;
  height: 100%;
}

.hero-player :deep(.live-preview-player) {
  position: relative;
  width: 100%;
  height: 100%;
}

.hero-player :deep(video) {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.hero-fallback-cover {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

/* 真实 hero 播放器控件仅保留左下暂停/刷新、右下静音 */
.hero-player :deep(.live-more),
.hero-player :deep(.stream-indicator),
.hero-player :deep(.stream-panel),
.hero-player :deep(.stream-panel-overlay),
.hero-player :deep(.stream-unavailable-tip),
.hero-player :deep(.stream-switching-tip),
.hero-player :deep(.douyin-danmaku-bar),
.hero-player :deep(.xgplayer-autoplay-setting),
.hero-player :deep(.xg-options-icon),
.hero-player :deep(.xgplayer-prompt),
.hero-player :deep(.xgplayer-error),
.hero-player :deep(.xgplayer-replay),
.hero-player :deep(.xgplayer-poster) {
  display: none !important;
}

/* 真实 hero 控制栏：无底部渐变条，整体透明度 0.6，图标距左 36px、距底 10px */
.hero-player :deep(.live-preview-player .xgplayer .xgplayer-controls) {
  height: 48px;
  padding: 8px;
  bottom: 0;
  background: transparent !important;
  opacity: 0.6;
}

.hero-player :deep(.xg-inner-controls) {
  transform: translateY(8px);
}

.hero-player :deep(.xg-left-grid) {
  margin-left: 27px;
}

.hero-player :deep(.xgplayer-play) {
  margin-right: 4px;
}

.hero-player :deep(.xg-right-grid) {
  margin-right: 13px;
}

.hero-player-shade {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 190px;
  pointer-events: none;
  z-index: 1;
  background: linear-gradient(180deg, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.55) 100%);
}

.hero-player-meta {
  position: absolute;
  left: 16px;
  right: 16px;
  bottom: 32px;
  pointer-events: none;
  z-index: 20;
}

/* 首页 hero 触碰显示与竖版直播卡一致的“直播中 / 点击进入直播间”悬浮层 */
.hero-player .hero-player-hover {
  z-index: 25;
  pointer-events: none;
}

.hero-player:hover .hero-player-hover {
  opacity: 1;
}

/* hero 悬浮层不拦截播放器控件，只有“点击进入直播间”胶囊可点击 */
.hero-player .hero-player-hover .live-enter-pill {
  pointer-events: auto;
  cursor: pointer;
}

.hero-player .hero-player-hover .live-portrait-live-tag {
  top: 12px;
  right: 12px;
  height: 24px;
  line-height: 24px;
  padding: 0 8px;
  font-size: 13px;
  border-radius: 6px;
}

.hero-player .hero-player-hover .live-portrait-enter-wrap {
  top: 50%;
  bottom: auto;
  transform: translateY(-50%);
}

.hero-anchor-row {
  display: flex;
  align-items: center;
  gap: 14px;
  height: 24px;
  margin-bottom: 6px;
}

.hero-anchor-avatar {
  width: 24px;
  height: 24px;
  flex: 0 0 24px;
  border-radius: 50%;
  object-fit: cover;
  border: 0;
}

.hero-anchor-name {
  max-width: 579px;
  font-size: 16px;
  font-weight: 400;
  line-height: 24px;
  color: #fff;
  opacity: 0.8;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hero-title {
  max-width: calc(100% - 200px);
  font-size: 20px;
  font-weight: 600;
  line-height: 32px;
  color: #fff;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ---------------- 右侧：我的关注 + 三张竖版直播卡 ---------------- */
.hero-right {
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.follow-panel {
  position: relative;
  flex: 0 0 150px;
  height: 150px;
  padding: 0;
  border-radius: 0;
  background: transparent;
  box-sizing: border-box;
}

.follow-panel-head {
  height: 30px;
  margin-bottom: 8px;
  display: flex;
  align-items: center;
}

.follow-panel-title {
  display: inline-flex;
  align-items: center;
  height: 30px;
  padding: 3px 12px 3px 0;
  box-sizing: border-box;
  font-size: 16px;
  font-weight: 700;
  line-height: 24px;
  color: var(--color-text-t0);
}

.follow-panel-card {
  position: absolute;
  left: 0;
  right: 0;
  top: 38px;
  bottom: -4px;
  border-radius: 12px;
  background: var(--live-panel-bg);
  padding: 14px 29px 0;
  box-sizing: border-box;
  overflow: hidden;
}

.follow-panel-list {
  display: flex;
  align-items: flex-start;
  gap: 0;
  overflow: hidden;
}

.follow-panel-item {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  width: 80px;
  height: 88px;
  margin-right: 10px;
  border: 0;
  background: transparent;
  padding: 0;
  color: var(--color-text-t1);
  cursor: pointer;
  flex: 0 0 auto;
  font-family: inherit;
}

.follow-avatar-wrap {
  position: relative;
  width: 54px;
  height: 54px;
  flex: 0 0 54px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  box-sizing: border-box;
  border: 1px solid rgba(20, 128, 255, 0.85);
}

.follow-avatar-wrap img {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  object-fit: cover;
  display: block;
}

.follow-live-label {
  position: absolute;
  left: 50%;
  bottom: -7px;
  transform: translateX(-50%);
  height: 16px;
  line-height: 16px;
  padding: 0 1px;
  border-radius: 4px;
  background: linear-gradient(96.34deg, #1480ff 0%, #1abbff 100%);
  color: #fff;
  font-size: 12px;
  font-weight: 400;
  white-space: nowrap;
}

.follow-name {
  margin-top: 14px;
  max-width: 80px;
  font-size: 14px;
  line-height: 20px;
  color: var(--color-text-t1);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  text-align: center;
}

.follow-panel-empty {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-top: 6px;
  font-size: 13px;
  color: var(--color-text-t2);
}

.follow-panel-empty-sub {
  font-size: 12px;
  color: var(--color-text-t3);
}

.hero-side-grid {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

/* ---------------- 竖版直播卡（首页侧边卡 + 首页更多直播网格） ---------------- */
.live-portrait-card {
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
  border: 0;
  padding: 0;
  border-radius: 12px;
  overflow: hidden;
  background: rgb(32, 33, 44);
  cursor: pointer;
  text-align: left;
  font-family: inherit;
  color: #fff;
  box-sizing: border-box;
}

.live-portrait-media {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.25s ease;
}

.live-portrait-video {
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.live-portrait-video :deep(.xgplayer),
.live-portrait-video :deep(video) {
  width: 100%;
  height: 100%;
}

.live-portrait-video :deep(video) {
  object-fit: cover;
}

.live-portrait-video :deep(.xgplayer-controls),
.live-portrait-video :deep(.xgplayer-start),
.live-portrait-video :deep(.xgplayer-loading),
.live-portrait-video :deep(.xgplayer-poster),
.live-portrait-video :deep(.xgplayer-prompt),
.live-portrait-video :deep(.xgplayer-error),
.live-portrait-video :deep(.xgplayer-replay),
.live-portrait-video :deep(.xgplayer-dynamic-bg),
.live-portrait-video :deep(.live-more),
.live-portrait-video :deep(.stream-indicator),
.live-portrait-video :deep(.live-preview-btn),
.live-portrait-video :deep(.stream-unavailable-tip),
.live-portrait-video :deep(.stream-switching-tip) {
  display: none !important;
}

.live-portrait-overlay {
  position: absolute;
  inset: 0;
  z-index: 2;
  background: rgba(0, 0, 0, 0.5);
  pointer-events: none;
}

.live-portrait-shade {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 120px;
  z-index: 3;
  background: linear-gradient(rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.6) 100%);
  pointer-events: none;
}

.live-portrait-info {
  position: absolute;
  left: 8px;
  right: 8px;
  bottom: 8px;
  z-index: 5;
  display: flex;
  flex-direction: column;
  gap: 8px;
  pointer-events: none;
}

.live-portrait-title {
  font-size: 13px;
  font-weight: 400;
  line-height: 19px;
  color: #fff;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.live-portrait-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 22px;
}

.live-portrait-owner {
  max-width: 290px;
  font-size: 15px;
  font-weight: 500;
  line-height: 21px;
  color: #fff;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.live-portrait-viewers {
  display: inline-flex;
  align-items: center;
  flex: 0 0 auto;
  padding-left: 6px;
  font-size: 12px;
  font-weight: 500;
  line-height: 14px;
  color: #fff;
}

.live-portrait-viewers svg {
  width: 12px;
  height: 14px;
  flex: 0 0 12px;
  display: block;
}

.live-portrait-viewers span {
  margin-left: 6px;
}

.live-portrait-follow-tag {
  position: absolute;
  left: 4px;
  top: 4px;
  z-index: 4;
  height: 26px;
  line-height: 22px;
  padding: 2px 5px;
  box-sizing: border-box;
  border-radius: 4px;
  background: #fff;
  color: #161823;
  font-size: 14px;
  font-weight: 500;
  white-space: nowrap;
}

/* 触碰/悬停：右上“直播中” + 底部上方 76px 的半透明胶囊 */
.live-portrait-hover {
  position: absolute;
  inset: 0;
  z-index: 4;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.16s ease;
}

.live-portrait-card:hover .live-portrait-hover {
  opacity: 1;
}

.live-portrait-live-tag {
  position: absolute;
  top: 8px;
  right: 8px;
  height: 20px;
  line-height: 20px;
  padding: 0 4px;
  border-radius: 4px;
  background: linear-gradient(131deg, #ff1764 0%, #ed3495 94.15%);
  font-size: 12px;
  font-weight: 500;
  color: #fff;
  white-space: nowrap;
}

.live-portrait-enter-wrap {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 76px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.live-enter-pill {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 44px;
  padding: 0 16px;
  box-sizing: border-box;
  border: 1px solid rgba(255, 255, 255, 0.4);
  border-radius: 74px;
  background: rgba(255, 255, 255, 0.2);
  white-space: nowrap;
}

.live-enter-bars {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 14px;
  height: 17px;
  margin-right: 4px;
  flex: 0 0 14px;
}

.live-enter-bars i {
  display: block;
  width: 3px;
  height: 16px;
  border-radius: 1.5px;
  background: #fff;
  transform-origin: center;
  animation: live-enter-bar 1s ease-in-out infinite;
}

.live-enter-bars i:nth-child(1) {
  animation-delay: -0.2s;
}

.live-enter-bars i:nth-child(2) {
  animation-delay: -0.5s;
}

@keyframes live-enter-bar {
  0%, 100% {
    transform: scaleY(0.35);
  }
  50% {
    transform: scaleY(1);
  }
}

.live-enter-text {
  font-size: 15px;
  font-weight: 600;
  line-height: 17px;
  color: #fff;
}

/* ---------------- 更多直播 ---------------- */
.more-live-section {
  margin-top: 0;
}

.more-head {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 16px;
  height: 26px;
  margin: 38px 0 26px;
}

.section-title {
  margin: 0;
  flex: 0 0 auto;
  font-size: 16px;
  font-weight: 600;
  line-height: 26px;
  color: var(--color-text-t0);
}

.more-categories {
  display: flex;
  align-items: center;
  gap: 32px;
  height: 22px;
  overflow-x: auto;
  scrollbar-width: none;
  position: relative;
  padding-left: 16px;
}

.more-categories::-webkit-scrollbar {
  display: none;
}

.more-categories::before {
  content: '';
  position: absolute;
  left: 0;
  top: 50%;
  width: 1px;
  height: 14px;
  background: var(--color-line-l2);
  transform: translateY(-50%);
}

.more-category {
  border: 0;
  background: transparent;
  padding: 0;
  height: 22px;
  line-height: 22px;
  color: var(--color-text-t2);
  font-size: 14px;
  font-weight: 400;
  font-family: inherit;
  cursor: pointer;
  white-space: nowrap;
}

.more-category:hover {
  color: var(--color-text-t0);
}

.more-category.active {
  color: var(--color-text-t0);
  font-weight: 700;
}

.live-card-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 16px 20px;
}

.more-live-grid .live-portrait-card {
  aspect-ratio: 2 / 3;
  height: auto;
}

/* ---------------- 分类页 /categorynew/4_101 ---------------- */
.live-content.category-content {
  padding: 6px 30px 32px;
}

.category-live-grid {
  gap: 16px;
}

.category-live-grid .live-card {
  display: block;
  width: 100%;
  border: 0;
  padding: 0;
  background: transparent;
  text-align: left;
  color: inherit;
  cursor: pointer;
  font-family: inherit;
  min-width: 0;
}

.category-live-grid .live-card-cover {
  position: relative;
  width: 100%;
  aspect-ratio: 4 / 3;
  border-radius: 8px;
  overflow: hidden;
  background: rgb(32, 33, 44);
}

.category-live-grid .live-card-cover > img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.category-live-grid .live-card-cover-shade {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 141px;
  background: linear-gradient(rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.6) 100%);
  pointer-events: none;
  transition: opacity 0.15s ease;
}

.category-live-grid .live-card-viewers {
  position: absolute;
  left: 12px;
  bottom: 14px;
  display: flex;
  align-items: center;
  font-size: 12px;
  font-weight: 500;
  line-height: 14px;
  color: #fff;
  transition: opacity 0.15s ease;
}

.category-live-grid .live-viewer-icon {
  width: 12px;
  height: 14px;
  flex: 0 0 12px;
  display: block;
}

.category-live-grid .live-card-viewers-text {
  margin-left: 6px;
}

.category-live-grid .live-card-hover-video {
  position: absolute;
  inset: 0;
  z-index: 2;
  background: rgb(32, 33, 44);
  pointer-events: none;
}

.category-live-grid .live-card-hover-video :deep(.live-preview-player),
.category-live-grid .live-card-hover-video :deep(.xgplayer) {
  width: 100%;
  height: 100%;
}

.category-live-grid .live-card-hover-video :deep(.xgplayer) {
  background: rgb(32, 33, 44);
}

.category-live-grid .live-card-hover-video :deep(video) {
  width: 100%;
  height: 100%;
  object-fit: contain !important;
}

.category-live-grid .live-card-hover-video :deep(.xgplayer-controls),
.category-live-grid .live-card-hover-video :deep(.xgplayer-start),
.category-live-grid .live-card-hover-video :deep(.xgplayer-loading),
.category-live-grid .live-card-hover-video :deep(.xgplayer-poster),
.category-live-grid .live-card-hover-video :deep(.xgplayer-prompt),
.category-live-grid .live-card-hover-video :deep(.xgplayer-error),
.category-live-grid .live-card-hover-video :deep(.xgplayer-replay),
.category-live-grid .live-card-hover-video :deep(.xgplayer-dynamic-bg),
.category-live-grid .live-card-hover-video :deep(.live-more),
.category-live-grid .live-card-hover-video :deep(.stream-indicator),
.category-live-grid .live-card-hover-video :deep(.live-preview-btn),
.category-live-grid .live-card-hover-video :deep(.stream-unavailable-tip),
.category-live-grid .live-card-hover-video :deep(.stream-switching-tip) {
  display: none !important;
}

.category-live-grid .live-card:hover .live-card-viewers,
.category-live-grid .live-card:hover .live-card-cover-shade {
  opacity: 0;
}

.category-live-grid .live-card-title {
  margin-top: 8px;
  font-size: 16px;
  line-height: 24px;
  font-weight: 500;
  color: var(--color-text-t1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.category-live-grid .live-card-owner {
  margin-top: 8px;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  line-height: 22px;
  font-weight: 400;
  color: var(--color-text-t2);
}

.category-live-grid .live-card-owner img {
  width: 26px;
  height: 26px;
  flex: 0 0 26px;
  border-radius: 50%;
  object-fit: cover;
}

.category-live-grid .live-card-owner span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.channel-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 48px 0;
  color: var(--color-text-t3);
  font-size: 14px;
}

.channel-empty.full {
  height: 60vh;
}

.channel-empty button {
  border: 1px solid var(--color-line-l2);
  background: var(--color-secondary-default);
  color: var(--color-text-t1);
  border-radius: 6px;
  padding: 7px 16px;
  font-size: 13px;
  cursor: pointer;
  font-family: inherit;
}

.channel-empty button:hover {
  background: var(--color-secondary-hover);
}

.live-load-more {
  display: flex;
  justify-content: center;
  padding: 20px 0;
  min-height: 32px;
}

.live-list-end {
  padding: 18px 0 4px;
  text-align: center;
  font-size: 13px;
  color: var(--color-text-t3);
}

@media (max-width: 1360px) {
  .live-card-grid { grid-template-columns: repeat(5, minmax(0, 1fr)); }
}

@media (max-width: 1280px) {
  .live-card-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}

@media (max-width: 1024px) {
  .live-content { padding: 0 18px 28px; }
  .live-content.category-content { padding: 6px 18px 28px; }
  .live-top-tabs { padding: 0 18px; }
  .live-hero { height: auto; flex-direction: column; }
  .hero-player { flex: none; width: 100%; }
  .hero-side-grid { height: 300px; flex: none; }
  .live-card-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
</style>
