<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import apis from '@/api/apis'
import BasePlayer from '@/components/video-player/BasePlayer.vue'
import ErrorPage from '@/components/base/error-page/ErrorPage.vue'
import { pickUrl } from '@/utils/channelFormat'
import { toMediaProxyUrl } from '@/utils/mediaProxy'
import { resolveSpadeKey, type ClearKeyDrmConfig } from '@/utils/clearKeyMse'

interface LongEpisode {
  episodeId: string
  awemeId: string
  seq: number
  title: string
  fullTitle: string
  cover: string
  dateText: string
  updateTime: number
  raw: any
}

interface RelatedCard {
  id: string
  episodeId: string
  title: string
  subtitle: string
  cover: string
}

function unwrap(res: any) {
  if (!res) return {}
  return res?.data && typeof res.data === 'object' && !res?.aweme_detail ? res.data : res
}

function formatDate(ts: number) {
  if (!ts) return ''
  const d = new Date(ts < 1e12 ? ts * 1000 : ts)
  if (Number.isNaN(d.getTime())) return ''
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function parseVideoModel(video: any) {
  let vm: any = {}
  const raw = video?.video_model
  if (!raw) return {}
  if (typeof raw === 'string') {
    try {
      vm = JSON.parse(raw)
    } catch {
      vm = {}
    }
  } else if (typeof raw === 'object') {
    vm = raw
  }
  return vm?.dynamic_video || {}
}

function getUrlBr(url: string) {
  const match = /[?&]br=(\d+)/.exec(url || '')
  return match ? Number(match[1]) : 0
}

const route = useRoute()
const router = useRouter()

const pageScrollRef = ref<HTMLElement | null>(null)

const loading = ref(true)
const errorMsg = ref('')
const detailLoading = ref(false)
const relatedLoading = ref(false)

const albumId = ref('')
const albumTitle = ref('')
const albumIntro = ref('')
const albumType = ref<number>(4)
const currentEpisodeId = ref('')
const currentAwemeId = ref('')
const pageTitle = ref('')
const publishDate = ref('')
const posterUrl = ref('')
const videoUrls = ref<string[]>([])
const audioUrl = ref('')
const clearKeyInfo = ref<ClearKeyDrmConfig | null>(null)

const episodes = ref<LongEpisode[]>([])
const relatedList = ref<RelatedCard[]>([])
const introExpanded = ref(false)
const videoError = ref('')

const episodesCountText = computed(() => {
  const count = episodes.value.length
  return count > 0 ? `${count}集全` : ''
})

const introCollapsible = computed(() => albumIntro.value.trim().length > 42)

const currentIndex = computed(() => {
  return episodes.value.findIndex((ep) => ep.episodeId === currentEpisodeId.value)
})

const nextEpisode = computed(() => {
  const idx = currentIndex.value
  return idx >= 0 ? episodes.value[idx + 1] || null : null
})

const playerOptions = computed(() => ({
  poster: posterUrl.value,
  // 使用项目自定义倍速插件，隐藏 xgplayer 原生倍速控件（避免多出 “1x”）
  ignores: ['playbackrate']
}))

function buildPageTitle(fullTitle: string, seqAndType: string, fallbackTitle: string) {
  if (fullTitle) {
    const normalized = fullTitle.replace(/｜/g, ' | ').replace(/\s*\|\s*/g, ' | ')
    if (albumTitle.value && !normalized.startsWith(albumTitle.value)) {
      const rest = normalized.includes(' | ')
        ? normalized.split(' | ').slice(1).join(' | ')
        : normalized
      const seg = seqAndType || normalized.split(' | ')[0]
      return `${albumTitle.value} ${seg}${rest && rest !== seg ? ` | ${rest}` : ''}`
    }
    return normalized
  }
  return fallbackTitle || albumTitle.value || '放映厅'
}

function sortAudioCandidates(audioList: any[]) {
  return [...audioList]
    .filter((item) => item && (item.main_url || item.backup_url))
    .sort((a, b) => {
      const ua = String(a.main_url || a.backup_url || '')
      const ub = String(b.main_url || b.backup_url || '')
      return getUrlBr(ua) - getUrlBr(ub)
    })
}

function collectAudioUrls(audioItem: any) {
  const urls: string[] = []
  const add = (url: any) => {
    const value = String(url || '').trim()
    if (value && !urls.includes(value)) urls.push(value)
  }
  if (audioItem) {
    add(audioItem.main_url)
    add(audioItem.backup_url)
  }
  return urls
}

function pickVideoSources(aweme: any) {
  const video = aweme?.video || {}
  const dv = parseVideoModel(video)
  const videoList: any[] = Array.isArray(dv?.dynamic_video_list) ? dv.dynamic_video_list : []
  const audioList: any[] = Array.isArray(dv?.dynamic_audio_list) ? dv.dynamic_audio_list : []

  // quality_type 数值越小清晰度越高（1=1080P，5=1080P 高码率，10=720P，30=480P，40=360P）
  const sortedVideos = [...videoList]
    .filter((item) => item && (item.main_url || item.backup_url))
    .sort((a, b) => {
      const qa = Number(a.quality_type || 999)
      const qb = Number(b.quality_type || 999)
      if (qa !== qb) return qa - qb
      const areaA = Number(a.width || 0) * Number(a.height || 0)
      const areaB = Number(b.width || 0) * Number(b.height || 0)
      return areaB - areaA
    })
  const sortedAudio = sortAudioCandidates(audioList)
  const bestAudio = sortedAudio[sortedAudio.length - 1]
  const bestAudioUrls = collectAudioUrls(bestAudio)

  // 部分版权电影/剧集动态流使用真实 CENC 加密，需要走 ClearKey + MSE 解密播放
  const primaryVideo = sortedVideos[0]
  const primaryEncrypt = primaryVideo?.encrypt_info || {}
  const encryptedKey = primaryEncrypt?.encrypt
    ? resolveSpadeKey(String(primaryEncrypt?.spade_a || ''))
    : ''
  const encryptedKid = String(primaryEncrypt?.kid || '').trim()
  if (encryptedKey && encryptedKid && /^[0-9a-f]{32}$/i.test(encryptedKey)) {
    const drmVideoUrls: string[] = []
    const addVideo = (url: any) => {
      const value = String(url || '').trim()
      if (value && !drmVideoUrls.includes(value)) drmVideoUrls.push(value)
    }
    addVideo(primaryVideo.main_url)
    addVideo(primaryVideo.backup_url)
    if (drmVideoUrls.length) {
      return {
        videos: drmVideoUrls,
        audio: bestAudioUrls[0] || '',
        audioCandidates: bestAudioUrls,
        clearKey: {
          kidHex: encryptedKid,
          keyHex: encryptedKey.toLowerCase(),
          audioUrl: bestAudioUrls[0] || '',
          audioUrls: bestAudioUrls
        } as ClearKeyDrmConfig
      }
    }
  }

  const videoCandidates: string[] = []
  const addVideo = (url: string) => {
    const value = String(url || '').trim()
    if (value && !videoCandidates.includes(value)) videoCandidates.push(value)
  }
  sortedVideos.forEach((item) => {
    addVideo(item.main_url)
    addVideo(item.backup_url)
  })
  const fallbackUrls = [
    ...(Array.isArray(video?.play_addr?.url_list) ? video.play_addr.url_list : []),
    ...(Array.isArray(video?.play_addr_h264?.url_list) ? video.play_addr_h264.url_list : []),
    ...(Array.isArray(video?.play_addr_lowbr?.url_list) ? video.play_addr_lowbr.url_list : []),
    ...(Array.isArray(video?.new_download_addr?.url_list) ? video.new_download_addr.url_list : []),
    ...(Array.isArray(video?.download_addr?.url_list) ? video.download_addr.url_list : [])
  ]
  if (!videoCandidates.length) {
    fallbackUrls.forEach(addVideo)
  } else {
    // 主清晰度失败时，非动态流地址作为最后兜底
    fallbackUrls.forEach(addVideo)
  }

  const chosenAudio = bestAudioUrls[0] || ''

  return {
    videos: videoCandidates,
    audio: chosenAudio,
    audioCandidates: bestAudioUrls,
    clearKey: null
  }
}

function resetPlayer() {
  videoError.value = ''
}

function applyDetail(aweme: any, episodeId: string) {
  const brief = aweme?.lvideo_brief || {}
  const album = brief.album_info || {}
  const episodeInfo = brief.episode_info || {}
  const video = aweme?.video || {}

  albumId.value = String(album.album_id || albumId.value || '')
  albumTitle.value = String(album.title || albumTitle.value || '')
  albumIntro.value = String(album.intro || album.sub_title || '')
  const typeList = Array.isArray(album.type_list) ? album.type_list : []
  albumType.value = Number(typeList[0] || albumType.value || 4)

  const resolvedEpisodeId = String(episodeInfo.episode_id || episodeId || '')
  const resolvedAwemeId = String(episodeInfo.aweme_id || aweme?.aweme_id || '')

  currentEpisodeId.value = resolvedEpisodeId
  currentAwemeId.value = resolvedAwemeId

  posterUrl.value =
    pickUrl(video?.cover) ||
    pickUrl(video?.origin_cover) ||
    pickUrl(video?.dynamic_cover) ||
    pickUrl(album?.cover) ||
    pickUrl(album?.large_cover_list) ||
    ''

  const sources = pickVideoSources(aweme)
  videoUrls.value = Array.from(
    new Set(sources.videos.map((item) => toMediaProxyUrl(item)).filter(Boolean))
  )
  audioUrl.value = toMediaProxyUrl(sources.audio)
  if (sources.clearKey) {
    clearKeyInfo.value = {
      ...sources.clearKey,
      audioUrl: toMediaProxyUrl(sources.clearKey.audioUrl || ''),
      audioUrls: Array.from(
        new Set((sources.clearKey.audioUrls || []).map((item: string) => toMediaProxyUrl(item)).filter(Boolean))
      )
    }
  } else {
    clearKeyInfo.value = null
  }

  const titleInfo = episodeInfo.title_info || {}
  const seqAndType = String(titleInfo.seq_and_type || '')
  const fullTitle = String(titleInfo.full_title || '')
  pageTitle.value = buildPageTitle(fullTitle, seqAndType, String(aweme?.desc || ''))

  const createTs = Number(aweme?.create_time || episodeInfo?.create_time || 0)
  publishDate.value = formatDate(createTs)

  if (resolvedEpisodeId) {
    const existingIdx = episodes.value.findIndex((ep) => ep.episodeId === resolvedEpisodeId)
    if (existingIdx === -1) {
      const ep: LongEpisode = {
        episodeId: resolvedEpisodeId,
        awemeId: resolvedAwemeId,
        seq: Number(episodeInfo.seq || episodes.value.length + 1),
        title: String(titleInfo.title || episodeInfo.title || `第${episodes.value.length + 1}期`),
        fullTitle: fullTitle || String(titleInfo.horizon_title || titleInfo.title || ''),
        cover:
          pickUrl(episodeInfo.cover) ||
          pickUrl(episodeInfo.large_cover_list) ||
          pickUrl(episodeInfo.medium_cover_list) ||
          pickUrl(album?.cover) ||
          posterUrl.value,
        dateText: formatDate(createTs),
        updateTime: createTs,
        raw: episodeInfo
      }
      episodes.value = [...episodes.value, ep]
    }
  }
}

function normalizeEpisode(item: any): LongEpisode {
  const titleInfo = item?.title_info || {}
  const updateTs = Number(item?.update_time || item?.create_time || 0)
  const title =
    String(titleInfo.title || item?.title || '') ||
    `第${Number(item?.seq || 0)}期`
  const fullTitle =
    String(titleInfo.full_title || '') ||
    (titleInfo.seq_and_type ? `${titleInfo.seq_and_type}${title ? ` | ${title}` : ''}` : title)
  const cover =
    pickUrl(item?.cover) ||
    pickUrl(item?.large_cover_list) ||
    pickUrl(item?.medium_cover_list) ||
    pickUrl(item?.thumb_cover_list) ||
    pickUrl(item?.cover_list) ||
    ''
  return {
    episodeId: String(item?.episode_id || ''),
    awemeId: String(item?.aweme_id || ''),
    seq: Number(item?.seq || 0),
    title,
    fullTitle,
    cover,
    dateText: formatDate(updateTs),
    updateTime: updateTs,
    raw: item
  }
}

async function loadMeta(id: string, awemeId: string, episodeId: string) {
  if (!id) return
  try {
    const res: any = await apis.getLongVideoMeta({
      album_id: id,
      aweme_id_current: awemeId,
      episode_id_current: episodeId
    })
    const data = unwrap(res)
    const album = data?.album_info
    if (album) {
      if (album.title && !albumTitle.value) albumTitle.value = String(album.title)
      if (album.intro && !albumIntro.value) albumIntro.value = String(album.intro)
    }
    const list = Array.isArray(data?.episode_list) ? data.episode_list : []
    const normalized = list
      .map((item: any) => normalizeEpisode(item))
      .filter((ep: LongEpisode) => ep.episodeId)
    if (normalized.length) {
      episodes.value = normalized
    }
  } catch {
    // 保留单集兜底列表
  }
}

async function loadRelated(id: string, awemeId: string, type: number) {
  if (!id) return
  relatedLoading.value = true
  try {
    const res: any = await apis.getMediumRelatedFeed({
      album_id: id,
      album_type: type || 4,
      related_aweme_id: awemeId,
      related_rt: 1,
      scene: 'long_video',
      cursor: 0,
      count: 8
    })
    const data = unwrap(res)
    const list = Array.isArray(data?.aweme_list) ? data.aweme_list : []
    const cards: RelatedCard[] = []
    const seen = new Set<string>()
    list.forEach((item: any) => {
      const brief = item?.lvideo_brief || {}
      const album = brief.album_info || {}
      const epInfo = brief.episode_info || {}
      const episodeId = String(epInfo.episode_id || '')
      const idKey = String(epInfo.episode_id || item?.aweme_id || '')
      if (!idKey || seen.has(idKey)) return
      seen.add(idKey)
      const cover =
        pickUrl(item?.video?.cover) ||
        pickUrl(item?.video?.origin_cover) ||
        pickUrl(album?.cover) ||
        pickUrl(album?.large_cover_list) ||
        ''
      if (!cover) return
      cards.push({
        id: idKey,
        episodeId,
        title: String(album?.title || item?.item_title || item?.desc || ''),
        subtitle: String(item?.author?.nickname || album?.sub_title || ''),
        cover
      })
    })
    relatedList.value = cards
  } catch {
    relatedList.value = []
  } finally {
    relatedLoading.value = false
  }
}

async function loadDetail(episodeId: string, initial = false) {
  const id = String(episodeId || '').trim()
  if (!id) {
    errorMsg.value = '缺少节目 ID'
    loading.value = false
    return
  }
  if (initial) loading.value = true
  else detailLoading.value = true
  errorMsg.value = ''
  resetPlayer()

  try {
    const res: any = await apis.getLongVideoDetail({ episode_id: id })
    const data = unwrap(res)
    const aweme = data?.aweme_detail
    if (!aweme) {
      throw new Error('未获取到节目详情')
    }
    const prevAlbumId = albumId.value
    applyDetail(aweme, id)
    if (!videoUrls.value.length) {
      videoError.value = '暂未获取到可播放的视频源'
    }

    if (initial || prevAlbumId !== albumId.value || !episodes.value.length) {
      await loadMeta(albumId.value, currentAwemeId.value, currentEpisodeId.value)
    }
    // 更新当前集日期信息
    const currentEp = episodes.value.find((ep) => ep.episodeId === currentEpisodeId.value)
    if (currentEp && currentEp.dateText) publishDate.value = currentEp.dateText

    if (initial || prevAlbumId !== albumId.value || !relatedList.value.length) {
      await loadRelated(albumId.value, currentAwemeId.value, albumType.value)
    }

    loading.value = false
    detailLoading.value = false

    requestAnimationFrame(() => {
      if (pageScrollRef.value) pageScrollRef.value.scrollTop = 0
      autoScrollActiveEpisode()
    })
  } catch (err: any) {
    loading.value = false
    detailLoading.value = false
    errorMsg.value = err?.message || '加载节目详情失败'
  }
}

function autoScrollActiveEpisode() {
  requestAnimationFrame(() => {
    const list = document.querySelector('.episode-list') as HTMLElement | null
    const active = list?.querySelector('.episode-row.active') as HTMLElement | null
    if (list && active) {
      const targetTop = active.offsetTop - list.clientHeight / 2 + active.clientHeight / 2
      list.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' })
    }
  })
}

function handleEnded() {
  if (nextEpisode.value?.episodeId) {
    goEpisode(nextEpisode.value.episodeId)
  }
}

function handleVideoError() {
  if (!videoUrls.value.length) return
  videoError.value = '视频加载失败，请切换选集或稍后重试'
}

function handleNextEpisode() {
  if (nextEpisode.value?.episodeId) goEpisode(nextEpisode.value.episodeId)
}

function goEpisode(episodeId: string) {
  if (!episodeId || episodeId === currentEpisodeId.value) return
  router.push(`/vs/${episodeId}`)
}

function openRelated(card: RelatedCard) {
  if (card.episodeId) goEpisode(card.episodeId)
}

function retryLoad() {
  loadDetail(String(route.params.id || ''), true)
}

watch(
  () => route.params.id,
  (id) => {
    if (route.name !== 'vs-detail') return
    if (id) loadDetail(String(id), !albumId.value)
  }
)

onMounted(() => {
  loadDetail(String(route.params.id || ''), true)
})
</script>

<template>
  <div class="lvd-page">
    <div ref="pageScrollRef" class="lvd-scroll">
      <div v-if="loading" class="lvd-loading">
        <Loading :show="true" :isShowText="true" :center="true" />
      </div>

      <div v-else-if="errorMsg" class="lvd-error">
        <ErrorPage
          :show="false"
          variant="inline"
          image="serverError-image"
          title="加载失败"
          description="请稍后重试"
          :showRetry="true"
          retryText="重新加载"
          :showHome="true"
          homeText="返回放映厅"
          @retry="retryLoad"
          @home="router.push('/vs')"
        />
      </div>

      <div v-else class="lvd-layout">
        <main class="lvd-main">
          <div class="lvd-player-shell">
            <BasePlayer
              :key="`${currentEpisodeId}-${currentAwemeId}`"
              class="lvd-player"
              :url="videoUrls"
              :audio-url="audioUrl"
              :clear-key="clearKeyInfo"
              :has-next="Boolean(nextEpisode && !detailLoading)"
              :isPlay="true"
              :options="playerOptions"
              :aweme-id="currentAwemeId"
              :preview-title="pageTitle || albumTitle"
              :cover-url="posterUrl"
              @play="videoError = ''"
              @ended="handleEnded"
              @error="handleVideoError"
              @next="handleNextEpisode"
            />

            <div v-if="detailLoading" class="video-switching-mask">
              <Loading :show="true" :center="true" />
            </div>

            <div v-if="videoError" class="video-error-mask">
              <span>{{ videoError }}</span>
            </div>
          </div>

          <div class="lvd-title-area">
            <h1 class="lvd-title">{{ pageTitle || albumTitle }}</h1>
            <div v-if="publishDate" class="lvd-date">发布时间：{{ publishDate }}</div>
          </div>

          <section class="lvd-more">
            <h2 class="lvd-section-title">更多节目</h2>
            <div v-if="relatedList.length" class="lvd-more-grid">
              <button
                v-for="card in relatedList"
                :key="`related-${card.id}`"
                type="button"
                class="related-card"
                @click="openRelated(card)"
              >
                <div class="related-cover-wrap">
                  <img :src="card.cover" :alt="card.title" loading="lazy" />
                </div>
                <div class="related-title">{{ card.title }}</div>
                <div class="related-sub">{{ card.subtitle }}</div>
              </button>
            </div>
            <div v-else-if="relatedLoading" class="related-loading">
              <Loading :show="true" :center="true" />
            </div>
          </section>
        </main>

        <aside class="lvd-side">
          <section class="lvd-intro">
            <h2 class="lvd-section-title">节目简介</h2>
            <div class="intro-body" :class="{ expanded: introExpanded }">
              <p class="intro-text" :class="{ expanded: introExpanded }">
                {{ albumIntro || '暂无简介' }}
              </p>
              <button
                v-if="introCollapsible"
                type="button"
                class="intro-toggle"
                @click="introExpanded = !introExpanded"
              >
                <span>{{ introExpanded ? '收起' : '查看详情' }}</span>
                <svg v-if="!introExpanded" viewBox="0 0 12 12" width="12" height="12" fill="none">
                  <path d="M4.2 2.6L7.6 6l-3.4 3.4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </button>
            </div>
          </section>

          <section class="lvd-episodes">
            <div class="episodes-head">
              <h2 class="lvd-section-title">正片选集</h2>
              <span v-if="episodesCountText" class="episodes-count">{{ episodesCountText }}</span>
            </div>

            <div class="episode-list">
              <button
                v-for="ep in episodes"
                :key="ep.episodeId"
                type="button"
                class="episode-row"
                :class="{ active: ep.episodeId === currentEpisodeId }"
                @click="goEpisode(ep.episodeId)"
              >
                <div class="episode-thumb-wrap">
                  <img class="episode-thumb" :src="ep.cover || posterUrl" :alt="ep.title" loading="lazy" />
                  <div v-if="ep.episodeId === currentEpisodeId" class="episode-playing-mask">
                    <span class="playing-bars">
                      <i></i><i></i>
                    </span>
                    <span>播放中</span>
                  </div>
                </div>
                <div class="episode-info">
                  <div class="episode-title">{{ ep.fullTitle || ep.title }}</div>
                  <div v-if="ep.dateText" class="episode-date">{{ ep.dateText }}</div>
                </div>
              </button>
            </div>
          </section>
        </aside>
      </div>
    </div>
  </div>
</template>

<style scoped>
.lvd-page {
  position: relative;
  height: 100%;
  overflow: hidden;
  background: var(--color-bg-b0);
  color: var(--color-text-t1);
}

.lvd-scroll {
  height: 100%;
  overflow-y: auto;
  padding: 24px 0 56px;
  box-sizing: border-box;
}

.lvd-layout {
  max-width: 1680px;
  padding: 0 40px;
  margin: 0 auto;
  display: flex;
  align-items: flex-start;
  gap: 20px;
  box-sizing: border-box;
}

.lvd-main {
  flex: 1;
  min-width: 0;
}

.lvd-player-shell {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: 6px;
  overflow: hidden;
  background: #000;
}

.lvd-player {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.lvd-video-wrap {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: 6px;
  overflow: hidden;
  background: #000;
  outline: none;
}

.lvd-video-wrap:fullscreen {
  width: 100vw;
  height: 100vh;
  aspect-ratio: auto;
  border-radius: 0;
}

.lvd-video {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: contain;
  background: #000;
  cursor: pointer;
}

.video-switching-mask,
.video-error-mask {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 14px;
  z-index: 18;
}

.video-big-play {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  width: 68px;
  height: 68px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding-left: 4px;
  box-sizing: border-box;
  background: rgba(0, 0, 0, 0.45);
  border: 1px solid rgba(255, 255, 255, 0.35);
  color: #fff;
  cursor: pointer;
  z-index: 4;
  transition: background 0.18s ease, transform 0.18s ease;
}

.video-big-play:hover {
  background: rgba(0, 0, 0, 0.62);
  transform: translate(-50%, -50%) scale(1.04);
}

.lvd-controls {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 6;
  padding: 18px 12px 8px;
  background: linear-gradient(180deg, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.62) 55%, rgba(0, 0, 0, 0.82) 100%);
  color: #fff;
  font-family: inherit;
}

.lvd-progress-row {
  padding: 0 2px 4px;
}

.lvd-progress {
  width: 100%;
  height: 3px;
  margin: 0;
  appearance: none;
  -webkit-appearance: none;
  border: 0;
  outline: none;
  background: linear-gradient(
    to right,
    rgba(255, 255, 255, 0.92) 0%,
    rgba(255, 255, 255, 0.92) var(--progress, 0%),
    rgba(255, 255, 255, 0.28) var(--progress, 0%),
    rgba(255, 255, 255, 0.28) 100%
  );
  cursor: pointer;
  border-radius: 2px;
}

.lvd-progress::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 0 4px rgba(0, 0, 0, 0.4);
  cursor: pointer;
}

.lvd-progress::-moz-range-thumb {
  width: 11px;
  height: 11px;
  border: 0;
  border-radius: 50%;
  background: #fff;
  cursor: pointer;
}

.lvd-controls-main {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 34px;
}

.controls-left {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
}

.ctrl-btn,
.ctrl-icon-btn {
  width: 26px;
  height: 26px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: rgba(255, 255, 255, 0.88);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.ctrl-btn:hover,
.ctrl-icon-btn:hover {
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
}

.ctrl-time {
  font-size: 12px;
  line-height: 18px;
  color: rgba(255, 255, 255, 0.86);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.ctrl-time-sep {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.45);
}

.controls-danmaku {
  flex: 1;
  min-width: 120px;
  max-width: 380px;
  height: 26px;
  margin: 0 auto;
  padding: 0 8px;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 6px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.14);
}

.danmaku-badge {
  display: inline-flex;
  align-items: center;
  color: rgba(255, 255, 255, 0.82);
  flex: 0 0 auto;
}

.danmaku-input {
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

.danmaku-input::placeholder {
  color: rgba(255, 255, 255, 0.55);
}

.danmaku-emoji {
  flex: 0 0 auto;
  color: rgba(255, 255, 255, 0.75);
  font-size: 14px;
  line-height: 1;
}

.controls-right {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 0 0 auto;
}

.ctrl-text-btn {
  height: 26px;
  padding: 0 6px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: rgba(255, 255, 255, 0.78);
  font-size: 12px;
  line-height: 26px;
  white-space: nowrap;
  cursor: pointer;
  font-family: inherit;
}

.ctrl-text-btn:hover {
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
}

.ctrl-text-btn.on {
  color: rgba(255, 255, 255, 0.92);
}

.speed-wrap {
  position: relative;
}

.speed-menu {
  position: absolute;
  right: 0;
  bottom: 32px;
  min-width: 72px;
  padding: 5px;
  border-radius: 6px;
  background: rgba(28, 29, 36, 0.96);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.speed-option {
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

.speed-option:hover,
.speed-option.active {
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
}

.lvd-title-area {
  margin-top: 16px;
}

.lvd-title {
  margin: 0;
  font-size: 16px;
  line-height: 22px;
  font-weight: 600;
  color: var(--color-text-t1);
  word-break: break-word;
}

.lvd-date {
  margin-top: 7px;
  font-size: 12px;
  line-height: 17px;
  color: var(--color-text-t3);
}

.lvd-more {
  margin-top: 112px;
}

.lvd-section-title {
  margin: 0;
  font-size: 16px;
  line-height: 22px;
  font-weight: 600;
  color: var(--color-text-t1);
}

.lvd-more-grid {
  margin-top: 14px;
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 16px;
}

.related-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
  color: inherit;
  font-family: inherit;
}

.related-cover-wrap {
  width: 100%;
  aspect-ratio: 2 / 3;
  border-radius: 5px;
  overflow: hidden;
  background: var(--color-bg-b2);
}

.related-cover-wrap img {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
  transition: transform 0.22s ease;
}

.related-card:hover .related-cover-wrap img {
  transform: scale(1.03);
}

.related-title {
  margin-top: 7px;
  font-size: 13px;
  line-height: 18px;
  color: var(--color-text-t1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.related-sub {
  margin-top: 2px;
  font-size: 12px;
  line-height: 17px;
  color: var(--color-text-t3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.related-loading {
  height: 80px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.lvd-side {
  width: 400px;
  flex: 0 0 auto;
  min-width: 0;
  margin-top: -24px;
  padding-top: 20px;
  box-sizing: border-box;
}

.lvd-intro {
  padding-bottom: 0;
  border-bottom: 0;
}

.intro-body {
  position: relative;
  margin-top: 10px;
}

.intro-text {
  margin: 0;
  font-size: 13px;
  line-height: 22px;
  color: var(--color-text-t2);
  white-space: pre-wrap;
  word-break: break-word;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
}

.intro-text.expanded {
  display: block;
  -webkit-line-clamp: unset;
}

.intro-toggle {
  position: absolute;
  right: 0;
  bottom: 0;
  display: inline-flex;
  align-items: center;
  gap: 1px;
  margin: 0;
  padding: 0 0 0 18px;
  border: 0;
  background: linear-gradient(90deg, rgba(0, 0, 0, 0) 0%, var(--color-bg-b0) 16px);
  color: var(--color-text-t3);
  font-size: 13px;
  line-height: 22px;
  cursor: pointer;
  font-family: inherit;
}

.intro-body.expanded .intro-toggle {
  position: static;
  margin-top: 6px;
  padding-left: 0;
  background: transparent;
}

.intro-toggle:hover {
  color: var(--color-text-t1);
}

.lvd-episodes {
  margin-top: 24px;
}

.episodes-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.episodes-count {
  font-size: 13px;
  line-height: 18px;
  color: var(--color-text-t3);
}

.episode-list {
  position: relative;
  margin-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: calc(100vh - 260px);
  overflow-y: auto;
  padding-right: 2px;
}

.episode-row {
  width: 100%;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 7px 8px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
  font-family: inherit;
  transition: background 0.15s ease;
}

.episode-row:hover {
  background: var(--color-fill-hover);
}

.episode-row.active {
  background: var(--color-secondary-default);
}

.episode-thumb-wrap {
  position: relative;
  width: 122px;
  height: 69px;
  flex: 0 0 auto;
  border-radius: 4px;
  overflow: hidden;
  background: var(--color-bg-b2);
}

.episode-thumb {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
}

.episode-playing-mask {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  background: rgba(0, 0, 0, 0.5);
  color: #fff;
  font-size: 11px;
  line-height: 14px;
}

.playing-bars {
  display: inline-flex;
  align-items: flex-end;
  gap: 3px;
  height: 12px;
}

.playing-bars i {
  width: 2.5px;
  height: 11px;
  border-radius: 1px;
  background: #fff;
}

.playing-bars i:last-child {
  height: 7px;
}

.episode-info {
  flex: 1;
  min-width: 0;
  padding-top: 1px;
}

.episode-title {
  font-size: 13px;
  line-height: 18px;
  color: var(--color-text-t1);
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  word-break: break-word;
}

.episode-date {
  margin-top: 6px;
  font-size: 12px;
  line-height: 16px;
  color: var(--color-text-t3);
}

.lvd-loading,
.lvd-error {
  height: 60vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: var(--color-text-t3);
  font-size: 14px;
}

.lvd-error button {
  border: 1px solid var(--color-line-l2);
  background: var(--color-secondary-default);
  color: var(--color-text-t1);
  border-radius: 6px;
  padding: 7px 16px;
  font-size: 13px;
  cursor: pointer;
  font-family: inherit;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.15s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

@media (max-width: 1300px) {
  .lvd-layout { gap: 20px; padding: 0 24px; }
  .lvd-more { margin-top: 40px; }
  .lvd-more-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .lvd-side { width: clamp(280px, 28vw, 360px); }
}

@media (max-width: 900px) {
  .lvd-layout { flex-direction: column; }
  .lvd-side { width: 100%; }
  .lvd-more-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .episode-list { max-height: none; }
}
</style>
