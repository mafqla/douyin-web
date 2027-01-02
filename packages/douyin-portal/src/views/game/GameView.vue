<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import apis from '@/api/apis'
import ChannelTabs, { type ChannelTabItem } from '@/views/channel/components/ChannelTabs.vue'
import ErrorPage from '@/components/base/error-page/ErrorPage.vue'
import { videosCtrolStore } from '@/stores/videosControl'
import { pickUrl } from '@/utils/channelFormat'

interface MiniGame {
  id: string
  name: string
  icon: string
  roundIcon: string
  summary: string
  players: string
  tagLabel: string
  schema: string
  raw: any
}

interface GameModule {
  id: string | number
  module_type: number
  module_name: string
  games: MiniGame[]
}

interface RankColumn {
  rank_name: string
  games: MiniGame[]
}

const loading = ref(true)
const errorMsg = ref('')
const control = videosCtrolStore()
const activeTab = ref<string>('recommend')
const scrollRef = ref<HTMLElement | null>(null)
const categories = ref<{ id: number; name: string }[]>([
  { id: 301, name: '休闲益智' },
  { id: 303, name: '拟真模拟' },
  { id: 300, name: '角色扮演' },
  { id: 304, name: '策略对抗' },
  { id: 302, name: '动作竞技' },
  { id: 305, name: '棋牌桌游' }
])
const hero = ref<any>(null)
const muted = ref(false)
const todayModule = ref<GameModule | null>(null)
const newModule = ref<GameModule | null>(null)
const rankColumns = ref<RankColumn[]>([])
const categoryModules = ref<{ id: string; name: string; games: MiniGame[] }[]>([])
const welfareList = ref<any[]>([])

const categoryGames = ref<MiniGame[]>([])
const categoryLoading = ref(false)
const categoryHasMore = ref(false)
const categoryNextOffset = ref(0)
const activeCategoryId = ref<number | null>(null)
let categoryRequestSeq = 0

const showClientModal = ref(false)
const modalSourceGame = ref<MiniGame | null>(null)
const toast = ref('')
let toastTimer: number | null = null
const shuffleOffset: Record<string, number> = { today: 0, new: 0 }
const shufflePending = ref<Record<string, boolean>>({ today: false, new: false })

const tabs = computed<ChannelTabItem[]>(() => [
  { label: '推荐', value: 'recommend' },
  ...categories.value.map((c) => ({ label: c.name, value: `cat-${c.id}` }))
])

const topTabs = computed(() => tabs.value)

const activeCategoryName = computed(() => {
  const id = activeCategoryId.value
  if (id === null) return '小游戏'
  return (
    categories.value.find((c) => c.id === id)?.name ||
    categoryModules.value.find((c) => String(c.id) === String(id))?.name ||
    '小游戏'
  )
})

function extractLabel(game: any, type: string): string {
  const sublabels = game?.sublabels || {}
  if (Array.isArray(sublabels)) {
    const hit = sublabels.find((s: any) => String(s?.labelType) === type)
    return hit?.label || ''
  }
  if (sublabels && typeof sublabels === 'object') {
    const hit = Object.values(sublabels).find((s: any) => String(s?.labelType) === type) as any
    if (hit?.label) return hit.label
    const first = Object.values(sublabels)[0] as any
    return first?.label || ''
  }
  return ''
}

function gameTagList(g: MiniGame): string[] {
  const raw: any = g.raw || {}
  const list = raw.tags || raw.tag_list || raw.game_tags || []
  if (Array.isArray(list)) {
    const tags = list
      .map((t: any) => (typeof t === 'string' ? t : t?.name || t?.tag || t?.label || ''))
      .filter(Boolean)
    if (tags.length) return tags.slice(0, 2)
  }
  return g.tagLabel ? [g.tagLabel] : []
}

function normalizeGame(g: any): MiniGame {
  if (!g) {
    return { id: '', name: '', icon: '', roundIcon: '', summary: '', players: '', tagLabel: '', schema: '', raw: {} }
  }
  const players = extractLabel(g, '3')
  const descLabel = extractLabel(g, '2')
  const tagLabel = extractLabel(g, '1')
  return {
    id: String(g.id || g.app_id || g.name || Math.random()),
    name: g.name || '小游戏',
    icon: pickUrl({ url_list: [g.icon] }) || (typeof g.icon === 'string' ? g.icon : ''),
    roundIcon: pickUrl({ url_list: [g.round_icon] }) || (typeof g.round_icon === 'string' ? g.round_icon : ''),
    summary: g.summary || descLabel || '',
    players,
    tagLabel,
    schema: g.schema || '',
    raw: g
  }
}

function normalizeGames(list: any): MiniGame[] {
  return (Array.isArray(list) ? list : []).map(normalizeGame).filter((g: MiniGame) => g.id && g.name)
}

function mergeGamesById(existing: MiniGame[], incoming: MiniGame[]): MiniGame[] {
  const map = new Map<string, MiniGame>()
  existing.forEach((g) => map.set(g.id, g))
  incoming.forEach((g) => map.set(g.id, g))
  return Array.from(map.values())
}

const categoryTabs = computed(() =>
  categoryModules.value
    .filter((c) => c.games.length)
    .map((c) => ({ label: c.name, value: `mod-${c.id}` }))
)

const allCategoryTabs = computed(() => [
  ...categoryTabs.value,
  ...categories.value.map((c) => ({ label: c.name, value: `cat-${c.id}` }))
])

const showToast = (text: string) => {
  toast.value = text
  if (toastTimer) window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    toast.value = ''
  }, 2200)
}

function openGame(game?: MiniGame | null) {
  modalSourceGame.value = game || null
  showClientModal.value = true
}

function closeModal() {
  showClientModal.value = false
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    closeModal()
    if (toast.value) toast.value = ''
  }
}

async function loadHome() {
  loading.value = true
  errorMsg.value = ''
  try {
    const [homeRes, catRes, modRes, rankRes] = await Promise.allSettled([
      apis.getMicrogameHome(),
      apis.getMicrogameCategories(),
      apis.getMicrogameModules(),
      apis.getMicrogameRank(['热门榜', '畅销榜'], 20, 0)
    ])

    if (homeRes.status === 'fulfilled') {
      const data: any = (homeRes.value as any)?.data || {}
      const items = data.module_items || []
      const top = items.find((it: any) => it.module_type === 15 || it.module_name === '顶部运营大卡')
      const res = top?.data?.resources?.[0] || null
      if (res) {
        const materialUrl = res.material_url || ''
        const isVideo = res.material_type === 2 || res.material_type === '2' || /\.(mp4|webm)(\?|$)/i.test(materialUrl)
        const cover = res.cover_url || (isVideo ? '' : materialUrl)
        hero.value = {
          name: res.name || '小游戏',
          summary: res.summary || '',
          cover,
          icon: res.icon || '',
          tag: res.tag || '热门推荐',
          src: isVideo ? materialUrl : cover,
          isVideo
        }
      }
    }

    if (catRes.status === 'fulfilled') {
      const list: any = (catRes.value as any)?.data?.categories || []
      const mapped = (Array.isArray(list) ? list : [])
        .map((c: any) => ({
          id: Number(c?.first_categories?.id || 0),
          name: c?.first_categories?.name || ''
        }))
        .filter((c: any) => c.id && c.name)
      if (mapped.length) categories.value = mapped
    }

    if (modRes.status === 'fulfilled') {
      const data: any = (modRes.value as any)?.data || {}
      const items = Array.isArray(data.module_items) ? data.module_items : []
      items.forEach((it: any) => {
        const payload = it.data || {}
        if (it.module_type === 16 || it.module_name === '今日推荐') {
          todayModule.value = {
            id: it.id,
            module_type: it.module_type,
            module_name: it.module_name,
            games: normalizeGames(payload.games)
          }
        } else if (it.module_type === 17 || it.module_name === '新游速递') {
          newModule.value = {
            id: it.id,
            module_type: it.module_type,
            module_name: it.module_name,
            games: normalizeGames(payload.games)
          }
        } else if (it.module_type === 12 || it.module_name === '榜单排行') {
          const ranks = Array.isArray(payload.rank) ? payload.rank : []
          rankColumns.value = ranks.slice(0, 2).map((r: any) => ({
            rank_name: r.rank_name || '榜单',
            games: normalizeGames(r.games).slice(0, 9)
          }))
        } else if (it.module_type === 14 || it.module_name === '分类精选') {
          const cats = Array.isArray(payload.category) ? payload.category : []
          categoryModules.value = cats.map((c: any) => ({
            id: String(c.category_id || ''),
            name: c.category_name || '',
            games: normalizeGames(c.games).slice(0, 6)
          }))
        } else if (it.module_type === 22 || it.module_name === '福利聚集地') {
          welfareList.value = Array.isArray(payload.welares) ? payload.welares.slice(0, 10) : []
        }
      })
    }

    if (rankRes.status === 'fulfilled' && !rankColumns.value.length) {
      const ranks: any = (rankRes.value as any)?.data?.rank || []
      rankColumns.value = (Array.isArray(ranks) ? ranks : []).slice(0, 2).map((r: any) => ({
        rank_name: r.rank_name || '榜单',
        games: normalizeGames(r.games).slice(0, 9)
      }))
    }

    if (!todayModule.value && !newModule.value && !hero.value) {
      errorMsg.value = '暂时无法获取小游戏内容，请稍后重试'
    }
  } catch (e: any) {
    errorMsg.value = e?.message || '小游戏内容加载失败'
  } finally {
    loading.value = false
  }
}

async function rotateModule(key: 'today' | 'new') {
  const target = key === 'today' ? todayModule.value : newModule.value
  if (!target || !target.games.length || shufflePending.value[key]) return
  shufflePending.value[key] = true
  const limit = key === 'today' ? 10 : 3
  shuffleOffset[key] += limit
  try {
    const res: any = await apis.changeMicrogameModule({
      module_id: target.id as any,
      module_type: target.module_type,
      offset: shuffleOffset[key],
      limit
    })
    const incoming = normalizeGames(res?.data?.games)
    if (incoming.length && incoming.some((g) => g.id !== target.games[0]?.id)) {
      if (key === 'today') {
        todayModule.value = { ...target, games: incoming.slice(0, 10) }
      } else {
        newModule.value = { ...target, games: incoming.slice(0, 3) }
      }
    } else {
      const rotated = [...target.games.slice(limit), ...target.games.slice(0, limit)]
      if (key === 'today') todayModule.value = { ...target, games: rotated }
      else newModule.value = { ...target, games: rotated }
    }
  } catch {
    const rotated = [...target.games.slice(limit), ...target.games.slice(0, limit)]
    if (key === 'today') todayModule.value = { ...target, games: rotated }
    else newModule.value = { ...target, games: rotated }
  } finally {
    shufflePending.value[key] = false
  }
}

function resetCategoryView() {
  categoryRequestSeq += 1
  activeCategoryId.value = null
  categoryGames.value = []
  categoryHasMore.value = false
  categoryNextOffset.value = 0
  categoryLoading.value = false
}

async function selectCategory(id: number) {
  const seq = ++categoryRequestSeq
  activeCategoryId.value = id
  categoryGames.value = []
  categoryNextOffset.value = 0
  categoryHasMore.value = false
  categoryLoading.value = true
  scrollRef.value?.scrollTo({ top: 0 })
  try {
    const res: any = await apis.getMicrogameCategoryGames({
      first_category_id: id,
      offset: 0,
      limit: 20
    })
    if (seq !== categoryRequestSeq) return
    const data = res?.data || {}
    categoryGames.value = normalizeGames(data.games)
    categoryHasMore.value = !!data.has_more && categoryGames.value.length > 0
    categoryNextOffset.value = Number(data.next_offset || categoryGames.value.length)
  } catch {
    if (seq !== categoryRequestSeq) return
    categoryGames.value = []
    categoryHasMore.value = false
  } finally {
    if (seq === categoryRequestSeq) categoryLoading.value = false
  }
  if (seq === categoryRequestSeq) {
    await ensureCategoryFilled()
  }
}

async function ensureCategoryFilled(maxRounds = 8) {
  for (let i = 0; i < maxRounds; i += 1) {
    await nextTick()
    const el = scrollRef.value
    if (
      !el ||
      activeCategoryId.value === null ||
      !categoryHasMore.value ||
      categoryLoading.value
    ) {
      return
    }
    if (el.scrollHeight - el.scrollTop - el.clientHeight >= 240) return
    const before = categoryGames.value.length
    await loadMoreCategory()
    if (categoryGames.value.length === before && !categoryHasMore.value) return
  }
}

async function loadMoreCategory() {
  const id = activeCategoryId.value
  if (categoryLoading.value || id === null || !categoryHasMore.value) return
  const seq = categoryRequestSeq
  categoryLoading.value = true
  try {
    // 部分分类接口会返回空页但 has_more 仍为 true，需要继续向后翻页直到拿到数据
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const prevOffset = categoryNextOffset.value
      const res: any = await apis.getMicrogameCategoryGames({
        first_category_id: id,
        offset: prevOffset,
        limit: 20
      })
      if (seq !== categoryRequestSeq) return
      const data = res?.data || {}
      const incoming = normalizeGames(data.games)
      const before = categoryGames.value.length
      if (incoming.length) {
        categoryGames.value = mergeGamesById(categoryGames.value, incoming)
      }
      const rawNext = Number(data.next_offset)
      const nextOffset = Number.isFinite(rawNext) && rawNext > prevOffset ? rawNext : prevOffset + 20
      categoryNextOffset.value = nextOffset
      categoryHasMore.value = !!data.has_more && nextOffset > prevOffset
      if (!categoryHasMore.value) return
      // 拿到新数据，或已确认没有更多时结束；空页则继续取下一页
      if (categoryGames.value.length > before) return
      if (!incoming.length && attempt === 5) return
    }
  } catch {
    if (seq !== categoryRequestSeq) return
    categoryHasMore.value = false
  } finally {
    if (seq === categoryRequestSeq) categoryLoading.value = false
  }
}

function onGameScroll(e: Event) {
  const el = e.target as HTMLElement
  if (activeCategoryId.value === null) return
  if (el.scrollHeight - el.scrollTop - el.clientHeight < 240) {
    loadMoreCategory().then(() => {
      if (activeCategoryId.value !== null) ensureCategoryFilled()
    })
  }
}

function selectTab(value: string | number) {
  const raw = String(value)
  // 首页「分类精选」沿用 mod-<category_id>，这里统一映射到顶部分类 tab
  if (raw.startsWith('mod-')) {
    activeTab.value = `cat-${raw.slice(4)}`
    return
  }
  activeTab.value = raw
}

const rankClass = (index: number) => {
  return index === 0 ? 'top1' : index === 1 ? 'top2' : index === 2 ? 'top3' : ''
}

const rankColumnClass = (index: number) => ['hot', 'best', 'new'][index] || 'hot'

watch(activeTab, (val) => {
  const raw = String(val)
  if (raw === 'recommend') {
    resetCategoryView()
    scrollRef.value?.scrollTo({ top: 0 })
    return
  }
  if (raw.startsWith('cat-')) {
    const id = Number(raw.slice(4))
    if (id) {
      selectCategory(id)
      return
    }
  }
  resetCategoryView()
})

function refreshCurrent() {
  if (activeCategoryId.value !== null) {
    selectCategory(activeCategoryId.value)
    return
  }
  scrollRef.value?.scrollTo({ top: 0 })
  loadHome()
}

watch(
  () => control.refreshVersion,
  (newVal, oldVal) => {
    if (oldVal !== undefined) {
      refreshCurrent()
    }
  }
)

onMounted(() => {
  loadHome()
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  if (toastTimer) window.clearTimeout(toastTimer)
})
</script>

<template>
  <div class="game-page">
    <!-- 顶部频道 tabs -->
    <div class="game-top-tabs">
      <ChannelTabs
        :tabs="topTabs"
        :modelValue="activeTab"
        @update:modelValue="selectTab($event)"
      />
    </div>

    <div ref="scrollRef" class="game-scroll" @scroll.passive="onGameScroll">
      <div v-if="loading" class="game-loading">
        <Loading :show="true" :isShowText="true" :center="true" />
      </div>

      <div v-else-if="errorMsg" class="game-error">
        <ErrorPage
          :show="false"
          variant="inline"
          image="serverError-image"
          title="加载失败"
          description="请稍后重试"
          :showRetry="true"
          retryText="重新加载"
          @retry="loadHome"
        />
      </div>

      <!-- 分类结果视图 -->
      <template v-else-if="activeCategoryId !== null">
        <div class="category-result-head">
          <h2>{{ activeCategoryName }}</h2>
          <span>{{ categoryGames.length }} 款游戏</span>
        </div>
        <div v-if="categoryGames.length" class="game-grid-list">
          <button
            v-for="game in categoryGames"
            :key="game.id"
            type="button"
            class="game-row-card"
            @click="openGame(game)"
          >
            <img class="game-row-icon" :src="game.roundIcon || game.icon" :alt="game.name" loading="lazy" />
            <div class="game-row-info">
              <div class="game-row-title-line">
                <div class="game-row-name">{{ game.name }}</div>
                <span v-for="tag in gameTagList(game)" :key="tag" class="game-tag">{{ tag }}</span>
              </div>
              <div v-if="game.summary" class="game-row-summary">{{ game.summary }}</div>
            </div>
            <span class="game-row-play-btn">玩一玩</span>
          </button>
        </div>
        <div v-if="categoryLoading && !categoryGames.length" class="category-loading">
          <Loading :show="true" :isShowText="true" :center="true" />
        </div>
        <div v-else-if="!categoryLoading && !categoryGames.length" class="game-empty">该分类暂时没有游戏</div>
        <div v-if="categoryGames.length && categoryLoading" class="category-load-more">
          <Loading :show="true" :isShowText="false" />
        </div>
        <div v-else-if="categoryGames.length && !categoryHasMore" class="category-end">
          没有更多了
        </div>
      </template>

      <!-- 推荐首页 -->
      <template v-else>
        <!-- 顶部运营大卡 -->
        <section v-if="hero" class="hero-card">
          <video
            v-if="hero.isVideo && !hero.cover"
            class="hero-backdrop"
            :src="hero.src"
            autoplay
            loop
            muted
            playsinline
          ></video>
          <img v-else class="hero-backdrop" :src="hero.cover || hero.icon" alt="" />
          <div class="hero-backdrop-shade"></div>

          <div class="hero-stage">
            <video
              v-if="hero.isVideo"
              class="hero-stage-img"
              :src="hero.src"
              autoplay
              loop
              playsinline
              :muted="muted"
            ></video>
            <img v-else class="hero-stage-img" :src="hero.cover" :alt="hero.name" />
          </div>

          <span class="hero-corner-tag">{{ hero.tag }}</span>
          <button
            v-if="hero.isVideo"
            type="button"
            class="hero-mute"
            :title="muted ? '开启声音' : '静音'"
            @click="muted = !muted"
          >
            <svg v-if="!muted" viewBox="0 0 24 24" width="20" height="20" fill="none">
              <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" />
              <path d="M15.5 9.2a4 4 0 010 5.6M18 7a7 7 0 010 10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
            </svg>
            <svg v-else viewBox="0 0 24 24" width="20" height="20" fill="none">
              <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" />
              <path d="M16 9.5l5 5M21 9.5l-5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
            </svg>
          </button>

          <div class="hero-bottom-info">
            <div class="hero-info-left">
              <img class="hero-game-icon" :src="hero.icon" :alt="hero.name" />
              <div>
                <div class="hero-game-name">{{ hero.name }}</div>
                <div class="hero-game-summary">{{ hero.summary }}</div>
              </div>
            </div>
            <button type="button" class="hero-play-btn" @click="openGame(todayModule?.games?.[0] || null)">
              玩一玩
            </button>
          </div>
        </section>

        <!-- 今日推荐 -->
        <section v-if="todayModule && todayModule.games.length" class="module-section">
          <div class="module-head">
            <h2 class="module-title">今日推荐</h2>
            <button
              type="button"
              class="shuffle-btn"
              :disabled="shufflePending.today"
              @click="rotateModule('today')"
            >
              换一换
              <svg viewBox="0 0 20 20" width="14" height="14" fill="none">
                <path d="M16 10a6 6 0 11-1.8-4.3M16 3.5v3.2h-3.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>
          </div>
          <div class="game-list-grid">
            <button
              v-for="game in todayModule.games"
              :key="`today-${game.id}`"
              type="button"
              class="game-row-card"
              @click="openGame(game)"
            >
              <img class="game-row-icon" :src="game.roundIcon || game.icon" :alt="game.name" loading="lazy" />
              <div class="game-row-info">
                <div class="game-row-name">{{ game.name }}</div>
                <div v-if="game.players" class="game-row-players">{{ game.players }}</div>
                <div v-if="game.summary" class="game-row-summary">{{ game.summary }}</div>
              </div>
              <span class="game-row-play-btn">玩一玩</span>
            </button>
          </div>
        </section>

        <!-- 新游速递 -->
        <section v-if="newModule && newModule.games.length" class="module-section">
          <div class="module-head">
            <h2 class="module-title">新游速递</h2>
            <button
              type="button"
              class="shuffle-btn"
              :disabled="shufflePending.new"
              @click="rotateModule('new')"
            >
              换一换
              <svg viewBox="0 0 20 20" width="14" height="14" fill="none">
                <path d="M16 10a6 6 0 11-1.8-4.3M16 3.5v3.2h-3.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>
          </div>
          <div class="new-game-grid">
            <button
              v-for="game in newModule.games"
              :key="`new-${game.id}`"
              type="button"
              class="game-row-card new-card"
              @click="openGame(game)"
            >
              <img class="game-row-icon" :src="game.roundIcon || game.icon" :alt="game.name" loading="lazy" />
              <div class="game-row-info">
                <div class="game-row-name">{{ game.name }}</div>
                <span v-if="game.tagLabel" class="game-tag">{{ game.tagLabel }}</span>
                <div v-if="game.summary" class="game-row-summary">{{ game.summary }}</div>
              </div>
              <span class="game-row-play-btn">玩一玩</span>
            </button>
          </div>
        </section>

        <!-- 排行榜 -->
        <section v-if="rankColumns.length" class="module-section">
          <div class="module-head">
            <h2 class="module-title">排行榜</h2>
          </div>
          <div class="rank-grid">
            <div
              v-for="(col, ci) in rankColumns"
              :key="col.rank_name"
              class="rank-column"
              :class="rankColumnClass(ci)"
            >
              <div class="rank-column-head">
                <span class="rank-crown">
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
                    <path d="M4 18h16l1.5-10-4.8 3.2L12 5 7.3 11.2 2.5 8 4 18z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" />
                  </svg>
                </span>
                <span>{{ col.rank_name }}</span>
              </div>
              <div class="rank-list">
                <button
                  v-for="(game, index) in col.games"
                  :key="`${col.rank_name}-${game.id}`"
                  type="button"
                  class="rank-item"
                  @click="openGame(game)"
                >
                  <span class="rank-index" :class="rankClass(index)">{{ index + 1 }}</span>
                  <img :src="game.roundIcon || game.icon" :alt="game.name" loading="lazy" />
                  <span class="rank-info">
                    <span class="rank-name">{{ game.name }}</span>
                    <span v-if="game.summary" class="rank-summary">{{ game.summary }}</span>
                  </span>
                  <span class="rank-play-btn">玩一玩</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        <!-- 分类精选（抖音网页版小游戏首页不展示该模块） -->
        <section v-if="false && categoryTabs.length" class="module-section">
          <div class="module-head">
            <h2 class="module-title">分类精选</h2>
            <button
              type="button"
              class="shuffle-btn text-only"
              @click="selectTab(categoryTabs[0].value)"
            >
              查看更多
              <svg viewBox="0 0 16 16" width="12" height="12" fill="none">
                <path d="M6 3.5L10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>
          </div>
          <div class="category-showcase">
            <div v-for="cat in categoryModules" :key="`showcase-${cat.id}`" class="showcase-block">
              <div class="showcase-head">
                <span>{{ cat.name }}</span>
                <button type="button" @click="selectTab(`mod-${cat.id}`)">更多 ›</button>
              </div>
              <div class="showcase-grid">
                <button
                  v-for="game in cat.games"
                  :key="`${cat.id}-${game.id}`"
                  type="button"
                  class="showcase-game"
                  @click="openGame(game)"
                >
                  <img :src="game.roundIcon || game.icon" :alt="game.name" loading="lazy" />
                  <span>{{ game.name }}</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        <!-- 福利聚集地（抖音网页版小游戏首页不展示该模块） -->
        <section v-if="false && welfareList.length" class="module-section">
          <div class="module-head">
            <h2 class="module-title">福利聚集地</h2>
          </div>
          <div class="welfare-grid">
            <button
              v-for="item in welfareList"
              :key="`welfare-${item.id}`"
              type="button"
              class="welfare-card"
              @click="openGame({ id: String(item.id), name: item.name, icon: item.icon, roundIcon: item.icon, summary: item.gifts?.[0]?.gift_name || '', players: '', tagLabel: '', schema: '', raw: item })"
            >
              <img :src="item.icon" :alt="item.name" loading="lazy" />
              <div class="welfare-info">
                <div class="welfare-name">{{ item.name }}</div>
                <div class="welfare-gift">{{ item.gifts?.[0]?.gift_name || '每日签到领福利' }}</div>
              </div>
            </button>
          </div>
        </section>
      </template>
    </div>

    <!-- 与抖音网页版一致的「使用抖音客户端」弹窗 -->
    <transition name="fade">
      <div v-if="showClientModal" class="client-modal-mask" @click.self="closeModal">
        <div class="client-modal">
          <button type="button" class="client-modal-close" @click="closeModal">×</button>
          <h2 class="client-modal-title">使用抖音客户端 畅享海量小游戏</h2>
          <div class="client-modal-body">
            <div class="client-column">
              <div class="client-column-label">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none">
                  <rect x="3" y="4.5" width="18" height="12" rx="1.6" stroke="currentColor" stroke-width="1.6" />
                  <path d="M8.5 20h7M12 16.5V20" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
                </svg>
                电脑客户端
              </div>
              <div class="client-pc-card">
                <div class="client-illustration">
                  <span class="illus-window">
                    <span class="illus-dot"></span>
                    <span class="illus-dot"></span>
                    <span class="illus-dot"></span>
                    <span class="illus-note">♪</span>
                  </span>
                </div>
                <div class="client-pc-name">抖音Windows客户端</div>
                <div class="client-pc-desc">桌面便捷访问 大屏畅玩更爽 小窗摸鱼</div>
                <a
                  class="client-download-btn"
                  href="https://www.douyin.com/downloadpage/pc"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  立即下载
                </a>
              </div>
            </div>

            <div class="client-divider"></div>

            <div class="client-column">
              <div class="client-column-label">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none">
                  <rect x="6.5" y="2.5" width="11" height="19" rx="2.2" stroke="currentColor" stroke-width="1.6" />
                  <path d="M10.5 18.5h3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
                </svg>
                手机端
              </div>
              <div class="qr-box">
                <svg class="dy-qr" viewBox="0 0 220 220" aria-label="抖音码">
                  <g fill="none" stroke="#111" stroke-linecap="round">
                    <circle cx="110" cy="110" r="101" stroke-width="9" stroke-dasharray="62 10 18 9 48 10 22 8 40 9 60 10" />
                    <circle cx="110" cy="110" r="88" stroke-width="7" stroke-dasharray="10 12 24 10 8 11 36 9 14 10 28 8" stroke-dashoffset="18" />
                    <circle cx="110" cy="110" r="78" stroke-width="10" stroke-dasharray="24 9 8 9 42 10 16 10 10 8" stroke-dashoffset="-12" />
                    <circle cx="110" cy="110" r="66" stroke-width="6" stroke-dasharray="8 9 16 9 10 9 22 9 8 9 15 9" stroke-dashoffset="7" />
                    <circle cx="110" cy="110" r="55" stroke-width="8" stroke-dasharray="30 12 12 10 20 12" stroke-dashoffset="4" />
                  </g>
                  <g fill="#111">
                    <circle cx="63" cy="60" r="4.5" />
                    <circle cx="159" cy="150" r="5" />
                    <circle cx="57" cy="151" r="3.5" />
                    <circle cx="170" cy="97" r="3" />
                    <circle cx="42" cy="110" r="4" />
                    <circle cx="104" cy="42" r="3" />
                    <circle cx="146" cy="72" r="4" />
                    <circle cx="82" cy="176" r="4" />
                    <circle cx="143" cy="179" r="3.5" />
                  </g>
                  <circle cx="176" cy="44" r="22" fill="#fff" />
                  <circle cx="176" cy="44" r="17.5" fill="none" stroke="#111" stroke-width="6" />
                  <circle cx="176" cy="44" r="7" fill="#111" />
                  <circle cx="110" cy="110" r="43" fill="#111" />
                  <g transform="translate(84.5 83.5) scale(2.15)">
                    <path
                      fill="#25f4ee"
                      transform="translate(-0.9 -0.7)"
                      d="M15.8 4.2c.8 1.4 2 2.3 3.7 2.5v2.8c-1.3 0-2.6-.4-3.7-1.1v5.4a5.3 5.3 0 11-4.6-5.2v2.9a2.4 2.4 0 101.9 2.3V4.2h2.7z"
                    />
                    <path
                      fill="#fe2c55"
                      transform="translate(0.9 0.7)"
                      d="M15.8 4.2c.8 1.4 2 2.3 3.7 2.5v2.8c-1.3 0-2.6-.4-3.7-1.1v5.4a5.3 5.3 0 11-4.6-5.2v2.9a2.4 2.4 0 101.9 2.3V4.2h2.7z"
                    />
                    <path
                      fill="#fff"
                      d="M15.8 4.2c.8 1.4 2 2.3 3.7 2.5v2.8c-1.3 0-2.6-.4-3.7-1.1v5.4a5.3 5.3 0 11-4.6-5.2v2.9a2.4 2.4 0 101.9 2.3V4.2h2.7z"
                    />
                  </g>
                </svg>
              </div>
              <div class="qr-tip">
                打开<span class="qr-tip-brand">「抖音APP」</span>点击左上角
                <span class="qr-scan-icon">
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none">
                    <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
                  </svg>
                </span>
                进行扫一扫
              </div>
            </div>
          </div>
        </div>
      </div>
    </transition>

    <transition name="toast">
      <div v-if="toast" class="game-toast">{{ toast }}</div>
    </transition>
  </div>
</template>

<style scoped>
.game-page {
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: var(--color-text-t1);
  background: var(--color-bg-b0);
}

.game-top-tabs {
  flex: 0 0 auto;
  padding: 0 30px;
}

.game-top-tabs :deep(.channel-tabs) {
  gap: 30px;
  padding-bottom: 20px;
}

.game-top-tabs :deep(.channel-tab) {
  height: 48px;
  display: inline-flex;
  align-items: center;
}

.game-top-tabs :deep(.channel-tab.active::after) {
  bottom: 4px;
  transform: translate(-50%, 0);
}

.game-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0 30px 81px;
  box-sizing: border-box;
  scrollbar-gutter: stable;
}

.game-loading {
  height: 60vh;
  display: flex;
  align-items: center;
  justify-content: center;
}

.game-error {
  height: 50vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: var(--color-text-t3);
  font-size: 14px;
}

.game-error button {
  border: 1px solid var(--color-line-l2);
  background: var(--color-secondary-default);
  color: var(--color-text-t1);
  border-radius: 6px;
  padding: 7px 18px;
  font-size: 13px;
  cursor: pointer;
  font-family: inherit;
}

/* Hero */
.hero-card {
  position: relative;
  width: 100%;
  height: 431px;
  border-radius: 16px;
  overflow: hidden;
  background: #24201b;
  margin-bottom: 0;
}

.hero-backdrop {
  position: absolute;
  inset: -12%;
  width: 124%;
  height: 124%;
  object-fit: cover;
  filter: blur(28px) brightness(0.62) saturate(1.05);
  transform: scale(1.06);
}

.hero-backdrop-shade {
  position: absolute;
  inset: 0;
  background: rgba(10, 10, 12, 0.16);
}

.hero-stage {
  position: absolute;
  left: 50%;
  top: 0;
  bottom: 0;
  transform: translateX(-50%);
  width: 70.2%;
  max-width: 1005px;
  height: 100%;
  overflow: hidden;
  background: #0f1015;
  box-shadow: 0 0 40px rgba(0, 0, 0, 0.28);
}

.hero-stage-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.hero-corner-tag {
  position: absolute;
  top: 8px;
  left: 12px;
  padding: 2px 10px;
  border-radius: 8px;
  background: rgba(63, 99, 206, 0.82);
  color: #fff;
  font-size: 18px;
  font-weight: 600;
  line-height: 26px;
}

.hero-mute {
  position: absolute;
  top: 16px;
  right: 18px;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 0;
  background: transparent;
  color: #fff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.35);
}

.hero-mute:hover {
  background: rgba(0, 0, 0, 0.24);
}

.hero-bottom-info {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 120px;
  padding: 30px 28px 28px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  box-sizing: border-box;
  pointer-events: none;
}

.hero-info-left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.45);
}

.hero-game-icon {
  width: 60px;
  height: 60px;
  border-radius: 8px;
  object-fit: cover;
  border: 1px solid rgba(255, 255, 255, 0.16);
  flex: 0 0 auto;
}

.hero-game-name {
  font-size: 20px;
  font-weight: 600;
  color: #fff;
  line-height: 32px;
}

.hero-game-summary {
  margin-top: 2px;
  font-size: 13px;
  line-height: 18px;
  color: rgba(255, 255, 255, 0.62);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hero-play-btn {
  pointer-events: auto;
  flex: 0 0 auto;
  height: 44px;
  width: 128px;
  min-width: 128px;
  padding: 0;
  border: 0;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.16);
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
  backdrop-filter: blur(8px);
  transition: background 0.16s ease;
}

.hero-play-btn:hover {
  background: rgba(255, 255, 255, 0.24);
}

/* Modules */
.module-section {
  margin-bottom: 0;
}

.module-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 36px 0 16px;
  margin-bottom: 0;
}

.module-title {
  margin: 0;
  font-size: 18px;
  line-height: 26px;
  font-weight: 600;
  color: var(--color-text-t1);
}

.shuffle-btn {
  border: 0;
  background: transparent;
  color: var(--color-text-t3);
  font-size: 13px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  font-family: inherit;
  padding: 2px 0;
}

.shuffle-btn:hover {
  color: var(--color-text-t1);
}

.shuffle-btn:disabled {
  opacity: 0.5;
  cursor: default;
}

.game-list-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

.new-game-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

.game-row-card {
  border: 0;
  border-radius: 12px;
  background: var(--color-secondary-default);
  padding: 20px;
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
  text-align: left;
  color: inherit;
  font-family: inherit;
  min-width: 0;
  height: 110px;
  box-sizing: border-box;
  transition: background 0.18s ease;
}

.game-row-card:hover {
  background: var(--color-secondary-hover);
}

.game-row-icon {
  width: 64px;
  height: 64px;
  border-radius: 10px;
  object-fit: cover;
  flex: 0 0 auto;
  background: var(--color-bg-b2);
}

.game-row-info {
  flex: 1;
  min-width: 0;
}

.game-row-title-line {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.game-row-name {
  font-size: 16px;
  line-height: 24px;
  font-weight: 400;
  color: var(--color-text-t1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}

.game-row-players {
  font-size: 12px;
  line-height: 18px;
  color: var(--color-text-t3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.game-tag {
  display: inline-flex;
  align-items: center;
  flex: 0 0 auto;
  padding: 1px 6px;
  border-radius: 4px;
  background: color-mix(in srgb, var(--color-text-t1) 10%, transparent);
  color: var(--color-text-t3);
  font-size: 11px;
  line-height: 16px;
}

.game-row-title-line .game-tag {
  margin-top: 0;
}

.game-row-info > .game-tag {
  margin-top: 3px;
}

.game-row-summary {
  margin-top: 4px;
  font-size: 12px;
  line-height: 20px;
  color: var(--color-text-t3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.game-row-play-btn {
  flex: 0 0 auto;
  width: 68px;
  height: 32px;
  padding: 0;
  border-radius: 8px;
  border: 0;
  background: color-mix(in srgb, var(--color-text-t1) 7%, transparent);
  color: var(--color-text-t1);
  font-size: 14px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  white-space: nowrap;
  transition: all 0.16s ease;
}

.game-row-card:hover .game-row-play-btn {
  background: color-mix(in srgb, var(--color-text-t1) 13%, transparent);
}

.new-card {
  padding: 20px;
  gap: 12px;
}

.new-card .game-row-icon {
  width: 64px;
  height: 64px;
  border-radius: 10px;
}

.new-card .game-row-play-btn {
  width: 68px;
  height: 32px;
  padding: 0;
}

/* Ranking */
.rank-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.rank-column {
  border-radius: 12px;
  padding: 20px;
  min-width: 0;
  border: 0;
  background: color-mix(in srgb, var(--color-text-t1) 4%, transparent);
}

.rank-column.hot,
.rank-column.best,
.rank-column.new {
  background: color-mix(in srgb, var(--color-text-t1) 4%, transparent);
}

.rank-column-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 0 16px;
  font-size: 16px;
  line-height: 24px;
  font-weight: 600;
  color: var(--color-text-t1);
}

.rank-crown {
  display: inline-flex;
  color: #42c7b8;
}

.rank-column.best .rank-crown {
  color: #ffcc66;
}

.rank-column.new .rank-crown {
  color: #7be3d2;
}

.rank-list {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.rank-item {
  border: 0;
  background: transparent;
  border-radius: 12px;
  padding: 12px 0;
  height: 72px;
  display: flex;
  align-items: center;
  gap: 0;
  cursor: pointer;
  text-align: left;
  color: inherit;
  font-family: inherit;
  min-width: 0;
  box-sizing: border-box;
}

.rank-item:hover {
  background: var(--color-fill-hover);
}

.rank-index {
  width: 32px;
  height: 32px;
  line-height: 32px;
  margin-right: 8px;
  flex: 0 0 auto;
  font-size: 16px;
  font-weight: 700;
  color: var(--color-text-t3);
  text-align: center;
}

.rank-index.top1 {
  color: #ff6200;
}

.rank-index.top2 {
  color: #ff9b5a;
}

.rank-index.top3 {
  color: #d9a04a;
}

.rank-item img {
  width: 48px;
  height: 48px;
  border-radius: 8px;
  object-fit: cover;
  flex: 0 0 auto;
}

.rank-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0;
  margin: 0 20px 0 16px;
}

.rank-name {
  max-width: 100%;
  font-size: 16px;
  line-height: 24px;
  font-weight: 400;
  color: var(--color-text-t1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rank-summary {
  margin-top: 4px;
  font-size: 12px;
  line-height: 20px;
  color: var(--color-text-t3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rank-play-btn {
  flex: 0 0 auto;
  width: 68px;
  height: 28px;
  border-radius: 6px;
  background: color-mix(in srgb, var(--color-text-t1) 7%, transparent);
  color: var(--color-text-t1);
  font-size: 13px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  white-space: nowrap;
  transition: background 0.16s ease;
}

.rank-item:hover .rank-play-btn {
  background: color-mix(in srgb, var(--color-text-t1) 13%, transparent);
}

.rank-column .rank-item:hover {
  background: color-mix(in srgb, var(--color-text-t1) 4%, transparent);
}

.rank-column .rank-index:not(.top1):not(.top2):not(.top3) {
  color: var(--color-text-t3);
}

.rank-column .rank-name {
  color: var(--color-text-t1);
}

.rank-column .rank-summary {
  color: var(--color-text-t3);
}

/* 分类精选 */
.category-showcase {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}

.showcase-block {
  border-radius: 8px;
  background: var(--color-secondary-default);
  padding: 12px;
  min-width: 0;
}

.showcase-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text-t1);
  margin-bottom: 10px;
}

.showcase-head button {
  border: 0;
  background: transparent;
  color: var(--color-text-t3);
  font-size: 11px;
  cursor: pointer;
  font-family: inherit;
}

.showcase-head button:hover {
  color: var(--color-text-t1);
}

.showcase-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 8px;
}

.showcase-game {
  border: 0;
  background: transparent;
  padding: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  color: var(--color-text-t3);
  font-size: 10px;
  font-family: inherit;
  min-width: 0;
}

.showcase-game img {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  object-fit: cover;
}

.showcase-game span {
  width: 100%;
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.showcase-game:hover span {
  color: var(--color-text-t1);
}

/* 福利 */
.welfare-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 10px 12px;
}

.welfare-card {
  border: 0;
  border-radius: 8px;
  background: var(--color-secondary-default);
  padding: 9px 10px;
  display: flex;
  align-items: center;
  gap: 9px;
  cursor: pointer;
  text-align: left;
  color: inherit;
  font-family: inherit;
  min-width: 0;
}

.welfare-card:hover {
  background: var(--color-secondary-hover);
}

.welfare-card img {
  width: 38px;
  height: 38px;
  border-radius: 9px;
  object-fit: cover;
  flex: 0 0 auto;
}

.welfare-info {
  min-width: 0;
}

.welfare-name {
  font-size: 13px;
  color: var(--color-text-t1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.welfare-gift {
  margin-top: 2px;
  font-size: 11px;
  color: var(--color-text-t3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 分类结果 */
.category-result-head {
  display: none;
}

.category-result-head h2 {
  margin: 0;
  font-size: 18px;
  color: var(--color-text-t1);
}

.category-result-head span {
  font-size: 12px;
  color: var(--color-text-t3);
}

.game-grid-list {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

.category-loading,
.game-empty {
  height: 160px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-text-t3);
  font-size: 14px;
}

.category-load-more {
  display: flex;
  justify-content: center;
  padding: 10px 0 12px;
}

.category-load-more :deep(.loading) {
  margin-top: 0;
  padding-bottom: 0;
}

.category-end {
  padding: 18px 0 6px;
  text-align: center;
  color: var(--color-text-t3);
  font-size: 12px;
}

/* Client modal */
.client-modal-mask {
  position: fixed;
  inset: 0;
  z-index: 700;
  background: rgba(0, 0, 0, 0.62);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  box-sizing: border-box;
}

.client-modal {
  position: relative;
  width: min(760px, 92vw);
  border-radius: 16px;
  padding: 34px 36px 24px;
  box-sizing: border-box;
  background:
    radial-gradient(ellipse 48% 42% at 0% 0%, rgba(38, 125, 137, 0.55), transparent 70%),
    radial-gradient(ellipse 46% 42% at 100% 0%, rgba(142, 70, 118, 0.42), transparent 70%),
    linear-gradient(180deg, #262733 0%, #24242d 100%);
  box-shadow: 0 28px 80px rgba(0, 0, 0, 0.58);
  color: #fff;
}

.client-modal-close {
  position: absolute;
  top: 18px;
  right: 18px;
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: rgba(255, 255, 255, 0.66);
  font-size: 26px;
  line-height: 28px;
  cursor: pointer;
}

.client-modal-close:hover {
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
}

.client-modal-title {
  margin: 0 0 26px;
  text-align: center;
  font-size: 24px;
  line-height: 32px;
  font-weight: 700;
  color: #fff;
  letter-spacing: 0.2px;
}

.client-modal-body {
  display: flex;
  align-items: stretch;
  gap: 26px;
}

.client-column {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.client-column-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.86);
  margin-bottom: 14px;
}

.client-divider {
  width: 1px;
  background: rgba(255, 255, 255, 0.14);
  margin: 34px 0 6px;
  flex: 0 0 auto;
}

.client-pc-card {
  width: 100%;
  max-width: 286px;
  height: 286px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.07);
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 24px 18px 18px;
  box-sizing: border-box;
}

.client-illustration {
  height: 94px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 6px;
}

.illus-window {
  position: relative;
  width: 94px;
  height: 66px;
  border-radius: 10px;
  background: linear-gradient(140deg, rgba(80, 197, 187, 0.72), rgba(110, 92, 179, 0.72));
  box-shadow: 0 12px 26px rgba(0, 0, 0, 0.25);
  display: block;
}

.illus-window::before,
.illus-window::after {
  content: '';
  position: absolute;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.16);
}

.illus-window::before {
  left: 12px;
  top: 12px;
  width: 22px;
  height: 38px;
}

.illus-window::after {
  right: 12px;
  top: 21px;
  width: 42px;
  height: 29px;
}

.illus-dot {
  position: absolute;
  top: 7px;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.55);
}

.illus-dot:nth-child(1) { left: 8px; }
.illus-dot:nth-child(2) { left: 15px; }
.illus-dot:nth-child(3) { left: 22px; }

.illus-note {
  position: absolute;
  right: 28px;
  top: 27px;
  font-size: 19px;
  color: #fff;
  z-index: 2;
}

.client-pc-name {
  margin-top: 8px;
  font-size: 16px;
  font-weight: 600;
  color: #fff;
}

.client-pc-desc {
  margin-top: 6px;
  font-size: 11px;
  color: rgba(255, 255, 255, 0.48);
  text-align: center;
}

.client-download-btn {
  margin-top: auto;
  width: 100%;
  height: 42px;
  border-radius: 6px;
  background: #fe2c55;
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.client-download-btn:hover {
  background: #ff4268;
}

.qr-box {
  width: 252px;
  height: 252px;
  border-radius: 6px;
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 14px;
  box-sizing: border-box;
}

.dy-qr {
  width: 224px;
  height: 224px;
  display: block;
}

.qr-tip {
  margin-top: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 2px;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
  text-align: center;
  line-height: 20px;
}

.qr-tip-brand {
  color: #ff5a78;
}

.qr-scan-icon {
  display: inline-flex;
  align-items: center;
  color: rgba(255, 255, 255, 0.85);
  margin: 0 2px;
}

.game-toast {
  position: fixed;
  left: 50%;
  top: 88px;
  transform: translateX(-50%);
  z-index: 800;
  padding: 9px 18px;
  border-radius: 6px;
  background: rgba(20, 20, 26, 0.94);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #fff;
  font-size: 13px;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.18s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.toast-enter-active,
.toast-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translate(-50%, -8px);
}

@media (max-width: 1320px) {
  .game-list-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .new-game-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .welfare-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}

@media (max-width: 1080px) {
  .game-top-tabs { padding: 0 18px; }
  .game-scroll { padding: 14px 18px 30px; }
  .game-list-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .rank-grid { grid-template-columns: 1fr; }
  .category-showcase { grid-template-columns: 1fr; }
  .hero-stage { width: 62%; }
}

@media (max-width: 760px) {
  .game-list-grid,
  .new-game-grid,
  .game-grid-list { grid-template-columns: 1fr; }
  .welfare-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .hero-stage { width: 86%; }
  .client-modal-body { flex-direction: column; }
  .client-divider { display: none; }
  .client-modal { padding: 26px 20px 20px; }
  .client-pc-card { height: 240px; }
}
</style>
