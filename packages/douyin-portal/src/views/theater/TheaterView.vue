<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import apis from '@/api/apis'
import TheaterHistoryModal from '@/views/channel/components/TheaterHistoryModal.vue'
import ErrorPage from '@/components/base/error-page/ErrorPage.vue'
import { videosCtrolStore } from '@/stores/videosControl'
import {
  THEATER_CATEGORIES,
  getTheaterChannelKey,
  normalizeTheaterCard,
  type TheaterCard
} from '@/utils/theaterFormat'

type VsCard = TheaterCard

interface VsSection {
  key: string
  type: number
  title: string
  subtitle: string
  color: string
  items: VsCard[]
}

const router = useRouter()
const control = videosCtrolStore()
const loading = ref(true)
const errorMsg = ref('')
const sectionsMap = ref<Record<number, VsCard[]>>({})
const historyVisible = ref(false)
const historyList = ref<VsCard[]>([])
const HISTORY_KEY = 'douyin_vs_watch_history'

const hoveredCard = ref<VsCard | null>(null)
const hoverPreviewStyle = ref<Record<string, string>>({})
const scrollRef = ref<HTMLElement | null>(null)
let hoverShowTimer: ReturnType<typeof setTimeout> | null = null
let hoverHideTimer: ReturnType<typeof setTimeout> | null = null

const categoryConfig = THEATER_CATEGORIES
const hotList = computed(() => {
  const order = [4, 2, 1, 5, 3]
  const lists = order.map((t) => sectionsMap.value[t] || [])
  const result: VsCard[] = []
  const used = new Set<string>()
  let idx = 0
  while (result.length < 10) {
    let added = false
    for (const list of lists) {
      const card = list[idx]
      if (card && !used.has(card.id)) {
        used.add(card.id)
        result.push(card)
        added = true
        if (result.length >= 10) break
      }
    }
    if (!added && lists.every((l) => !l[idx])) break
    idx += 1
    if (idx > 12) break
  }
  return result
})

const categorySections = computed<VsSection[]>(() =>
  categoryConfig.map((cfg) => ({
    ...cfg,
    items: sectionsMap.value[cfg.type] || []
  }))
)

function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY)
    const arr = raw ? JSON.parse(raw) : []
    historyList.value = Array.isArray(arr) ? arr : []
  } catch {
    historyList.value = []
  }
}

function saveHistory(card: VsCard) {
  const next = [card, ...historyList.value.filter((item) => item.id !== card.id)].slice(0, 20)
  historyList.value = next
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next))
  } catch {
    // ignore storage errors
  }
}

function clearHistory() {
  historyList.value = []
  try {
    localStorage.removeItem(HISTORY_KEY)
  } catch {
    // ignore storage errors
  }
}

function openDetail(card: VsCard) {
  saveHistory(card)
  const id = card.episodeId || card.awemeId || card.id
  if (id) {
    const href = router.resolve(`/vs/${id}`).href
    window.open(href, '_blank', 'noopener,noreferrer')
  }
}

function clearHoverTimer() {
  if (hoverHideTimer) {
    clearTimeout(hoverHideTimer)
    hoverHideTimer = null
  }
  if (hoverShowTimer) {
    clearTimeout(hoverShowTimer)
    hoverShowTimer = null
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

function showCardPreview(card: VsCard, event: MouseEvent) {
  clearHoverTimer()
  const target = event.currentTarget as HTMLElement | null
  if (!target) return
  hoverShowTimer = setTimeout(() => {
    hoverPreviewStyle.value = computePreviewStyle(target)
    hoveredCard.value = card
  }, 100)
}

function scheduleHidePreview() {
  clearHoverTimer()
  hoverHideTimer = setTimeout(() => {
    hoveredCard.value = null
  }, 140)
}

function hidePreviewNow() {
  clearHoverTimer()
  hoveredCard.value = null
}

function onPreviewWheel(event: WheelEvent) {
  const scroller = scrollRef.value
  hidePreviewNow()
  if (!scroller) return
  scroller.scrollBy({ top: event.deltaY, left: event.deltaX })
}

function cancelHoverHide() {
  if (hoverHideTimer) {
    clearTimeout(hoverHideTimer)
    hoverHideTimer = null
  }
}

function getChannelHref(key: string) {
  return router.resolve(`/vschannel/${getTheaterChannelKey({ key })}`).href
}

function openHistory() {
  loadHistory()
  historyVisible.value = true
}

async function fetchTheater() {
  loading.value = true
  errorMsg.value = ''
  const types = [4, 2, 1, 5, 3]
  const results = await Promise.allSettled(
    types.map((type) => apis.getLvideoTheaterFeed(type, 0, 12))
  )
  const map: Record<number, VsCard[]> = {}
  results.forEach((res, i) => {
    const type = types[i]
    if (res.status !== 'fulfilled') return
    const value: any = res.value
    const list = value?.aweme_list || value?.data?.aweme_list || []
    const seen = new Set<string>()
    const cards: VsCard[] = []
    ;(Array.isArray(list) ? list : []).forEach((item: any) => {
      const card = normalizeTheaterCard(item, type)
      if (!card.id || !card.cover || seen.has(card.id)) return
      seen.add(card.id)
      cards.push(card)
    })
    map[type] = cards
  })
  sectionsMap.value = map
  if (!Object.keys(map).length) {
    errorMsg.value = '暂时无法获取放映厅内容，请稍后重试'
  }
  loading.value = false
}

onMounted(() => {
  loadHistory()
  fetchTheater()
})

watch(
  () => control.refreshVersion,
  (newVal, oldVal) => {
    if (oldVal !== undefined) {
      hidePreviewNow()
      scrollRef.value?.scrollTo({ top: 0 })
      fetchTheater()
    }
  }
)

onBeforeUnmount(() => {
  clearHoverTimer()
})
</script>

<template>
  <div class="theater-page">
    <div ref="scrollRef" class="theater-scroll" @scroll.passive="hidePreviewNow">
      <div class="category-entry-grid">
        <a
          v-for="cfg in categoryConfig"
          :key="cfg.key"
          class="category-entry"
          :href="getChannelHref(cfg.key)"
          target="_blank"
          rel="noopener noreferrer"
        >
          <span class="entry-title">{{ cfg.title }}</span>
          <span class="entry-subtitle">{{ cfg.subtitle }}</span>
        </a>

        <button type="button" class="history-entry" @click="openHistory">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none">
            <circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="1.6" />
            <path d="M12 7.5V12l3 2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          <span>观看历史</span>
        </button>
      </div>

      <div v-if="loading" class="theater-loading">
        <Loading :show="true" :isShowText="true" :center="true" />
      </div>

      <template v-else-if="!errorMsg">
        <section class="vs-section">
          <div class="vs-section-head">
            <h2 class="vs-section-title">热门推荐</h2>
          </div>
          <div class="poster-grid">
            <div
              v-for="card in hotList"
              :key="`hot-${card.id}`"
              class="poster-item"
              @mouseenter="showCardPreview(card, $event)"
              @mouseleave="scheduleHidePreview"
            >
              <button type="button" class="poster-card" @click="openDetail(card)">
                <div class="poster-cover-wrap">
                  <img class="poster-cover" :src="card.cover" :alt="card.title" loading="lazy" />
                  <span v-if="card.labelText" class="poster-duration">{{ card.labelText }}</span>
                  <div class="poster-hover-mask">
                    <span class="poster-play-btn">
                      <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor">
                        <path d="M8 5.5v13l11-6.5-11-6.5z" />
                      </svg>
                    </span>
                  </div>
                </div>
                <div class="poster-info">
                  <div class="poster-title">{{ card.title }}</div>
                  <div class="poster-subtitle">{{ card.subtitle }}</div>
                </div>
              </button>
            </div>
          </div>
        </section>

        <section
          v-for="section in categorySections"
          :id="`vs-section-${section.type}`"
          :key="section.key"
          class="vs-section"
        >
          <div class="vs-section-head">
            <h2 class="vs-section-title">{{ section.title }}</h2>
            <a
              v-if="section.items.length"
              class="vs-more-btn"
              :href="getChannelHref(section.key)"
              target="_blank"
              rel="noopener noreferrer"
            >
              更多
              <svg viewBox="0 0 16 16" width="12" height="12" fill="none">
                <path d="M6 3.5L10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </a>
          </div>
          <div v-if="section.items.length" class="poster-grid">
            <div
              v-for="card in section.items.slice(0, 5)"
              :key="`${section.key}-${card.id}`"
              class="poster-item"
              @mouseenter="showCardPreview(card, $event)"
              @mouseleave="scheduleHidePreview"
            >
              <button type="button" class="poster-card" @click="openDetail(card)">
                <div class="poster-cover-wrap">
                  <img class="poster-cover" :src="card.cover" :alt="card.title" loading="lazy" />
                  <span v-if="card.labelText" class="poster-duration">{{ card.labelText }}</span>
                  <div class="poster-hover-mask">
                    <span class="poster-play-btn">
                      <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor">
                        <path d="M8 5.5v13l11-6.5-11-6.5z" />
                      </svg>
                    </span>
                  </div>
                </div>
                <div class="poster-info">
                  <div class="poster-title">{{ card.title }}</div>
                  <div class="poster-subtitle">{{ card.subtitle }}</div>
                </div>
              </button>
            </div>
          </div>
          <div v-else class="section-empty">该分类暂无内容</div>
        </section>
      </template>

      <div v-else class="theater-error">
        <ErrorPage
          :show="false"
          variant="inline"
          image="serverError-image"
          title="加载失败"
          description="请稍后重试"
          :showRetry="true"
          retryText="重新加载"
          @retry="fetchTheater"
        />
      </div>
    </div>

    <TheaterHistoryModal
      v-if="historyVisible"
      @close="historyVisible = false"
      @clear-local="clearHistory"
    />

    <Teleport to="body">
      <div
        v-if="hoveredCard"
        class="vs-hover-preview"
        :style="hoverPreviewStyle"
        @mouseenter="cancelHoverHide"
        @mouseleave="scheduleHidePreview"
        @wheel.prevent="onPreviewWheel"
      >
        <div class="vs-preview-media">
          <video
            :key="`preview-${hoveredCard.id}`"
            class="vs-preview-video"
            :src="hoveredCard.previewUrl"
            :poster="hoveredCard.cover"
            autoplay
            muted
            loop
            playsinline
            preload="auto"
          ></video>
        </div>
        <div class="vs-preview-body">
          <div class="vs-preview-title">{{ hoveredCard.title }}</div>
          <div class="vs-preview-desc">{{ hoveredCard.desc || hoveredCard.subtitle || '暂无简介' }}</div>
          <button type="button" class="vs-preview-watch" @click.stop="openDetail(hoveredCard)">去观看</button>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.theater-page {
  position: relative;
  height: 100%;
  overflow: hidden;
  color: var(--color-text-t1);
  background: var(--color-bg-b0);
}

.theater-scroll {
  height: 100%;
  overflow-y: auto;
  padding: 24px 40px 40px;
  box-sizing: border-box;
  scrollbar-gutter: stable;
}

.category-entry-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr)) 88px;
  gap: 14px;
  margin-bottom: 26px;
}

.category-entry,
.history-entry {
  height: 86px;
  border: 0;
  border-radius: 8px;
  background: var(--color-secondary-default);
  color: var(--color-text-t1);
  cursor: pointer;
  font-family: inherit;
  text-decoration: none;
  box-sizing: border-box;
}

.history-entry {
  transition: background 0.18s ease;
}

.category-entry {
  transition: background 0.18s ease, transform 0.3s ease;
  will-change: transform;
}

.category-entry:hover {
  background: var(--color-secondary-hover);
  transform: scale(1.09);
}

.history-entry:hover {
  background: var(--color-secondary-hover);
}

.category-entry {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
}

.entry-title {
  font-size: 16px;
  line-height: 22px;
  font-weight: 500;
  color: var(--color-text-t1);
}

.entry-subtitle {
  font-size: 12px;
  line-height: 17px;
  color: var(--color-text-t3);
}

.history-entry {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  font-size: 11px;
  color: var(--color-text-t2);
}

.theater-loading {
  height: 60vh;
  display: flex;
  align-items: center;
  justify-content: center;
}

.vs-section {
  margin-bottom: 34px;
  scroll-margin-top: 16px;
}

.vs-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.vs-section-title {
  margin: 0;
  font-size: 16px;
  line-height: 22px;
  font-weight: 600;
  color: var(--color-text-t1);
}

.vs-more-btn {
  border: 0;
  background: transparent;
  padding: 0;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 12px;
  line-height: 18px;
  color: var(--color-text-t3);
  cursor: pointer;
  font-family: inherit;
  text-decoration: none;
}

.vs-more-btn:hover {
  color: var(--color-text-t2);
}

.poster-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 16px;
}

.poster-item {
  position: relative;
  min-width: 0;
}

.poster-item:hover {
  z-index: 5;
}

.poster-card {
  width: 100%;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 0;
  border: 0;
  border-radius: 4px;
  overflow: hidden;
  background: var(--color-bg-b1);
  color: var(--color-text-t1);
  text-align: left;
  cursor: pointer;
  font-family: inherit;
}

.poster-cover-wrap {
  position: relative;
  width: 100%;
  aspect-ratio: 259 / 364;
  overflow: hidden;
  background: var(--color-bg-b2);
}

.poster-cover {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
  transition: transform 0.25s ease;
}

.poster-item:hover .poster-cover {
  transform: scale(1.03);
}

.poster-duration {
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

.poster-hover-mask {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.25);
  opacity: 0;
  transition: opacity 0.18s ease;
}

.poster-item:hover .poster-hover-mask {
  opacity: 1;
}

.poster-play-btn {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.55);
  background: rgba(0, 0, 0, 0.5);
  color: #fff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding-left: 2px;
  box-sizing: border-box;
}

.poster-info {
  min-height: 57px;
  padding: 9px 10px 9px;
  box-sizing: border-box;
}

.poster-title {
  font-size: 14px;
  line-height: 20px;
  font-weight: 500;
  color: var(--color-text-t1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.poster-subtitle {
  margin-top: 3px;
  font-size: 12px;
  line-height: 17px;
  color: var(--color-text-t3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vs-hover-preview {
  position: fixed;
  z-index: 700;
  border-radius: 16px;
  overflow: hidden;
  background: rgb(22, 24, 35);
  color: #fff;
  box-shadow: 0 0 24px rgba(0, 0, 0, 0.6);
  transform-origin: center center;
  animation: vsPreviewIn 0.2s ease backwards;
}

@keyframes vsPreviewIn {
  from {
    opacity: 0;
    transform: scale(0.82);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

.vs-preview-media {
  width: 100%;
  aspect-ratio: 16 / 9;
  background: #000;
  overflow: hidden;
}

.vs-preview-video {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
  background: #000;
}

.vs-preview-body {
  padding: 14px 16px 16px;
}

.vs-preview-title {
  font-size: 16px;
  line-height: 22px;
  font-weight: 600;
  color: #fff;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vs-preview-desc {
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

.vs-preview-watch {
  width: 100%;
  height: 40px;
  border: 0;
  border-radius: 6px;
  background: #fe2c55;
  color: #fff;
  font-size: 15px;
  font-weight: 500;
  cursor: pointer;
  font-family: inherit;
  transition: background 0.18s ease;
}

.vs-preview-watch:hover {
  background: #f5224d;
}

.section-empty {
  height: 90px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  color: var(--color-text-t3);
}

.theater-error {
  height: 55vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  font-size: 14px;
  color: var(--color-text-t3);
}

.theater-error button,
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

@media (max-width: 1500px) {
  .poster-grid { grid-template-columns: repeat(6, minmax(0, 1fr)); }
}

@media (max-width: 1100px) {
  .theater-scroll { padding: 18px 20px 32px; }
  .category-entry-grid { grid-template-columns: repeat(3, minmax(0, 1fr)) 88px; }
  .poster-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}

@media (max-width: 700px) {
  .poster-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
