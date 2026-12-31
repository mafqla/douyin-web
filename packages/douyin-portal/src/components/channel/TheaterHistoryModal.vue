<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import apis from '@/api/apis'
import type { IAwemeInfo } from '@/api/tyeps/common/aweme'
import type { ILVideoHistoryItem } from '@/api/tyeps/request_response/vsRecord'

type HistoryTab = 'video' | 'vs'

interface HistoryRow {
  key: string
  kind: HistoryTab
  title: string
  cover: string
  duration: string
  hasUpdate: boolean
  updateText: string
  progress: number | null
  author: string
  raw: ILVideoHistoryItem | IAwemeInfo
}

interface HistoryGroup {
  label: string
  rows: HistoryRow[]
}

const emit = defineEmits<{
  close: []
  clearLocal: []
}>()

const router = useRouter()
const scrollRef = ref<HTMLElement | null>(null)

const tabs: { key: HistoryTab; label: string }[] = [
  { key: 'video', label: '历史视频' },
  { key: 'vs', label: '影视综' }
]
const activeTab = ref<HistoryTab>('vs')

const vsItems = ref<ILVideoHistoryItem[]>([])
const vsCursor = ref(0)
const vsHasMore = ref(true)
const videoItems = ref<IAwemeInfo[]>([])
const videoDateMap = ref<Record<string, number>>({})
const videoCursor = ref(0)
const videoHasMore = ref(true)

const loadedTabs = ref<Record<HistoryTab, boolean>>({ video: false, vs: false })
const clearedTabs = ref<Record<HistoryTab, boolean>>({ video: false, vs: false })
const tabLoading = ref<Record<HistoryTab, boolean>>({ video: false, vs: false })
const errorText = ref('')

function normalizeTimestamp(value: number | undefined | null): number {
  if (!value || !Number.isFinite(Number(value))) return 0
  const num = Number(value)
  return num > 9999999999 ? num : num * 1000
}

function formatDateLabel(timestamp: number): string {
  if (!timestamp) return '最近'
  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return '最近'
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  const diffDays = Math.round((today - target) / 86400000)
  if (diffDays === 0) return '今天'
  if (diffDays === 1) return '昨天'
  if (date.getFullYear() === now.getFullYear()) {
    return `${date.getMonth() + 1}月${date.getDate()}日`
  }
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`
}

function formatDuration(msec: number): string {
  const total = Math.max(0, Math.floor(Number(msec || 0) / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function vsTitle(item: ILVideoHistoryItem): string {
  const title = [item.title_before, item.title_after].filter(Boolean).join(' | ')
  return title || item.title || '影视综'
}

function videoTitle(item: IAwemeInfo): string {
  const raw: any = item
  const desc = String(raw.desc || raw.item_title || raw.preview_title || '').replace(/\s+/g, ' ').trim()
  return desc || '视频'
}

function videoCover(item: IAwemeInfo): string {
  const raw: any = item
  const video = raw.video || {}
  const direct =
    video?.cover?.url_list?.[0] ||
    video?.origin_cover?.url_list?.[0] ||
    video?.dynamic_cover?.url_list?.[0] ||
    raw.images?.[0]?.url_list?.[0] ||
    raw.origin_images?.[0]?.url_list?.[0] ||
    ''
  return direct
}

function videoAuthor(item: IAwemeInfo): string {
  const raw: any = item
  return raw?.author?.nickname || raw?.author?.unique_id || ''
}

function vsRow(item: ILVideoHistoryItem): HistoryRow {
  return {
    key: `vs-${item.episode_id || item.album_id || item.title}`,
    kind: 'vs',
    title: vsTitle(item),
    cover: item.cover_url || '',
    duration: formatDuration(item.msec),
    hasUpdate: !!item.has_update,
    updateText: item.updated_episode || '',
    progress: Number.isFinite(Number(item.progress)) ? Math.max(0, Math.min(100, Number(item.progress))) : 0,
    author: '',
    raw: item
  }
}

function videoRow(item: IAwemeInfo): HistoryRow {
  const raw: any = item
  const durationMs = Number(raw?.video?.duration || 0)
  return {
    key: `video-${raw.aweme_id}`,
    kind: 'video',
    title: videoTitle(item),
    cover: videoCover(item),
    duration: durationMs > 0 ? formatDuration(durationMs) : '',
    hasUpdate: false,
    updateText: '',
    progress: null,
    author: videoAuthor(item),
    raw: item
  }
}

function getVideoDate(item: IAwemeInfo): number {
  const raw: any = item
  const value = videoDateMap.value[raw.aweme_id]
  return normalizeTimestamp(value)
}

function getVsDate(item: ILVideoHistoryItem): number {
  return normalizeTimestamp(item.play_time)
}

const activeItems = computed(() => (activeTab.value === 'vs' ? vsItems.value : videoItems.value))

const groups = computed<HistoryGroup[]>(() => {
  const result: HistoryGroup[] = []
  if (activeTab.value === 'vs') {
    vsItems.value.forEach((item) => {
      const label = formatDateLabel(getVsDate(item))
      const last = result[result.length - 1]
      if (last && last.label === label) {
        last.rows.push(vsRow(item))
      } else {
        result.push({ label, rows: [vsRow(item)] })
      }
    })
  } else {
    videoItems.value.forEach((item) => {
      const label = formatDateLabel(getVideoDate(item))
      const last = result[result.length - 1]
      if (last && last.label === label) {
        last.rows.push(videoRow(item))
      } else {
        result.push({ label, rows: [videoRow(item)] })
      }
    })
  }
  return result
})

const activeLoading = computed(() => tabLoading.value[activeTab.value])
const initialLoading = computed(() => activeLoading.value && activeItems.value.length === 0)
const loadingMore = computed(() => activeLoading.value && activeItems.value.length > 0)
const activeHasMore = computed(() => (activeTab.value === 'vs' ? vsHasMore.value : videoHasMore.value))
const showFooter = computed(
  () => groups.value.length > 0 && !activeLoading.value && !activeHasMore.value
)

function hasMoreFor(tab: HistoryTab): boolean {
  return tab === 'vs' ? vsHasMore.value : videoHasMore.value
}

async function loadMore(tab: HistoryTab) {
  if (tabLoading.value[tab] || clearedTabs.value[tab] || !hasMoreFor(tab)) return
  tabLoading.value[tab] = true
  if (activeTab.value === tab) errorText.value = ''
  try {
    if (tab === 'vs') {
      const res: any = await apis.getUserRecordVs(20, vsCursor.value)
      if (clearedTabs.value[tab]) return
      const list: ILVideoHistoryItem[] = Array.isArray(res?.lvideo_history_list)
        ? res.lvideo_history_list
        : []
      const seen = new Set(vsItems.value.map((item) => `${item.episode_id}-${item.album_id}`))
      const next = list.filter((item) => {
        const key = `${item.episode_id}-${item.album_id}`
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
      vsItems.value = [...vsItems.value, ...next]
      const nextCursor = Number(res?.cursor)
      vsCursor.value = Number.isFinite(nextCursor) ? nextCursor : vsCursor.value + list.length
      vsHasMore.value = !!res?.has_more && list.length > 0
    } else {
      const res: any = await apis.getUserRecordVideo(20, videoCursor.value)
      if (clearedTabs.value[tab]) return
      const list: IAwemeInfo[] = Array.isArray(res?.aweme_list) ? res.aweme_list : []
      const seen = new Set(videoItems.value.map((item: any) => item.aweme_id))
      const next = list.filter((item: any) => {
        if (seen.has(item.aweme_id)) return false
        seen.add(item.aweme_id)
        return true
      })
      videoItems.value = [...videoItems.value, ...next]
      videoDateMap.value = { ...videoDateMap.value, ...(res?.aweme_date || {}) }
      const nextCursor = Number(res?.max_cursor)
      videoCursor.value = Number.isFinite(nextCursor) ? nextCursor : videoCursor.value + list.length
      videoHasMore.value = !!res?.has_more && list.length > 0
    }
    loadedTabs.value[tab] = true
  } catch (err) {
    loadedTabs.value[tab] = true
    if (activeTab.value === tab) {
      errorText.value = '加载观看历史失败，请稍后重试'
    }
    if (tab === 'vs') vsHasMore.value = false
    else videoHasMore.value = false
  } finally {
    tabLoading.value[tab] = false
  }

  await nextTick()
  const scroller = scrollRef.value
  if (
    activeTab.value === tab &&
    scroller &&
    scroller.scrollHeight <= scroller.clientHeight + 4 &&
    hasMoreFor(tab) &&
    !tabLoading.value[tab] &&
    !clearedTabs.value[tab]
  ) {
    loadMore(tab)
  }
}

function ensureTabLoaded(tab: HistoryTab) {
  if (loadedTabs.value[tab] || clearedTabs.value[tab] || tabLoading.value[tab]) return
  loadedTabs.value[tab] = true
  loadMore(tab)
}

function switchTab(tab: HistoryTab) {
  if (activeTab.value === tab) return
  activeTab.value = tab
  errorText.value = ''
  nextTick(() => {
    if (scrollRef.value) scrollRef.value.scrollTop = 0
    ensureTabLoaded(tab)
  })
}

function reloadActive() {
  const tab = activeTab.value
  if (tabLoading.value[tab]) return
  loadedTabs.value[tab] = true
  if (tab === 'vs') {
    vsHasMore.value = true
  } else {
    videoHasMore.value = true
  }
  errorText.value = ''
  loadMore(tab)
}

function onScroll() {
  const el = scrollRef.value
  if (!el) return
  const tab = activeTab.value
  if (tabLoading.value[tab] || !hasMoreFor(tab) || clearedTabs.value[tab]) return
  if (el.scrollHeight - el.scrollTop - el.clientHeight <= 180) {
    loadMore(tab)
  }
}

function openRow(row: HistoryRow) {
  const raw: any = row.raw
  let href = ''
  if (row.kind === 'vs') {
    const id = raw.episode_id || raw.album_id
    if (!id) return
    href = router.resolve(`/vs/${id}`).href
  } else {
    const id = raw.aweme_id
    if (!id) return
    const isNote = Number(raw.aweme_type) === 68 && Number(raw.is_live_photo) !== 1
    href = router.resolve(`${isNote ? '/note' : '/video'}/${id}`).href
  }
  window.open(href, '_blank', 'noopener,noreferrer')
  emit('close')
}

function clearHistory() {
  clearedTabs.value = { video: true, vs: true }
  loadedTabs.value = { video: true, vs: true }
  vsItems.value = []
  videoItems.value = []
  videoDateMap.value = {}
  vsCursor.value = 0
  videoCursor.value = 0
  vsHasMore.value = false
  videoHasMore.value = false
  errorText.value = ''
  emit('clearLocal')
}

onMounted(() => {
  ensureTabLoaded(activeTab.value)
})
</script>

<template>
  <div class="vs-modal-mask" @click.self="emit('close')">
    <div class="history-modal" role="dialog" aria-modal="true" aria-label="观看历史">
      <div class="history-modal-header">
        <div class="history-tabs" role="tablist">
          <button
            v-for="tab in tabs"
            :key="tab.key"
            type="button"
            class="history-tab"
            :class="{ active: activeTab === tab.key }"
            role="tab"
            :aria-selected="activeTab === tab.key"
            @click="switchTab(tab.key)"
          >
            <span class="history-tab-label">{{ tab.label }}</span>
            <span v-if="activeTab === tab.key" class="history-tab-underline"></span>
          </button>
        </div>

        <div class="history-head-actions">
          <button
            type="button"
            class="history-icon-btn clear-btn"
            title="清空观看历史"
            aria-label="清空观看历史"
            @click="clearHistory"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
              <path
                d="M9.1 7V5.7a2.9 2.9 0 0 1 5.8 0V7"
                stroke="currentColor"
                stroke-width="1.7"
                stroke-linecap="round"
              />
              <rect
                x="4.2"
                y="7"
                width="15.6"
                height="4.1"
                rx="2.05"
                stroke="currentColor"
                stroke-width="1.7"
              />
              <path
                d="M5.7 11.1h12.6l-1.15 7.1a1.55 1.55 0 0 1-1.53 1.3H8.38a1.55 1.55 0 0 1-1.53-1.3L5.7 11.1Z"
                stroke="currentColor"
                stroke-width="1.7"
                stroke-linejoin="round"
              />
              <path
                d="M9.3 13.6v4M12 13.6v4M14.7 13.6v4"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
              />
            </svg>
          </button>
          <button
            type="button"
            class="history-icon-btn close-btn"
            title="关闭"
            aria-label="关闭"
            @click="emit('close')"
          >
            <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
              <path
                d="M2.5 2.5 13.5 13.5M13.5 2.5 2.5 13.5"
                stroke="currentColor"
                stroke-width="2.2"
                stroke-linecap="round"
              />
            </svg>
          </button>
        </div>
      </div>

      <div ref="scrollRef" class="history-body" @scroll.passive="onScroll">
        <div v-if="initialLoading" class="history-state">
          <Loading :show="true" :isShowText="false" />
        </div>

        <template v-else-if="groups.length">
          <div v-for="(group, groupIndex) in groups" :key="group.label" class="history-date-group">
            <div class="history-date-head">
              <span class="history-date-label">{{ group.label }}</span>
              <span
                v-if="groupIndex === 0"
                class="history-help"
                title="观看历史会按最近观看时间排序展示"
                aria-label="观看历史说明"
              >
                ?
              </span>
            </div>

            <div class="history-rows">
              <button
                v-for="row in group.rows"
                :key="row.key"
                type="button"
                class="history-row"
                @click="openRow(row)"
              >
                <div class="history-cover-wrap">
                  <img
                    v-if="row.cover"
                    class="history-cover"
                    :src="row.cover"
                    :alt="row.title"
                    loading="lazy"
                  />
                  <span v-if="row.duration" class="history-duration">{{ row.duration }}</span>
                </div>

                <div class="history-info">
                  <div class="history-title">{{ row.title }}</div>

                  <div v-if="row.kind === 'vs' && row.hasUpdate" class="history-update-row">
                    <span class="history-update-badge">有更新</span>
                    <span v-if="row.updateText" class="history-update-text">{{ row.updateText }}</span>
                  </div>

                  <div v-if="row.kind === 'vs'" class="history-progress-row">
                    <svg
                      class="history-hourglass"
                      viewBox="0 0 16 16"
                      width="13"
                      height="13"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M3.1 2.2h9.8M3.1 13.8h9.8"
                        stroke="currentColor"
                        stroke-width="1.3"
                        stroke-linecap="round"
                      />
                      <path
                        d="M4.2 2.2c0 2.7 1.1 4.3 3.8 5.8-2.7 1.5-3.8 3.1-3.8 5.8M11.8 2.2c0 2.7-1.1 4.3-3.8 5.8 2.7 1.5 3.8 3.1 3.8 5.8"
                        stroke="currentColor"
                        stroke-width="1.3"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                      />
                      <path
                        d="M5.7 4.2c.6.7 1.3 1.1 2.3 1.4"
                        stroke="currentColor"
                        stroke-width="1.1"
                        stroke-linecap="round"
                      />
                    </svg>
                    <span>观看到{{ row.progress ?? 0 }}%</span>
                  </div>

                  <div v-else-if="row.author" class="history-progress-row history-author-row">
                    <span class="history-author">@{{ row.author }}</span>
                  </div>
                </div>
              </button>
            </div>
          </div>

          <div v-if="loadingMore" class="history-more-loading">
            <Loading :show="true" :isShowText="false" />
          </div>
          <div v-if="showFooter" class="history-footer">暂时没有更多了</div>
        </template>

        <div v-else-if="errorText" class="history-state history-state-error">
          <span>{{ errorText }}</span>
          <button type="button" class="history-retry" @click="reloadActive">重新加载</button>
        </div>

        <div v-else class="history-empty">
          <svg viewBox="0 0 64 64" width="44" height="44" fill="none" aria-hidden="true">
            <circle cx="32" cy="32" r="23" stroke="currentColor" stroke-opacity=".28" stroke-width="2" />
            <path
              d="M32 19v13l8 5"
              stroke="currentColor"
              stroke-opacity=".5"
              stroke-width="2"
              stroke-linecap="round"
            />
          </svg>
          <span>还没有观看记录</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.vs-modal-mask {
  position: fixed;
  inset: 0;
  z-index: 520;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  box-sizing: border-box;
  background: rgba(0, 0, 0, 0.85);
}

.history-modal {
  width: 560px;
  max-width: 100%;
  height: 577px;
  max-height: 100%;
  display: flex;
  flex-direction: column;
  border-radius: 16px;
  background: var(--color-bg-b1);
  color: var(--color-text-t1);
  overflow: hidden;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.45);
  box-sizing: border-box;
}

.history-modal-header {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 27px 40px 0 32px;
}

.history-tabs {
  display: flex;
  align-items: flex-start;
  gap: 35px;
}

.history-tab {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-text-t2);
  font-family: inherit;
  font-size: 20px;
  line-height: 27px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: color 0.16s ease;
}

.history-tab:hover {
  color: var(--color-text-t1);
}

.history-tab.active {
  color: var(--color-text-t0);
  font-weight: 600;
}

.history-tab-label {
  display: block;
}

.history-tab-underline {
  width: 18px;
  height: 3px;
  margin-top: 12px;
  border-radius: 2px;
  background: var(--color-primary-default);
}

.history-head-actions {
  display: flex;
  align-items: center;
  gap: 16px;
  padding-bottom: 12px;
}

.history-icon-btn {
  width: 20px;
  height: 20px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-text-t3);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: color 0.16s ease, opacity 0.16s ease;
}

.history-icon-btn:hover {
  color: var(--color-text-t1);
}

.history-icon-btn.clear-btn {
  color: var(--color-text-t3);
}

.history-icon-btn.close-btn {
  color: var(--color-text-t2);
  opacity: 0.84;
}

.history-icon-btn.close-btn:hover {
  opacity: 1;
  color: var(--color-text-t0);
}

.history-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 15px 0 23px;
  box-sizing: border-box;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.16) transparent;
}

.history-body::-webkit-scrollbar {
  width: 6px;
}

.history-body::-webkit-scrollbar-thumb {
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.16);
}

.history-body::-webkit-scrollbar-track {
  background: transparent;
}

.history-date-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 20px;
  padding: 0 45px;
  box-sizing: border-box;
}

.history-date-label {
  color: var(--color-text-t2);
  opacity: 0.82;
  font-size: 15px;
  line-height: 20px;
  font-weight: 500;
}

.history-help {
  width: 15px;
  height: 15px;
  border-radius: 50%;
  background: var(--color-text-t4);
  color: var(--color-bg-b1);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-family: Arial, sans-serif;
  font-size: 11px;
  line-height: 1;
  font-weight: 700;
  cursor: help;
  user-select: none;
  flex: 0 0 auto;
}

.history-rows {
  margin-top: 13px;
  padding: 0 33px;
  box-sizing: border-box;
}

.history-row {
  width: 100%;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 0 0 27px;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
  font-family: inherit;
}

.history-cover-wrap {
  position: relative;
  width: 160px;
  height: 90px;
  flex: 0 0 160px;
  border-radius: 7px;
  overflow: hidden;
  background: var(--color-bg-b2);
}

.history-cover {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
}

.history-duration {
  position: absolute;
  right: 7px;
  bottom: 3px;
  color: #fff;
  font-size: 11px;
  line-height: 15px;
  letter-spacing: 0.3px;
  font-weight: 500;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.9);
  pointer-events: none;
}

.history-info {
  flex: 1;
  min-width: 0;
  height: 90px;
  display: flex;
  flex-direction: column;
  padding-top: 4px;
  box-sizing: border-box;
}

.history-title {
  color: var(--color-text-t1);
  font-size: 14px;
  line-height: 21px;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.history-row:hover .history-title {
  color: var(--color-text-t0);
}

.history-update-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 7px;
}

.history-update-badge {
  height: 20px;
  padding: 0 5px;
  border-radius: 3px;
  background: #ff2c55;
  color: #fff;
  font-size: 12px;
  line-height: 20px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  white-space: nowrap;
}

.history-update-text {
  color: var(--color-text-t2);
  opacity: 0.8;
  font-size: 12px;
  line-height: 17px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.history-progress-row {
  margin-top: auto;
  display: flex;
  align-items: center;
  gap: 3px;
  color: var(--color-text-t2);
  opacity: 0.8;
  font-size: 12px;
  line-height: 17px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.history-hourglass {
  flex: 0 0 auto;
  display: block;
}

.history-author-row {
  padding-bottom: 3px;
}

.history-author {
  font-size: 12px;
  line-height: 17px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.history-more-loading {
  height: 50px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.history-footer {
  padding-top: 47px;
  text-align: center;
  color: var(--color-text-t2);
  opacity: 0.8;
  font-size: 12px;
  line-height: 17px;
}

.history-state,
.history-empty {
  height: 100%;
  min-height: 220px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: var(--color-text-t3);
  font-size: 12px;
}

.history-state-error {
  gap: 12px;
}

.history-retry {
  height: 28px;
  padding: 0 14px;
  border: 1px solid var(--color-line-l2);
  border-radius: 5px;
  background: var(--color-secondary-default);
  color: var(--color-text-t1);
  font-size: 12px;
  font-family: inherit;
  cursor: pointer;
}

.history-retry:hover {
  background: var(--color-secondary-hover);
}

@media (max-width: 600px) {
  .history-modal-header {
    padding: 22px 22px 0 22px;
  }

  .history-tabs {
    gap: 22px;
  }

  .history-tab {
    font-size: 18px;
  }

  .history-date-head {
    padding: 0 24px;
  }

  .history-rows {
    padding: 0 20px;
  }

  .history-cover-wrap {
    width: 140px;
    height: 79px;
    flex-basis: 140px;
  }

  .history-info {
    height: 79px;
  }

  .history-title {
    font-size: 13px;
    line-height: 20px;
  }
}
</style>
