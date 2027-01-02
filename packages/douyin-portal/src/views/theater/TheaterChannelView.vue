<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import apis from '@/api/apis'
import ChannelTabs, { type ChannelTabItem } from '@/views/channel/components/ChannelTabs.vue'
import ErrorPage from '@/components/base/error-page/ErrorPage.vue'
import {
  THEATER_CATEGORIES,
  findTheaterCategoryByChannelKey,
  getTheaterChannelPath,
  normalizeTheaterCard,
  type TheaterCard,
  type TheaterCategory
} from '@/utils/theaterFormat'
import { videosCtrolStore } from '@/stores/videosControl'

const route = useRoute()
const router = useRouter()
const control = videosCtrolStore()

const scrollRef = ref<HTMLElement | null>(null)
const loading = ref(true)
const loadingMore = ref(false)
const errorMsg = ref('')
const cards = ref<TheaterCard[]>([])
const cursor = ref('0')
const hasMore = ref(true)
const category = ref<TheaterCategory | null>(null)
const HISTORY_KEY = 'douyin_vs_watch_history'

const hoveredCard = ref<TheaterCard | null>(null)
const hoverPreviewStyle = ref<Record<string, string>>({})
let hoverShowTimer: ReturnType<typeof setTimeout> | null = null
let hoverHideTimer: ReturnType<typeof setTimeout> | null = null
let requestSeq = 0
let loadingMoreLock = false

const gridColumns = computed(() => cards.value)
const channelTabs: ChannelTabItem[] = THEATER_CATEGORIES.map((item) => ({
  label: item.title,
  value: item.key
}))
const activeChannelKey = computed(() => category.value?.key || '')

function handleChannelTabChange(value: string | number) {
  const target = THEATER_CATEGORIES.find((item) => item.key === String(value))
  if (!target) return
  const path = getTheaterChannelPath(target)
  if (path === route.path) return
  router.push(path)
}

function detailHref(card: TheaterCard) {
  const id = card.episodeId || card.awemeId || card.id
  return router.resolve(`/vs/${id}`).href
}

function saveHistory(card: TheaterCard) {
  try {
    const raw = localStorage.getItem(HISTORY_KEY)
    const list: TheaterCard[] = raw ? JSON.parse(raw) : []
    const next = [
      card,
      ...(Array.isArray(list) ? list.filter((item) => item.id !== card.id) : [])
    ].slice(0, 20)
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next))
  } catch {
    // ignore storage errors
  }
}

function clearHoverTimers() {
  if (hoverShowTimer) {
    clearTimeout(hoverShowTimer)
    hoverShowTimer = null
  }
  if (hoverHideTimer) {
    clearTimeout(hoverHideTimer)
    hoverHideTimer = null
  }
}

function cancelHoverHide() {
  if (hoverHideTimer) {
    clearTimeout(hoverHideTimer)
    hoverHideTimer = null
  }
}

function computePreviewStyle(target: HTMLElement) {
  const rect = target.getBoundingClientRect()
  const width = Math.round(rect.width + 44)
  const estimatedHeight = Math.round(rect.height + 8)
  let left = rect.left - 22
  left = Math.max(12, Math.min(left, window.innerWidth - width - 12))
  let top = rect.top
  if (top + estimatedHeight > window.innerHeight - 8) {
    top = Math.max(12, window.innerHeight - estimatedHeight - 8)
  }
  return {
    top: `${Math.round(top)}px`,
    left: `${Math.round(left)}px`,
    width: `${width}px`
  }
}

function showCardPreview(card: TheaterCard, event: MouseEvent) {
  clearHoverTimers()
  const target = event.currentTarget as HTMLElement | null
  if (!target) return
  hoverShowTimer = setTimeout(() => {
    hoverPreviewStyle.value = computePreviewStyle(target)
    hoveredCard.value = card
  }, 100)
}

function scheduleHidePreview() {
  clearHoverTimers()
  hoverHideTimer = setTimeout(() => {
    hoveredCard.value = null
  }, 140)
}

function hidePreviewNow() {
  clearHoverTimers()
  hoveredCard.value = null
}

function onPreviewWheel(event: WheelEvent) {
  const scroller = scrollRef.value
  hidePreviewNow()
  if (!scroller) return
  scroller.scrollBy({ top: event.deltaY, left: event.deltaX })
}

function mapCardList(rawList: any[]) {
  if (!category.value || !Array.isArray(rawList)) return [] as TheaterCard[]
  const type = category.value.type
  const result: TheaterCard[] = []
  const seen = new Set<string>()
  rawList.forEach((item: any) => {
    const card = normalizeTheaterCard(item, type)
    const key = card.episodeId || card.id
    if (!card.id || !card.cover || seen.has(key)) return
    seen.add(key)
    result.push(card)
  })
  return result
}

async function loadFirstPage() {
  requestSeq += 1
  const seq = requestSeq
  loading.value = true
  loadingMore.value = false
  loadingMoreLock = false
  errorMsg.value = ''
  cards.value = []
  cursor.value = '0'
  hasMore.value = true
  if (!category.value) {
    loading.value = false
    errorMsg.value = '未找到对应的放映厅分类'
    return
  }
  try {
    const res: any = await apis.getLvideoTheaterFeed(category.value.type, 0, 20)
    if (seq !== requestSeq) return
    const list = res?.aweme_list || res?.data?.aweme_list || []
    cards.value = mapCardList(Array.isArray(list) ? list : [])
    const nextCursor = res?.next_cursor ?? res?.data?.next_cursor
    if (nextCursor !== undefined && nextCursor !== null && String(nextCursor) !== '0') {
      cursor.value = String(nextCursor)
    } else if (cards.value.length) {
      cursor.value = String(cards.value.length)
    }
    hasMore.value =
      Number(res?.has_more ?? res?.data?.has_more ?? 1) !== 0 && (cards.value.length > 0 || !!nextCursor)
    if (!cards.value.length) {
      errorMsg.value = '该分类暂时没有内容'
    }
  } catch {
    if (seq !== requestSeq) return
    errorMsg.value = '暂时无法获取放映厅内容，请稍后重试'
  } finally {
    if (seq === requestSeq) {
      loading.value = false
      await ensureContentFill()
    }
  }
}

async function loadMorePage() {
  if (loading.value || loadingMoreLock || !hasMore.value || !category.value) return
  loadingMoreLock = true
  loadingMore.value = true
  const seq = requestSeq
  try {
    const currentCursor = cursor.value
    const res: any = await apis.getLvideoTheaterFeed(
      category.value.type,
      Number(currentCursor || 0),
      20
    )
    if (seq !== requestSeq) return
    const list = res?.aweme_list || res?.data?.aweme_list || []
    const incoming = mapCardList(Array.isArray(list) ? list : [])
    const existingKeys = new Set(
      cards.value.map((card) => card.episodeId || card.id)
    )
    const fresh = incoming.filter((card) => {
      const key = card.episodeId || card.id
      if (existingKeys.has(key)) return false
      existingKeys.add(key)
      return true
    })
    cards.value = [...cards.value, ...fresh]

    const nextCursor = res?.next_cursor ?? res?.data?.next_cursor
    if (nextCursor !== undefined && nextCursor !== null && String(nextCursor) !== currentCursor) {
      cursor.value = String(nextCursor)
    } else if (incoming.length) {
      cursor.value = String(Number(currentCursor || 0) + incoming.length)
    } else {
      hasMore.value = false
    }
    if (Number(res?.has_more ?? res?.data?.has_more ?? 1) === 0) {
      hasMore.value = false
    }
    if (!incoming.length) {
      hasMore.value = false
    }
  } catch {
    // 滚动加载失败时保留当前内容，继续滚动可再次重试
  } finally {
    if (seq === requestSeq) {
      loadingMoreLock = false
      loadingMore.value = false
    }
  }
}

async function ensureContentFill() {
  for (let i = 0; i < 5; i += 1) {
    await nextTick()
    const el = scrollRef.value
    if (!el || !hasMore.value || loading.value) break
    if (el.scrollHeight - el.clientHeight > 40) break
    const before = cards.value.length
    await loadMorePage()
    if (cards.value.length === before) break
  }
}

function onScroll() {
  if (hoveredCard.value) hidePreviewNow()
  const el = scrollRef.value
  if (!el || loading.value || loadingMoreLock || !hasMore.value) return
  if (el.scrollHeight - el.scrollTop - el.clientHeight < 600) {
    loadMorePage()
  }
}

function retryLoad() {
  loadFirstPage()
}

function resolveCategory() {
  category.value = findTheaterCategoryByChannelKey(String(route.params.key || ''))
}

watch(
  () => route.params.key,
  () => {
    hidePreviewNow()
    resolveCategory()
    if (scrollRef.value) scrollRef.value.scrollTop = 0
    loadFirstPage()
  }
)

watch(
  () => control.refreshVersion,
  (newVal, oldVal) => {
    if (oldVal !== undefined) {
      hidePreviewNow()
      if (scrollRef.value) scrollRef.value.scrollTop = 0
      retryLoad()
    }
  }
)

onMounted(() => {
  resolveCategory()
  loadFirstPage()
})

onBeforeUnmount(() => {
  clearHoverTimers()
  requestSeq += 1
})
</script>

<template>
  <div class="vsc-page">
    <div class="vsc-top-tabs">
      <ChannelTabs
        :tabs="channelTabs"
        :modelValue="activeChannelKey"
        @change="handleChannelTabChange"
      />
    </div>
    <div ref="scrollRef" class="vsc-scroll" @scroll.passive="onScroll">
      <div class="vsc-header">
        <h1 class="vsc-title">{{ category?.title || '放映厅' }}</h1>
        <template v-if="category?.subtitle">
          <span class="vsc-divider"></span>
          <span class="vsc-subtitle">{{ category.subtitle }}</span>
        </template>
      </div>

      <div v-if="loading" class="vsc-loading">
        <Loading :show="true" :isShowText="true" :center="true" />
      </div>

      <div v-else-if="errorMsg" class="vsc-error">
        <ErrorPage
          :show="false"
          variant="inline"
          image="serverError-image"
          title="加载失败"
          description="请稍后重试"
          :showRetry="true"
          retryText="重新加载"
          @retry="retryLoad"
        />
      </div>

      <template v-else>
        <div class="vsc-grid">
          <div
            v-for="card in gridColumns"
            :key="`channel-${card.episodeId || card.id}`"
            class="vsc-item"
            @mouseenter="showCardPreview(card, $event)"
            @mouseleave="scheduleHidePreview"
          >
            <a
              class="vsc-card"
              :href="detailHref(card)"
              target="_blank"
              rel="noopener noreferrer"
              @click="saveHistory(card)"
            >
              <div class="vsc-cover-wrap">
                <img class="vsc-cover" :src="card.cover" :alt="card.title" loading="lazy" />
                <span v-if="card.labelText" class="vsc-duration">{{ card.labelText }}</span>
              </div>
              <div class="vsc-info">
                <div class="vsc-card-title">{{ card.title }}</div>
                <div class="vsc-card-subtitle">{{ card.subtitle }}</div>
              </div>
            </a>
          </div>
        </div>

        <div v-if="loadingMore" class="vsc-footer-loading">
          <Loading :show="true" :center="true" />
        </div>
        <div v-else-if="!hasMore && cards.length" class="vsc-end">暂时没有更多了</div>
      </template>
    </div>

    <Teleport to="body">
      <div
        v-if="hoveredCard"
        class="vsc-hover-preview"
        :style="hoverPreviewStyle"
        @mouseenter="cancelHoverHide"
        @mouseleave="scheduleHidePreview"
        @wheel.prevent="onPreviewWheel"
      >
        <div class="vsc-preview-media">
          <video
            :key="`preview-${hoveredCard.id}`"
            class="vsc-preview-video"
            :src="hoveredCard.previewUrl"
            :poster="hoveredCard.cover"
            autoplay
            muted
            loop
            playsinline
            preload="auto"
          ></video>
        </div>
        <div class="vsc-preview-body">
          <div class="vsc-preview-title">{{ hoveredCard.title }}</div>
          <div class="vsc-preview-desc">
            {{ hoveredCard.desc || hoveredCard.subtitle || '暂无简介' }}
          </div>
          <a
            class="vsc-preview-watch"
            :href="detailHref(hoveredCard)"
            target="_blank"
            rel="noopener noreferrer"
            @click="saveHistory(hoveredCard)"
          >去观看</a>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.vsc-page {
  position: relative;
  height: 100%;
  overflow: hidden;
  color: var(--color-text-t1);
  background: var(--color-bg-b0);
  display: flex;
  flex-direction: column;
}

.vsc-top-tabs {
  flex: 0 0 auto;
  padding: 14px 40px 0;
}

.vsc-scroll {
  flex: 1;
  min-height: 0;
  height: auto;
  overflow-y: auto;
  padding: 10px 40px 40px;
  box-sizing: border-box;
  scrollbar-gutter: stable;
}

.vsc-header {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 22px;
}

.vsc-title {
  margin: 0;
  font-size: 24px;
  line-height: 32px;
  font-weight: 600;
  color: var(--color-text-t1);
}

.vsc-divider {
  width: 1px;
  height: 16px;
  background: var(--color-line-l1);
}

.vsc-subtitle {
  font-size: 16px;
  line-height: 22px;
  color: var(--color-text-t2);
}

.vsc-loading,
.vsc-error {
  height: 60vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: var(--color-text-t2);
  font-size: 14px;
}

.vsc-error button {
  border: 0;
  border-radius: 4px;
  padding: 8px 18px;
  background: #fe2c55;
  color: #fff;
  cursor: pointer;
  font-family: inherit;
}

.vsc-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 16px;
}

.vsc-item {
  position: relative;
  min-width: 0;
}

.vsc-card {
  display: flex;
  flex-direction: column;
  width: 100%;
  min-width: 0;
  border-radius: 8px;
  overflow: hidden;
  background: var(--color-bg-b1);
  color: var(--color-text-t1);
  text-decoration: none;
  cursor: pointer;
}

.vsc-cover-wrap {
  position: relative;
  width: 100%;
  aspect-ratio: 259 / 364;
  overflow: hidden;
  background: var(--color-bg-b2);
}

.vsc-cover {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
  transition: transform 0.25s ease;
}

.vsc-item:hover .vsc-cover {
  transform: scale(1.03);
}

.vsc-duration {
  position: absolute;
  right: 8px;
  bottom: 8px;
  padding: 2px 6px;
  border-radius: 3px;
  background: rgba(0, 0, 0, 0.42);
  color: #fff;
  font-size: 11px;
  line-height: 16px;
}

.vsc-info {
  min-height: 57px;
  padding: 9px 10px;
  box-sizing: border-box;
}

.vsc-card-title {
  font-size: 14px;
  line-height: 20px;
  font-weight: 500;
  color: var(--color-text-t1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vsc-card-subtitle {
  margin-top: 3px;
  font-size: 12px;
  line-height: 17px;
  color: var(--color-text-t3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vsc-footer-loading {
  padding: 26px 0 8px;
  display: flex;
  justify-content: center;
}

.vsc-end {
  padding: 28px 0 10px;
  text-align: center;
  font-size: 13px;
  color: var(--color-text-t3);
}

.vsc-hover-preview {
  position: fixed;
  z-index: 700;
  border-radius: 16px;
  overflow: hidden;
  background: rgb(22, 24, 35);
  color: #fff;
  box-shadow: 0 0 24px rgba(0, 0, 0, 0.6);
  transform-origin: center center;
  animation: vsChannelPreviewIn 0.2s ease backwards;
}

@keyframes vsChannelPreviewIn {
  from {
    opacity: 0;
    transform: scale(0.82);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

.vsc-preview-media {
  width: 100%;
  aspect-ratio: 16 / 9;
  background: #000;
  overflow: hidden;
}

.vsc-preview-video {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
  background: #000;
}

.vsc-preview-body {
  padding: 14px 16px 16px;
}

.vsc-preview-title {
  font-size: 16px;
  line-height: 22px;
  font-weight: 600;
  color: #fff;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vsc-preview-desc {
  margin-top: 8px;
  margin-bottom: 14px;
  font-size: 13px;
  line-height: 21px;
  color: rgba(255, 255, 255, 0.72);
  word-break: break-word;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 6;
  overflow: hidden;
}

.vsc-preview-watch {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 40px;
  border-radius: 6px;
  background: #fe2c55;
  color: #fff;
  font-size: 15px;
  font-weight: 500;
  text-decoration: none;
  transition: background 0.18s ease;
}

.vsc-preview-watch:hover {
  background: #f5224d;
}
</style>
