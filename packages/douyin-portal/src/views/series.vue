<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import apis from '@/api/apis'
import ChannelTabs, { type ChannelTabItem } from '@/components/channel/ChannelTabs.vue'
import { formatCount, pickUrl } from '@/utils/channel-format'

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

const router = useRouter()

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

async function loadPage(reset = false) {
  if (loadingMore.value) return
  if (!reset && !hasMore.value) return
  loadingMore.value = true
  try {
    const currentOffset = reset ? 0 : offset.value
    const res: any = await apis.getSeriesCardFeed(currentOffset, PAGE_SIZE)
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
    loadingMore.value = false
  }
}

function openDetail(card: SeriesCard) {
  if (!card.id) return
  const query = card.awemeId ? { aweme_id: card.awemeId } : undefined
  router.push({ path: `/drama/${card.id}`, query })
}

function onSeriesScroll(e: Event) {
  const el = e.target as HTMLElement
  scrollEl = el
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

async function init() {
  loading.value = true
  errorMsg.value = ''
  try {
    await loadPage(true)
    await handleTabChange()
    if (!seriesList.value.length) errorMsg.value = '暂时没有获取到短剧内容，请稍后重试'
  } catch (e: any) {
    errorMsg.value = e?.message || '短剧加载失败，请稍后重试'
  } finally {
    loading.value = false
  }
}

watch(activeTab, () => {
  handleTabChange()
  nextTick(() => {
    if (scrollEl) scrollEl.scrollTop = 0
  })
})

onMounted(init)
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
            @click="openDetail(card)"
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
              <div class="series-hover-mask">
                <span class="series-play-icon">
                  <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor">
                    <path d="M8 5.5v13l11-6.5-11-6.5z" />
                  </svg>
                </span>
              </div>
            </div>
            <div class="series-card-title">{{ card.name }}</div>
            <div class="series-card-meta">
              <span class="series-tag">{{ card.displayTag }}</span>
              <template v-if="card.statusDesc">
                <span class="meta-dot">·</span>
                <span>{{ card.statusDesc }}</span>
              </template>
            </div>
          </button>
        </div>
        <div v-else class="series-empty">
          <span>该分类暂时没有短剧</span>
          <button type="button" @click="activeTab = 'recommend'">返回推荐</button>
        </div>

        <div class="series-load-footer">
          <span v-if="loadingMore">加载中...</span>
        </div>
      </template>

      <div v-else class="series-error">
        <span>{{ errorMsg }}</span>
        <button type="button" @click="init">重新加载</button>
      </div>
    </div>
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
  padding: 14px 28px 0;
}

.series-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 10px 28px 30px;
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
  grid-template-columns: repeat(8, minmax(0, 1fr));
  gap: 22px 18px;
}

.series-card {
  border: 0;
  padding: 0;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
  min-width: 0;
  font-family: inherit;
}

.series-cover-wrap {
  position: relative;
  width: 100%;
  aspect-ratio: 2 / 3;
  border-radius: 5px;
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
  height: 30%;
  background: linear-gradient(180deg, transparent, rgba(0, 0, 0, 0.55));
  pointer-events: none;
}

.series-play-count {
  position: absolute;
  left: 8px;
  bottom: 7px;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 12px;
  line-height: 16px;
  color: #fff;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.6);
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

.series-card-title {
  margin-top: 7px;
  font-size: 14px;
  line-height: 20px;
  color: var(--color-text-t1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.series-card-meta {
  margin-top: 2px;
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  line-height: 17px;
  color: var(--color-text-t4);
  overflow: hidden;
  white-space: nowrap;
}

.series-tag {
  max-width: 88px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.series-load-footer {
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: var(--color-text-t4);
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

.series-empty button,
.series-error button {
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
  .series-grid { grid-template-columns: repeat(6, minmax(0, 1fr)); }
}

@media (max-width: 1100px) {
  .series-top-tabs { padding: 12px 20px 0; }
  .series-scroll { padding: 8px 20px 28px; }
  .series-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}

@media (max-width: 700px) {
  .series-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
