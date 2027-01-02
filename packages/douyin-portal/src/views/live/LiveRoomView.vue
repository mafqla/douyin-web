<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import apis from '@/api/apis'
import LivePreviewPlayer from '@/components/video-player/LivePreviewPlayer.vue'
import ErrorPage from '@/components/base/error-page/ErrorPage.vue'
import SharePanel from '@/components/video/video-action/SharePanel.vue'
import LiveRecordPanel from './components/LiveRecordPanel.vue'
import { playerSettingStore } from '@/stores/playerSetting'
import {
  LIVE_DANMAKU_AREA_OPTIONS,
  LIVE_DANMAKU_FONT_OPTIONS,
  LIVE_DANMAKU_SPEED_OPTIONS,
  liveDanmakuStore
} from '@/stores/liveDanmaku'
import { formatCount, getStreamUrls, pickUrl } from '@/utils/channelFormat'
import { liveGiftSettingStore } from '@/stores/liveGiftSetting'
import {
  formatRecordingDuration,
  liveRecordContext,
  liveRecordState
} from '@/utils/liveRecording'

interface GiftItem {
  id: string | number
  name: string
  diamond: number
  icon: string
  labelIcon?: string
  type?: number
}

interface ChatMessage {
  id: number | string
  kind: 'system' | 'anchor' | 'join' | 'self' | 'normal' | 'gift'
  level?: number
  name?: string
  text: string
  giftName?: string
  avatar?: string
}

interface DanmakuEntry {
  text: string
  at: number
}

interface ActiveDanmaku {
  text: string
  width: number
  x: number
  y: number
  speed: number
}

const route = useRoute()
const router = useRouter()

const loading = ref(true)
const errorMsg = ref('')
const room = ref<any>(null)
const owner = ref<any>(null)
const streams = ref<string[]>([])
const followed = ref(false)
const streamUnavailable = ref(false)

const gifts = ref<GiftItem[]>([])
const giftLoaded = ref(false)
const showGiftPanel = ref(false)
const showSharePanel = ref(false)
const showRecordPanel = ref(false)
let isRoomUnmounted = false
let loadRoomSeq = 0
const recordEntryText = computed(() =>
  liveRecordState.isRecording
    ? formatRecordingDuration(liveRecordState.elapsedMs)
    : '录播'
)
let shareHideTimer: number | null = null
const selectedGift = ref<GiftItem | null>(null)
const giftPanelTabs = ['推荐', '跨年', '展馆', '发现', '粉丝团', '等级', '背包'] as const
const activeGiftTab = ref<(typeof giftPanelTabs)[number]>('推荐')
const audienceExpanded = ref(false)
const sideCollapsed = ref(false)
const toast = ref('')
let toastTimer: number | null = null

const messages = ref<ChatMessage[]>([])
const chatInput = ref('')
const chatListRef = ref<HTMLElement | null>(null)
let msgSeed = 10

// 弹幕显隐与设置（控制栏弹幕设置插件写入 liveDanmakuStore；沉浸模式清屏联动）
const danmakuCanvasRef = ref<HTMLCanvasElement | null>(null)
const dynamicBgCanvasRef = ref<HTMLCanvasElement | null>(null)
let dynamicBgRaf = 0
let dynamicBgLastDraw = 0
let dynamicBgCover: HTMLImageElement | null = null
let dynamicBgCoverSrc = ''
const danmakuEnabled = computed({
  get: () => liveDanmakuStore.enabled,
  set: (v: boolean) => {
    liveDanmakuStore.enabled = v
  }
})
const playerSettings = playerSettingStore()
const viewerFilter = ref<'all' | 'spend' | 'high'>('all')

// 直播弹幕数据
const seenImIds = new Set<string>()
let imCursor = ''
let imInternalExt = ''
let imTimer: number | null = null
let imLoading = false
let imStopped = false
let imInitialized = false
let danmakuRaf = 0
let danmakuLastTs = 0
const pendingDanmaku: DanmakuEntry[] = []
const activeDanmaku: ActiveDanmaku[] = []
const laneReadyAt: number[] = []
let systemNoticeAdded = false

const SYSTEM_NOTICE =
  '欢迎来到直播间！抖音严禁未成年人直播或礼物消费。严禁违法违规、低俗色情、吸烟酗酒、人身伤害等直播内容。理性消费，如主播在直播中以不当方式诱导消费，请谨慎辨别。切勿私下交易，以防人身财产损失，谨防网络诈骗。'

const EMOJI_MAP: Record<string, string> = {
  '[比心]': '🫰',
  '[赞]': '👍',
  '[笑哭]': '😂',
  '[捂脸]': '🤦',
  '[打call]': '👏',
  '[玫瑰]': '🌹',
  '[爱心]': '❤️',
  '[666]': '666',
  '[握手]': '🤝',
  '[鼓掌]': '👏',
  '[害羞]': '😊',
  '[捂脸哭]': '🤦'
}

function renderEmojiText(text: string) {
  return String(text || '').replace(/\[[^\]]+\]/g, (token) => EMOJI_MAP[token] || token)
}

const roomId = computed(() => String(route.params.roomId || ''))
const webRid = computed(() => String(route.query.web_rid || ''))

const cover = computed(() => pickUrl(room.value?.cover) || pickUrl(owner.value?.avatar_thumb))
const ownerName = computed(() => owner.value?.nickname || room.value?.owner?.nickname || '主播')
const ownerAvatar = computed(() => pickUrl(owner.value?.avatar_thumb) || pickUrl(room.value?.owner?.avatar_thumb))
const roomTitle = computed(() => room.value?.title || '精彩直播')

watch(
  [roomId, roomTitle, ownerName],
  ([id, title, name]) => {
    liveRecordContext.roomId = String(id || '')
    liveRecordContext.roomTitle = String(title || '')
    liveRecordContext.ownerName = String(name || '')
  },
  { immediate: true }
)
const shareUrl = computed(() => {
  if (webRid.value) return `https://live.douyin.com/${webRid.value}`
  if (typeof window !== 'undefined') {
    return `${window.location.origin}/live/${roomId.value}`
  }
  return ''
})
const viewerText = computed(() => {
  const stats = room.value?.stats || {}
  return (
    room.value?.user_count_str ||
    stats.user_count_str ||
    stats.total_user_str ||
    formatCount(room.value?.user_count || stats.total_user) ||
    '100+'
  )
})
const likeCountText = computed(() => formatCount(room.value?.like_count || room.value?.stats?.like_count) || '0')
// 按接口返回顺序展示 20 个礼物（真实抖音直播间即按 gift/list 接口 pages[].gifts 顺序展示）
const bottomGifts = computed(() => {
  const uniq: GiftItem[] = []
  const seen = new Set<string>()
  gifts.value
    .filter((g) => g.diamond > 0 && g.type !== 3)
    .forEach((g) => {
      if (seen.has(g.name)) return
      seen.add(g.name)
      uniq.push(g)
    })
  return uniq.slice(0, 20)
})
// 全部去重礼物，供“更多”面板各分类 tab 切换
const allPanelGifts = computed(() => {
  const uniq: GiftItem[] = []
  const seen = new Set<string>()
  gifts.value
    .filter((g) => g.diamond > 0 && g.type !== 3)
    .forEach((g) => {
      if (seen.has(g.name)) return
      seen.add(g.name)
      uniq.push(g)
    })
  return uniq.slice(0, 400)
})
const panelGifts = computed(() => {
  const all = allPanelGifts.value
  if (!all.length) return []
  const pick = (list: GiftItem[], fallbackStart: number) => {
    if (list.length) return list.slice(0, 60)
    const fallback = all.slice(fallbackStart, fallbackStart + 60)
    return fallback.length ? fallback : all.slice(0, 60)
  }
  switch (activeGiftTab.value) {
    case '推荐':
      return all.slice(0, 60)
    case '跨年':
      return pick(
        all.filter((g) => /跨年|新年|2026|2027|你好|烟花|福|春联|红包|蛋糕/.test(g.name)),
        60
      )
    case '展馆':
      return pick(all.filter((g) => g.diamond >= 99), 120)
    case '发现':
      return pick(all.slice(60, 120), 0)
    case '粉丝团':
      return pick(
        all.filter((g) => /粉丝|团|灯牌|小心心|比心/.test(g.name)),
        120
      )
    case '等级':
      return pick(
        all.filter((g) => /等级|荣耀|勋章|皇冠|奖杯/.test(g.name)),
        180
      )
    case '背包':
      return []
    default:
      return all.slice(0, 60)
  }
})
const panelEmptyText = computed(() =>
  activeGiftTab.value === '背包' ? '背包中暂无礼物' : '礼物加载中...'
)
const levelBadgeUrl = (level?: number) => {
  const n = Math.floor(Number(level || 0))
  if (n <= 0) return ''
  return `https://p11-webcast.douyinpic.com/img/webcast/new_user_grade_level_v1_${Math.min(n, 99)}.png~tplv-obj.image`
}
const DEFAULT_AVATAR =
  'https://p3-webcast.douyinpic.com/img/webcast/small_DefAvatar.png~tplv-obj.image'

interface AudienceRankViewer {
  uid: string
  name: string
  level: number
  avatar: string
  rank?: number
  score?: string
  fanClubIcon?: string
  fanClubName?: string
}
const audienceRankViewers = ref<AudienceRankViewer[]>([])
let audienceTimer: number | null = null

// 在线观众榜：优先使用真实榜单接口，接口无数据时回退 IM 消息中出现的用户
const topViewers = computed(() => {
  if (audienceRankViewers.value.length) {
    // 完整榜单供在线观众面板滚动浏览，默认仅显示前 3 行，触碰/展开后显示更多
    return audienceRankViewers.value
  }
  const map = new Map<string, { name: string; level: number; avatar: string; uid: string }>()
  for (const msg of messages.value) {
    if (!msg.name || msg.kind === 'system' || msg.kind === 'self') continue
    const key = `${msg.name}`
    const prev = map.get(key)
    const level = Number(msg.level || 0)
    if (!prev) {
      map.set(key, {
        name: msg.name,
        level,
        avatar: msg.avatar || DEFAULT_AVATAR,
        uid: String(msg.id)
      })
    } else if (level > prev.level) {
      prev.level = level
      if (msg.avatar) prev.avatar = msg.avatar
    }
  }
  const list = Array.from(map.values()).filter((v) => v.name)
  const sorted = list.sort((a, b) => b.level - a.level)
  return sorted
})

const filteredViewers = computed(() => {
  const list = topViewers.value
  if (viewerFilter.value === 'high') {
    return list.filter((v) => v.level >= 10)
  }
  if (viewerFilter.value === 'spend') {
    return []
  }
  return list
})

// 右侧栏收起后的悬浮胶囊：展示前 3 个观众头像与在线人数
const collapsedViewers = computed(() => {
  const list = topViewers.value.slice(0, 3)
  if (list.length) return list
  return [0, 1, 2].map((idx) => ({
    uid: `placeholder-${idx}`,
    name: '',
    level: 0,
    avatar: DEFAULT_AVATAR
  }))
})

const showToast = (text: string) => {
  toast.value = text
  if (toastTimer) window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    toast.value = ''
  }, 2200)
}

async function enterLive(roomIdStr: string, webRidStr: string) {
  const res: any = await apis.enterLiveRoom(roomIdStr, webRidStr)
  const body = res?.data || {}
  const list = Array.isArray(body.data) ? body.data : []
  return { res, rm: list[0] || null }
}

async function loadRoom() {
  isRoomUnmounted = false
  const seq = ++loadRoomSeq
  stopImPolling()
  stopAudienceRankPolling()
  hideSharePanel()
  loading.value = true
  errorMsg.value = ''
  streamUnavailable.value = false
  try {
    let { res, rm } = await enterLive(roomId.value, webRid.value)
    if (isRoomUnmounted || seq !== loadRoomSeq) return
    // 兼容 /live/<web_rid> 或缺少 web_rid 的旧链接：用路径值作为 web_rid 再查一次
    if (!rm && roomId.value) {
      const alt = await enterLive('', roomId.value)
      if (isRoomUnmounted || seq !== loadRoomSeq) return
      if (alt.rm) {
        res = alt.res
        rm = alt.rm
      }
    }
    if (!rm && webRid.value) {
      const alt = await enterLive('', webRid.value)
      if (isRoomUnmounted || seq !== loadRoomSeq) return
      if (alt.rm) {
        res = alt.res
        rm = alt.rm
      }
    }
    if (!rm) {
      throw new Error(res?.data?.message || res?.status_msg || '未获取到直播间信息')
    }
    if (isRoomUnmounted || seq !== loadRoomSeq) return

    room.value = rm
    owner.value = rm.owner || res?.data?.user || {}
    streams.value = getStreamUrls(rm.stream_url)
    if (!streams.value.length) streamUnavailable.value = true
    followed.value = Number(owner.value?.follow_info?.follow_status || 0) > 0
    // 不再使用写死的假聊天/假弹幕：清空后接入直播真实 IM 消息
    stopImPolling()
    resetDanmaku()
    messages.value = []
    seenImIds.clear()
    imCursor = ''
    imInternalExt = ''
    imInitialized = false
    systemNoticeAdded = false
    viewerFilter.value = 'all'
    msgSeed = 10
    audienceRankViewers.value = []
    stopAudienceRankPolling()
    if (!document.hidden) {
      loadAudienceRank()
      startAudienceRankPolling()
      loadGifts()
      startImPolling()
    }
  } catch (e: any) {
    if (isRoomUnmounted || seq !== loadRoomSeq) return
    errorMsg.value = e?.message || '直播间加载失败，请稍后再试'
  } finally {
    if (isRoomUnmounted || seq !== loadRoomSeq) return
    loading.value = false
    nextTick(() => {
      if (isRoomUnmounted || seq !== loadRoomSeq) return
      if (errorMsg.value || document.hidden) return
      startDanmakuLoop()
      scrollChatBottom()
    })
  }
}

const sleep = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms))

function normalizeLevel(raw: any) {
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? Math.min(99, n) : 0
}

function mapAudienceRank(raw: any): AudienceRankViewer[] {
  const list = Array.isArray(raw?.ranks) ? raw.ranks : Array.isArray(raw?.data?.ranks) ? raw.data.ranks : []
  return list
    .map((item: any, idx: number) => {
      const u = item?.user || {}
      const badge = Array.isArray(u?.badge_image_list_v2) ? u.badge_image_list_v2[0] : null
      const fanData = u?.fans_club?.data || null
      const fanIcon = fanData?.badge?.icons?.[0]?.url_list?.[0] || fanData?.badge?.icon?.url_list?.[0] || ''
      const avatar =
        u?.avatar_thumb?.url_list?.[0] ||
        u?.avatar_medium?.url_list?.[0] ||
        u?.avatar_larger?.url_list?.[0] ||
        ''
      const level = normalizeLevel(
        badge?.content?.level || badge?.level || u?.pay_grade?.level || u?.level || 0
      )
      return {
        uid: String(u?.id_str || u?.id || `rank-${item?.rank || idx + 1}`),
        name: String(u?.nickname || ''),
        level,
        avatar: avatar || DEFAULT_AVATAR,
        rank: Number(item?.rank || idx + 1),
        score: String(item?.score_description || item?.score || ''),
        fanClubIcon: String(fanIcon || ''),
        fanClubName: String(fanData?.club_name || '')
      }
    })
    .filter((v: AudienceRankViewer) => Boolean(v.name))
}

async function loadAudienceRank() {
  const roomIdStr = String(room.value?.id_str || '')
  const anchorId = String(
    owner.value?.id_str ||
      owner.value?.id ||
      room.value?.owner?.id_str ||
      room.value?.owner?.id ||
      ''
  )
  const secAnchorId = String(owner.value?.sec_uid || room.value?.owner?.sec_uid || '')
  if (!roomIdStr || !anchorId) {
    audienceRankViewers.value = []
    return
  }
  try {
    const res: any = await apis.getLiveAudienceRank({
      room_id: roomIdStr,
      anchor_id: anchorId,
      sec_anchor_id: secAnchorId,
      ignore_toast: 'true',
      rank_type: 30
    })
    const mapped = mapAudienceRank(res)
    if (mapped.length) audienceRankViewers.value = mapped
  } catch {
    // 接口失败时保留现有榜单/回退 IM 聚合，不影响直播间播放与聊天
  }
}

function startAudienceRankPolling() {
  stopAudienceRankPolling()
  if (isRoomUnmounted || document.hidden) return
  const schedule = () => {
    if (isRoomUnmounted) return
    audienceTimer = window.setTimeout(async () => {
      audienceTimer = null
      if (isRoomUnmounted) return
      if (!document.hidden) await loadAudienceRank()
      schedule()
    }, 20000)
  }
  schedule()
}

function stopAudienceRankPolling() {
  if (audienceTimer !== null) {
    window.clearTimeout(audienceTimer)
    audienceTimer = null
  }
}

function applyImMessages(list: any[], initial = false) {
  let appended = false
  const chatBatch: DanmakuEntry[] = []
  const now = performance.now()
  if (initial && !systemNoticeAdded) {
    systemNoticeAdded = true
    messages.value.push({ id: 'system-notice', kind: 'system', text: SYSTEM_NOTICE })
    appended = true
  }
  for (const item of list || []) {
    if (!item || !item.id) continue
    const id = String(item.id)
    if (seenImIds.has(id)) continue
    seenImIds.add(id)
    const kind = String(item.kind || 'chat')
    if (kind === 'chat') {
      messages.value.push({
        id,
        kind: 'normal',
        level: normalizeLevel(item.level),
        name: item.name || '观众',
        text: item.text || '',
        avatar: item.avatar || ''
      })
      if (item.text) chatBatch.push({ text: renderEmojiText(item.text), at: now })
      appended = true
    } else if (kind === 'gift' && item.giftName) {
      if (liveDanmakuStore.showGiftNotice && !liveGiftSettingStore.blockGiftEffect) {
        messages.value.push({
          id,
          kind: 'gift',
          level: normalizeLevel(item.level),
          name: item.name || '观众',
          giftName: item.giftName,
          text: '送出了'
        })
        appended = true
      }
    } else if (kind === 'join') {
      messages.value.push({
        id,
        kind: 'join',
        level: normalizeLevel(item.level),
        name: item.name || '观众',
        text: item.text || '来了'
      })
      appended = true
    }
    // 限制聊天消息长度，避免长时间挂机 DOM 膨胀
    if (messages.value.length > 300) {
      messages.value.splice(0, messages.value.length - 300)
    }
  }
  if (!initial && chatBatch.length && danmakuEnabled.value) {
    chatBatch.forEach((entry, idx) => {
      pendingDanmaku.push({ text: entry.text, at: entry.at + idx * 180 })
    })
  }
  if (appended) scrollChatBottom()
}

async function pollImOnce() {
  if (imLoading || !room.value?.id_str) return
  imLoading = true
  try {
    const res: any = await apis.fetchLiveImMessages({
      room_id: String(room.value.id_str),
      cursor: imCursor,
      internal_ext: imInternalExt
    })
    // 响应拦截器已直接返回后端 JSON
    const data = res || {}
    if (data.cursor) imCursor = String(data.cursor)
    if (data.internal_ext) imInternalExt = String(data.internal_ext)
    const list = Array.isArray(data.messages) ? data.messages : []
    const isInitial = !imInitialized
    imInitialized = true
    if (list.length) applyImMessages(list, isInitial)
    else if (!systemNoticeAdded) applyImMessages([], true)
  } catch {
    if (!systemNoticeAdded) applyImMessages([], true)
  } finally {
    imLoading = false
  }
}

async function pollImLoop() {
  if (isRoomUnmounted || document.hidden) return
  await pollImOnce()
  if (imStopped || imTimer !== null || isRoomUnmounted || document.hidden) return
  const schedule = () => {
    if (imStopped || isRoomUnmounted || document.hidden) return
    imTimer = window.setTimeout(async () => {
      imTimer = null
      if (isRoomUnmounted || document.hidden) return
      if (!document.hidden) await pollImOnce()
      schedule()
    }, 1500)
  }
  schedule()
}

function startImPolling() {
  stopImPolling()
  if (isRoomUnmounted || document.hidden) return
  imStopped = false
  pollImLoop()
}

function stopImPolling() {
  imStopped = true
  if (imTimer !== null) {
    window.clearTimeout(imTimer)
    imTimer = null
  }
}

/* ============ 直播弹幕 Canvas ============ */
function resetDanmaku() {
  pendingDanmaku.length = 0
  activeDanmaku.length = 0
  laneReadyAt.length = 0
}

function startDanmakuLoop() {
  if (danmakuRaf) cancelAnimationFrame(danmakuRaf)
  danmakuLastTs = 0
  const canvas = danmakuCanvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  let cssW = 0
  let cssH = 0
  let needsClear = false
  const topOffset = 86

  const ensureSize = () => {
    const rect = canvas.getBoundingClientRect()
    // 弹幕画布限制 DPR，减少 4K/高 DPI 下每帧填充像素量
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    const nextW = Math.max(0, Math.round(rect.width))
    const nextH = Math.max(0, Math.round(rect.height))
    if (nextW !== cssW || nextH !== cssH) {
      cssW = nextW
      cssH = nextH
    }
    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr)
      canvas.height = Math.round(cssH * dpr)
    }
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  const tick = (ts: number) => {
    danmakuRaf = requestAnimationFrame(tick)
    const targetCanvas = danmakuCanvasRef.value
    if (!targetCanvas) return
    if (targetCanvas !== canvas) {
      cancelAnimationFrame(danmakuRaf)
      startDanmakuLoop()
      return
    }
    if (!ctx) return
    ensureSize()
    if (!cssW || !cssH) return
    const dt = danmakuLastTs ? Math.min(0.05, (ts - danmakuLastTs) / 1000) : 0
    danmakuLastTs = ts
    if (!danmakuEnabled.value) {
      activeDanmaku.length = 0
      pendingDanmaku.length = 0
      if (needsClear) {
        ctx.clearRect(0, 0, cssW, cssH)
        needsClear = false
      }
      return
    }
    const now = performance.now()
    if (!activeDanmaku.length && !pendingDanmaku.length) {
      if (needsClear) {
        ctx.clearRect(0, 0, cssW, cssH)
        needsClear = false
      }
      return
    }
    needsClear = true
    ctx.clearRect(0, 0, cssW, cssH)
    const fontIndex = Math.max(0, Math.min(LIVE_DANMAKU_FONT_OPTIONS.length - 1, Math.round(liveDanmakuStore.fontSize)))
    const fontPx = LIVE_DANMAKU_FONT_OPTIONS[fontIndex]?.size || 20
    const fontFamily = `500 ${fontPx}px "PingFang SC", "Microsoft YaHei", sans-serif`
    const laneHeight = fontPx + 18
    const opacity = Math.max(0.2, Math.min(1, Number(liveDanmakuStore.opacity || 80) / 100))
    const speedOption = LIVE_DANMAKU_SPEED_OPTIONS[Math.max(0, Math.min(LIVE_DANMAKU_SPEED_OPTIONS.length - 1, Math.round(liveDanmakuStore.speed)))]
    const speedFactor = speedOption?.factor || 1
    const areaIndex = Math.max(0, Math.min(LIVE_DANMAKU_AREA_OPTIONS.length - 1, Math.round(liveDanmakuStore.area)))
    const baseMaxLanes = Math.max(1, Math.floor((cssH - topOffset - 56) / laneHeight))
    let maxLanes = baseMaxLanes
    if (areaIndex === 0) maxLanes = 1
    else if (areaIndex === 1) maxLanes = 2
    else {
      const areaRatio = areaIndex === 2 ? 0.25 : areaIndex === 3 ? 0.5 : 0.8
      maxLanes = Math.max(1, Math.floor(baseMaxLanes * areaRatio))
    }
    while (laneReadyAt.length < maxLanes) laneReadyAt.push(0)
    if (laneReadyAt.length > maxLanes) laneReadyAt.length = maxLanes

    ctx.font = fontFamily
    let guard = 0
    while (pendingDanmaku.length && pendingDanmaku[0].at <= now && guard < 6) {
      guard += 1
      const entry = pendingDanmaku.shift() as DanmakuEntry
      const textW = Math.ceil(ctx.measureText(entry.text).width)
      let lane = -1
      for (let i = 0; i < maxLanes; i += 1) {
        if (laneReadyAt[i] <= now) {
          lane = i
          break
        }
      }
      if (lane < 0) {
        // 所有轨道都在冷却中，稍后重试，避免弹幕互相压住
        pendingDanmaku.unshift({ ...entry, at: now + 140 })
        break
      }
      // 同轨道所有弹幕采用同一速度，并等前一条尾部完全进入且留出间距后再放行，避免追尾重叠
      const speed = 96 * speedFactor
      laneReadyAt[lane] = now + ((textW + 72) / speed) * 1000
      activeDanmaku.push({
        text: entry.text,
        width: textW,
        x: cssW + 12,
        y: topOffset + lane * laneHeight + laneHeight / 2,
        speed
      })
    }
    if (pendingDanmaku.length > 80) {
      pendingDanmaku.splice(0, pendingDanmaku.length - 80)
    }

    ctx.textBaseline = 'middle'
    ctx.font = fontFamily
    ctx.textAlign = 'left'
    ctx.lineJoin = 'round'
    ctx.lineWidth = 3
    ctx.strokeStyle = `rgba(0, 0, 0, ${0.55 * opacity})`
    ctx.fillStyle = `rgba(255, 255, 255, ${0.94 * opacity})`
    for (let i = activeDanmaku.length - 1; i >= 0; i -= 1) {
      const item = activeDanmaku[i]
      item.x -= item.speed * dt
      if (item.x + item.width < -20) {
        activeDanmaku.splice(i, 1)
        continue
      }
      // 用描边代替 shadowBlur，避免大量弹幕时每帧高斯模糊拖低帧率
      ctx.strokeText(item.text, item.x, item.y)
      ctx.fillText(item.text, item.x, item.y)
    }
  }
  danmakuRaf = requestAnimationFrame(tick)
}

async function loadGifts() {
  if (giftLoaded.value || !room.value?.id_str) return
  giftLoaded.value = true
  try {
    const res: any = await apis.getLiveGiftList(room.value.id_str, owner.value?.sec_uid || '')
    const pages = res?.data?.pages || []
    const seen = new Set<string>()
    const list: GiftItem[] = []
    pages.forEach((p: any) => {
      ;(p.gifts || []).forEach((g: any) => {
        const id = String(g?.id ?? '')
        const icon = pickUrl(g?.icon) || pickUrl(g?.image)
        if (!id || !icon || seen.has(id)) return
        seen.add(id)
        list.push({
          id: g.id,
          name: g.name || '礼物',
          diamond: Number(g.diamond_count || 0),
          icon,
          labelIcon: pickUrl(g?.gift_label_icon),
          type: Number(g?.type || 0)
        })
      })
    })
    gifts.value = list
  } catch {
    gifts.value = []
  }
}

function scrollChatBottom() {
  nextTick(() => {
    const el = chatListRef.value
    if (!el) return
    const toBottom = () => {
      el.scrollTop = el.scrollHeight
    }
    toBottom()
    requestAnimationFrame(toBottom)
  })
}

function sendMessage() {
  const text = chatInput.value.trim()
  if (!text) return
  messages.value.push({
    id: ++msgSeed,
    kind: 'self',
    level: 18,
    name: '我',
    text
  })
  chatInput.value = ''
  scrollChatBottom()
}

function openSharePanel() {
  if (shareHideTimer !== null) {
    window.clearTimeout(shareHideTimer)
    shareHideTimer = null
  }
  showSharePanel.value = true
}

function closeSharePanelSoon() {
  if (shareHideTimer !== null) window.clearTimeout(shareHideTimer)
  shareHideTimer = window.setTimeout(() => {
    showSharePanel.value = false
    shareHideTimer = null
  }, 180)
}

function hideSharePanel() {
  if (shareHideTimer !== null) {
    window.clearTimeout(shareHideTimer)
    shareHideTimer = null
  }
  showSharePanel.value = false
}

function handleShareReport() {
  showToast('举报功能仅做前端演示')
}

function toggleFollow() {
  followed.value = !followed.value
  showToast(followed.value ? '已关注主播（前端演示）' : '已取消关注（前端演示）')
}

function selectGift(gift: GiftItem) {
  selectedGift.value = gift
  showGiftPanel.value = false
  showToast(`已选择 ${gift.name}`)
}

function sendGift(gift: GiftItem) {
  selectedGift.value = gift
  messages.value.push({
    id: ++msgSeed,
    kind: 'gift',
    level: 18,
    name: '我',
    giftName: gift.name,
    text: '送出了'
  })
  scrollChatBottom()
  showToast(`已送出 ${gift.name}（前端演示）`)
}

function goBack() {
  if (window.history.length > 1) router.back()
  else router.push('/live')
}

function handleVisibilityChange() {
  if (isRoomUnmounted) return
  if (!document.hidden) {
    if (room.value?.id_str) {
      startImPolling()
      startAudienceRankPolling()
      startDanmakuLoop()
      startDynamicBackgroundLoop()
    }
  } else {
    stopImPolling()
    stopAudienceRankPolling()
    if (danmakuRaf) cancelAnimationFrame(danmakuRaf)
    danmakuRaf = 0
    if (dynamicBgRaf) cancelAnimationFrame(dynamicBgRaf)
    dynamicBgRaf = 0
  }
}

function handleGlobalKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    showGiftPanel.value = false
    hideSharePanel()
  }
  const target = e.target as HTMLElement | null
  const isEditing =
    !!target &&
    (target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.isContentEditable)
  if (
    liveGiftSettingStore.shortcutSendGift &&
    !isEditing &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    /^[1-9]$/.test(e.key)
  ) {
    const gift = bottomGifts.value[Number(e.key) - 1]
    if (gift) {
      e.preventDefault()
      sendGift(gift)
      return
    }
  }
  if (
    e.key.toLowerCase() === 'b' &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey
  ) {
    if (isEditing) return
    liveDanmakuStore.enabled = !liveDanmakuStore.enabled
  }
}

function drawDynamicBackground(now = 0) {
  dynamicBgRaf = requestAnimationFrame(drawDynamicBackground)
  const canvas = dynamicBgCanvasRef.value
  if (!canvas) return
  // 动态背景仅在底部透明礼物栏后方可见，降帧到约 4fps，降低整页 GPU/解码负担
  if (dynamicBgLastDraw && now - dynamicBgLastDraw < 240) return
  if (document.hidden) return
  const rect = canvas.getBoundingClientRect()
  if (!rect.width || !rect.height) return
  const w = Math.max(32, Math.round(rect.width / 16))
  const h = Math.max(16, Math.round(rect.height / 4))
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  }
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  dynamicBgLastDraw = now
  const video = document.querySelector('.stage-area video') as HTMLVideoElement | null
  const vw = video?.videoWidth || 0
  const vh = video?.videoHeight || 0
  if (vw > 0 && vh > 0) {
    const scale = Math.max(w / vw, h / vh)
    const sw = w / scale
    const sh = h / scale
    ctx.drawImage(video as HTMLVideoElement, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, w, h)
    return
  }
  const coverUrl = cover.value
  if (coverUrl) {
    if (dynamicBgCoverSrc !== coverUrl) {
      dynamicBgCoverSrc = coverUrl
      const img = new Image()
      img.onload = () => {
        if (dynamicBgCoverSrc === coverUrl) dynamicBgCover = img
      }
      img.src = coverUrl
    }
    if (dynamicBgCover && dynamicBgCover.complete && dynamicBgCover.naturalWidth) {
      const iw = dynamicBgCover.naturalWidth
      const ih = dynamicBgCover.naturalHeight
      const scale = Math.max(w / iw, h / ih)
      const sw = w / scale
      const sh = h / scale
      ctx.drawImage(dynamicBgCover, (iw - sw) / 2, (ih - sh) / 2, sw, sh, 0, 0, w, h)
    }
  }
}

onMounted(() => {
  loadRoom()
  startDynamicBackgroundLoop()
  document.addEventListener('visibilitychange', handleVisibilityChange)
  window.addEventListener('keydown', handleGlobalKeydown)
})

function startDynamicBackgroundLoop() {
  if (dynamicBgRaf) return
  dynamicBgRaf = requestAnimationFrame(drawDynamicBackground)
}

onBeforeUnmount(() => {
  isRoomUnmounted = true
  loadRoomSeq += 1
  document.removeEventListener('visibilitychange', handleVisibilityChange)
  window.removeEventListener('keydown', handleGlobalKeydown)
  if (shareHideTimer !== null) {
    window.clearTimeout(shareHideTimer)
    shareHideTimer = null
  }
  stopImPolling()
  stopAudienceRankPolling()
  if (danmakuRaf) cancelAnimationFrame(danmakuRaf)
  danmakuRaf = 0
  if (dynamicBgRaf) cancelAnimationFrame(dynamicBgRaf)
  dynamicBgRaf = 0
  if (toastTimer) window.clearTimeout(toastTimer)
})

watch(
  () => playerSettings.isImmersive,
  (immersive) => {
    danmakuEnabled.value = !immersive
    if (immersive) resetDanmaku()
  }
)

watch(
  () => route.params.roomId,
  (val, old) => {
    if (val && val !== old) loadRoom()
  }
)
</script>

<template>
  <div class="live-room-page">
    <!-- 加载态：使用项目自带 Loading 组件，不自绘加载动画 -->
    <div v-if="loading" class="room-loading">
      <Loading :show="true" :isShowText="true" text="直播间加载中..." />
    </div>

    <!-- 错误态 -->
    <div v-else-if="errorMsg" class="room-error">
      <ErrorPage
        :show="false"
        variant="inline"
        image="serverError-image"
        title="暂时无法进入直播间"
        description="请稍后重试"
        :showRetry="true"
        retryText="重新加载"
        :showHome="true"
        homeText="返回直播"
        @retry="loadRoom"
        @home="goBack"
      />
    </div>

    <template v-else>
      <!-- 主区域 -->
      <div class="room-main">
        <div class="stage-area">
          <!-- 动态模糊背景层（对齐真实抖音 douyin-player-dynamic-background） -->
          <div class="douyin-player-dynamic-background" aria-hidden="true">
            <canvas ref="dynamicBgCanvasRef" class="douyin-player-dynamic-bg-canvas"></canvas>
            <div class="douyin-player-dynamic-background-mask"></div>
          </div>
          <!-- 顶部悬浮栏 -->
          <header class="room-topbar">
            <div class="topbar-left">
              <button type="button" class="back-btn" title="返回" @click="goBack">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
                  <path d="M14.5 5.5L8 12l6.5 6.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </button>
              <div class="anchor-pill">
                <img class="anchor-avatar" :src="ownerAvatar" :alt="ownerName" />
                <div class="anchor-meta">
                  <div class="anchor-name">{{ ownerName }}</div>
                  <div class="anchor-room-title">{{ likeCountText.replace(/,/g, '') }}本场点赞</div>
                </div>
                <button
                  type="button"
                  class="follow-btn"
                  :class="{ active: followed }"
                  @click="toggleFollow"
                >
                  <span>{{ followed ? '已关注' : '关注' }}</span>
                  <span class="follow-g-badge">G</span>
                </button>
                <div
                  class="more-share-wrap"
                  @mouseenter="openSharePanel"
                  @mouseleave="closeSharePanelSoon"
                >
                  <button
                    type="button"
                    class="more-btn"
                    :class="{ active: showSharePanel }"
                    aria-label="分享"
                  >
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                      <circle cx="6" cy="12" r="1.6" />
                      <circle cx="12" cy="12" r="1.6" />
                      <circle cx="18" cy="12" r="1.6" />
                    </svg>
                  </button>
                  <transition name="share-pop">
                    <div
                      v-if="showSharePanel"
                      class="live-share-popover"
                      @click.stop
                    >
                      <SharePanel
                        :live-mode="true"
                        :show-bottom-actions="true"
                        :share-url="shareUrl"
                        :share-title="roomTitle || ownerName"
                        @report="handleShareReport"
                      />
                    </div>
                  </transition>
                </div>
              </div>
            </div>

            <div class="topbar-right">
              <button
                type="button"
                class="record-entry-btn"
                :class="{ recording: liveRecordState.isRecording }"
                aria-label="录播与回放"
                @click="showRecordPanel = true"
              >
                <span class="record-entry-dot"></span>
                <span>{{ recordEntryText }}</span>
              </button>
              <button type="button" class="rank-card" @click="showToast('人气榜功能即将开放')">
                <span class="rank-title">人气榜</span>
                <span class="rank-num">100+</span>
                <svg class="rank-trophy" viewBox="0 0 28 28" width="26" height="26" fill="none">
                  <path d="M8 4h12v6a6 6 0 0 1-12 0V4z" fill="#E7A15C" />
                  <path d="M8 6H4.5v2.5A3.5 3.5 0 0 0 8 12M20 6h3.5v2.5A3.5 3.5 0 0 1 20 12" stroke="#E7A15C" stroke-width="2" />
                  <path d="M11 15.5h6V21h3v2H8v-2h3v-5.5z" fill="#D98A43" />
                  <path d="M14 7l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.4L14 7z" fill="#FFD98A" />
                </svg>
              </button>
            </div>
          </header>

          <div class="stage-player-wrap">
            <LivePreviewPlayer
              v-if="streams.length && !streamUnavailable"
              :key="`room-${roomId}`"
              :url="streams"
              :roomData="room"
              :isPlay="true"
              :showEnterOverlay="false"
              :roomMode="true"
              @streamUnavailable="streamUnavailable = true"
            />
            <div v-else class="stage-cover-fallback">
              <img :src="cover" :alt="roomTitle" />
              <div class="stage-cover-mask"></div>
              <div class="stream-offline-tip">
                <span class="offline-dot"></span>
                <span>直播流暂时不可用，正在展示直播封面</span>
              </div>
            </div>

            <!-- 直播弹幕画布（对齐真实直播间 CanvasDanmakuPlugin，覆盖整个视频区域） -->
            <canvas
              ref="danmakuCanvasRef"
              class="live-danmaku-canvas"
              :class="{ disabled: !danmakuEnabled }"
            ></canvas>
          </div>

          <!-- 底部礼物栏 -->
          <div class="gift-bar">
            <div class="gift-quick-list">
              <button
                v-for="gift in bottomGifts"
                :key="gift.id"
                type="button"
                class="gift-quick-item"
                :class="{ selected: String(selectedGift?.id) === String(gift.id) }"
                :title="`${gift.name} ${gift.diamond}钻`"
                @click="selectGift(gift)"
              >
                <img v-if="gift.labelIcon" class="gift-corner" :src="gift.labelIcon" alt="" />
                <span class="gift-icon-wrap">
                  <img class="gift-main-icon" :src="gift.icon" :alt="gift.name" loading="lazy" />
                </span>
                <span class="gift-quick-name">{{ gift.name }}</span>
                <span class="gift-quick-price">{{ gift.diamond }}钻</span>
                <span class="gift-send-mask" @click.stop="sendGift(gift)">赠送</span>
              </button>
              <button
                v-if="!bottomGifts.length"
                type="button"
                class="gift-quick-item placeholder"
                @click="showGiftPanel = true"
              >
                <span class="gift-quick-name">礼物加载中...</span>
              </button>
            </div>

            <button type="button" class="gift-more-tile" data-e2e="gifts-switch" @click="showGiftPanel = true">
              <span class="gift-more-icon" aria-hidden="true"></span>
              <span class="gift-more-label">
                <span>更多</span>
                <svg viewBox="0 0 6 10" width="6" height="10" fill="none">
                  <path fill-rule="evenodd" clip-rule="evenodd" d="M.646.646a.5.5 0 0 1 .708 0l4 4a.5.5 0 0 1 0 .708l-4 4a.5.5 0 1 1-.708-.708L4.293 5 .646 1.354a.5.5 0 0 1 0-.708z" fill="currentColor" />
                </svg>
              </span>
            </button>

            <div class="gift-bar-actions">
              <button type="button" class="gift-action-btn recharge" data-e2e="recharge-btn" @click="showToast('充值功能仅在客户端开放')">
                <span class="gift-action-icon recharge-icon" aria-hidden="true"></span>
                <span class="gift-action-text-wrap">
                  <span>4</span>
                  <svg class="action-chevron" viewBox="0 0 6 10" width="6" height="10" fill="none">
                    <path fill-rule="evenodd" clip-rule="evenodd" d="M.646.646a.5.5 0 0 1 .708 0l4 4a.5.5 0 0 1 0 .708l-4 4a.5.5 0 1 1-.708-.708L4.293 5 .646 1.354a.5.5 0 0 1 0-.708z" fill="currentColor" />
                  </svg>
                </span>
              </button>
              <button type="button" class="gift-action-btn task" data-e2e="task-center-entrance" @click="showToast('做任务领奖励仅做前端演示')">
                <span class="gift-action-icon task-icon" aria-hidden="true"></span>
                <span class="gift-action-task-text">得奖励</span>
                <svg class="action-chevron" viewBox="0 0 6 10" width="6" height="10" fill="none">
                  <path fill-rule="evenodd" clip-rule="evenodd" d="M.646.646a.5.5 0 0 1 .708 0l4 4a.5.5 0 0 1 0 .708l-4 4a.5.5 0 1 1-.708-.708L4.293 5 .646 1.354a.5.5 0 0 1 0-.708z" fill="currentColor" />
                </svg>
              </button>
            </div>
          </div>

          <!-- 礼物面板（对齐真实抖音直播间：推荐/跨年/展馆/发现/粉丝团/等级/背包 + 4 列礼物网格） -->
          <transition name="gift-panel">
            <div v-if="showGiftPanel" class="gift-panel-wrap" @click.self="showGiftPanel = false">
              <div class="gift-panel">
                <button type="button" class="gift-panel-close" aria-label="关闭" @click="showGiftPanel = false">
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
                    <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
                  </svg>
                </button>
                <div class="gift-panel-top">
                  <span class="gift-panel-slogan">赠主播一个小礼物吧，开启荣耀等级之旅~</span>
                  <button type="button" class="gift-personal-btn" @click="showToast('个人中心仅做前端演示')">个人中心</button>
                </div>
                <div class="gift-panel-tabs-row">
                  <div class="gift-panel-tabs">
                    <button
                      v-for="tab in giftPanelTabs"
                      :key="tab"
                      type="button"
                      :class="{ active: activeGiftTab === tab }"
                      @click="activeGiftTab = tab"
                    >
                      {{ tab }}
                    </button>
                  </div>
                  <button type="button" class="gift-panel-search" aria-label="搜索礼物" @click="showToast('搜索功能仅做前端演示')">
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="none">
                      <circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" stroke-width="1.8" />
                      <path d="M16 16l4.2 4.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
                    </svg>
                  </button>
                </div>
                <div class="gift-panel-grid">
                  <button
                    v-for="gift in panelGifts"
                    :key="`panel-${gift.id}`"
                    type="button"
                    class="gift-panel-item"
                    :class="{ selected: String(selectedGift?.id) === String(gift.id) }"
                    @click="selectGift(gift)"
                  >
                    <span v-if="gift.labelIcon" class="gift-panel-corner">
                      <img :src="gift.labelIcon" alt="" />
                    </span>
                    <span class="gift-icon-box">
                      <img :src="gift.icon" :alt="gift.name" loading="lazy" />
                    </span>
                    <span class="gift-name">{{ gift.name }}</span>
                    <span class="gift-diamond">{{ gift.diamond }}钻</span>
                    <span class="gift-panel-send">赠送</span>
                  </button>
                  <div v-if="!panelGifts.length" class="gift-panel-empty">{{ panelEmptyText }}</div>
                </div>
              </div>
            </div>
          </transition>
        </div>

        <!-- 右侧在线观众 + 聊天区 -->
        <aside class="room-side" :class="{ collapsed: sideCollapsed }">
          <div class="side-hero" :class="{ expanded: audienceExpanded }">
            <div class="online-topbar">
              <div class="online-topbar-left" @click="audienceExpanded = !audienceExpanded">
                <button
                  type="button"
                  class="online-collapse-btn"
                  title="收起侧边栏"
                  aria-label="收起侧边栏"
                  @click.stop="sideCollapsed = true"
                >
                  <svg viewBox="0 0 24 24" width="24" height="24" fill="none">
                    <path fill-rule="evenodd" clip-rule="evenodd" d="M12 17.75H4v-1.5h8v1.5zm5.19-6.5l-2.72-2.72 1.06-1.06 4 4a.75.75 0 010 1.06l-4 4-1.06-1.06 2.72-2.72H4v-1.5h13.19zM4 7.75h8v-1.5H4v1.5z" fill="currentColor" />
                  </svg>
                </button>
                <span class="online-label">在线观众</span>
                <span class="online-sep">·</span>
                <span class="online-count">{{ viewerText }}</span>
                <span class="online-help">?</span>
              </div>
            </div>

            <div class="viewer-filters">
              <button
                type="button"
                class="viewer-filter"
                :class="{ active: viewerFilter === 'all' }"
                @click="viewerFilter = 'all'"
              >
                <p>全部</p>
              </button>
              <button
                type="button"
                class="viewer-filter"
                :class="{ active: viewerFilter === 'spend' }"
                @click="viewerFilter = 'spend'"
              >
                <p>1000贡献用户(0)</p>
              </button>
              <button
                type="button"
                class="viewer-filter"
                :class="{ active: viewerFilter === 'high' }"
                @click="viewerFilter = 'high'"
              >
                <p>高等级用户</p>
              </button>
            </div>

            <div class="viewer-rank-list" :class="{ scrollable: audienceExpanded || filteredViewers.length > 3 }">
              <div
                v-for="(viewer, idx) in filteredViewers"
                :key="`${viewer.uid}-${idx}`"
                class="viewer-rank-row"
                :class="`rank-${Math.min(idx + 1, 4)}`"
              >
                <span class="viewer-rank-num top">{{ idx + 1 }}</span>
                <span class="viewer-avatar-wrap">
                  <img v-if="viewer.avatar" :src="viewer.avatar" alt="" />
                  <span v-else class="viewer-avatar-fallback">{{ viewer.name.slice(0, 1) }}</span>
                </span>
                <span class="viewer-info">
                  <span class="viewer-name">{{ viewer.name }}</span>
                  <img
                    v-if="viewer.level"
                    class="viewer-level-badge"
                    :src="levelBadgeUrl(viewer.level)"
                    height="14"
                    alt=""
                  />
                </span>
              </div>
              <div v-if="!filteredViewers.length" class="viewer-empty">
                {{ viewerFilter === 'spend' ? '暂无 1000 贡献用户' : '暂无在线观众' }}
              </div>
            </div>
          </div>

          <div class="chat-panel">
            <div ref="chatListRef" class="chat-list">
              <div
                v-for="msg in messages"
                :key="msg.id"
                class="chat-message"
                :class="msg.kind"
              >
                <template v-if="msg.kind === 'system'">
                  <span class="chat-system">{{ msg.text }}</span>
                </template>
                <template v-else-if="msg.kind === 'gift'">
                  <img
                    v-if="msg.level"
                    class="chat-level-img"
                    :src="levelBadgeUrl(msg.level)"
                    height="18"
                    alt=""
                  />
                  <span class="chat-name">{{ msg.name }}</span>
                  <span class="chat-gift-text">{{ msg.text }}</span>
                  <span class="chat-gift-chip">
                    <svg viewBox="0 0 20 20" width="16" height="16" fill="none">
                      <rect x="3" y="7.5" width="14" height="9.5" rx="2" fill="#FF3B6B" />
                      <rect x="2.5" y="5.5" width="15" height="4" rx="1.3" fill="#FF6B8E" />
                      <rect x="8.8" y="5.5" width="2.4" height="11.5" fill="#FFD0DB" />
                      <path d="M10 5.5c-2.6 0-4.1-.9-4.1-2 0-.9.9-1.3 1.7-.9 1 .5 1.9 1.5 2.4 2.9zm0 0c2.6 0 4.1-.9 4.1-2 0-.9-.9-1.3-1.7-.9-1 .5-1.9 1.5-2.4 2.9z" fill="#FF8AA6" />
                    </svg>
                    {{ msg.giftName }}
                  </span>
                  <span class="chat-gift-count">× 1</span>
                </template>
                <template v-else-if="msg.kind === 'join'">
                  <img
                    v-if="msg.level"
                    class="chat-level-img"
                    :src="levelBadgeUrl(msg.level)"
                    height="18"
                    alt=""
                  />
                  <span class="chat-join-name">{{ msg.name }}</span>
                  <span class="chat-join-text">{{ msg.text }}</span>
                </template>
                <template v-else>
                  <img
                    v-if="msg.level"
                    class="chat-level-img"
                    :src="levelBadgeUrl(msg.level)"
                    height="18"
                    alt=""
                  />
                  <span class="chat-name">{{ msg.name }}：</span>
                  <span class="chat-text">{{ msg.text }}</span>
                </template>
              </div>
            </div>

            <div class="chat-input-row">
              <input
                v-model="chatInput"
                type="text"
                placeholder="与大家互动一下..."
                maxlength="50"
                @keydown.enter="sendMessage"
              />
              <button type="button" class="chat-emoji-btn" title="表情" @click="chatInput += ' 😄'">
                <svg viewBox="0 0 24 24" width="24" height="24" fill="none">
                  <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.7" />
                  <circle cx="8.9" cy="10.1" r="1.05" fill="currentColor" />
                  <circle cx="15.1" cy="10.1" r="1.05" fill="currentColor" />
                  <path d="M8.4 14c.85 1.35 2.05 2.05 3.6 2.05s2.75-.7 3.6-2.05" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
                </svg>
              </button>
              <button
                type="button"
                class="chat-send-btn"
                :class="{ active: !!chatInput.trim() }"
                :disabled="!chatInput.trim()"
                title="发送"
                @click="sendMessage"
              >
                <svg viewBox="0 0 24 24" width="24" height="24" fill="none">
                  <circle cx="12" cy="12" r="10" fill="currentColor" />
                  <path class="send-arrow" d="M12 17V7.6m0 0l-3.8 3.8M12 7.6l3.8 3.8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </button>
            </div>
          </div>
        </aside>
        <button
          v-if="sideCollapsed"
          type="button"
          class="side-expand-btn"
          title="展开评论区"
          aria-label="展开评论区"
          @click="sideCollapsed = false"
        >
          <span class="side-expand-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none">
              <path fill-rule="evenodd" clip-rule="evenodd" d="M12 17.75H4v-1.5h8v1.5zm5.19-6.5l-2.72-2.72 1.06-1.06 4 4a.75.75 0 010 1.06l-4 4-1.06-1.06 2.72-2.72H4v-1.5h13.19zM4 7.75h8v-1.5H4v1.5z" fill="currentColor" />
            </svg>
          </span>
          <span class="side-expand-avatars" aria-hidden="true">
            <img v-for="viewer in collapsedViewers" :key="viewer.uid" :src="viewer.avatar" alt="" />
          </span>
          <span class="side-expand-count">{{ viewerText }}</span>
        </button>
      </div>

      <transition name="toast">
        <div v-if="toast" class="room-toast">{{ toast }}</div>
      </transition>
      <LiveRecordPanel
        v-if="showRecordPanel"
        @close="showRecordPanel = false"
      />
    </template>
  </div>
</template>

<style scoped>
.live-room-page {
  position: fixed;
  inset: 0;
  z-index: 1000;
  background: var(--color-bg-b0);
  color: var(--color-text-t1);
  overflow: hidden;
  font-family: 'PingFang SC', 'Microsoft YaHei', sans-serif;
}

.room-loading,
.room-error {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  background: var(--color-bg-b0);
}

.room-loading :deep(.loading) {
  margin: 0;
  padding: 0;
}

.room-loading :deep(.loading-content-text) {
  color: rgba(255, 255, 255, 0.75);
}

.room-error-title {
  font-size: 18px;
  font-weight: 600;
}

.room-error-msg {
  font-size: 13px;
  color: rgba(255, 255, 255, 0.5);
}

.room-error-actions {
  display: flex;
  gap: 12px;
  margin-top: 6px;
}

.btn-ghost,
.btn-primary {
  height: 36px;
  padding: 0 22px;
  border-radius: 6px;
  font-size: 14px;
  cursor: pointer;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
}

.btn-primary {
  border-color: transparent;
  background: #fe2c55;
}

.room-topbar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 40;
  height: 72px;
  padding: 0 22px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: linear-gradient(180deg, rgba(0, 0, 0, 0.62), rgba(0, 0, 0, 0));
  pointer-events: none;
}

.topbar-left,
.topbar-right {
  display: flex;
  align-items: center;
  pointer-events: auto;
}

.topbar-left {
  gap: 12px;
  min-width: 0;
}

.back-btn {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(20, 20, 26, 0.5);
  color: #fff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex: 0 0 auto;
  backdrop-filter: blur(8px);
}

.back-btn:hover {
  background: rgba(255, 255, 255, 0.16);
}

.anchor-profile {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}

.anchor-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  object-fit: cover;
  border: 1.5px solid rgba(255, 255, 255, 0.72);
  flex: 0 0 auto;
}

.anchor-meta {
  min-width: 0;
}

.anchor-name-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.anchor-name {
  font-size: 14px;
  font-weight: 600;
  color: #fff;
  max-width: 140px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.anchor-level {
  padding: 1px 5px;
  border-radius: 3px;
  background: rgba(254, 44, 85, 0.85);
  font-size: 10px;
  line-height: 14px;
}

.anchor-room-title {
  margin-top: 2px;
  font-size: 11px;
  color: rgba(255, 255, 255, 0.62);
  max-width: 240px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.follow-btn {
  height: 30px;
  padding: 0 16px;
  border-radius: 4px;
  border: 0;
  background: #fe2c55;
  color: #fff;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  font-family: inherit;
}

.follow-btn.active {
  background: rgba(255, 255, 255, 0.16);
  color: rgba(255, 255, 255, 0.82);
}

.fans-btn {
  height: 30px;
  padding: 0 12px;
  border-radius: 4px;
  border: 1px solid rgba(255, 214, 102, 0.45);
  background: rgba(255, 190, 60, 0.18);
  color: #ffe3a3;
  font-size: 12px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
  font-family: inherit;
}

.fans-btn.active {
  background: rgba(255, 190, 60, 0.32);
}

.fans-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #ffd166;
}

.topbar-right {
  gap: 10px;
  flex: 0 0 auto;
}

.rank-entry {
  height: 30px;
  padding: 0 12px;
  border-radius: 15px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(20, 20, 26, 0.5);
  color: rgba(255, 255, 255, 0.86);
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  cursor: pointer;
  font-family: inherit;
  backdrop-filter: blur(8px);
}

.rank-num {
  color: #ffd166;
  font-weight: 600;
}

.quality-tag {
  padding: 5px 10px;
  border-radius: 4px;
  background: linear-gradient(90deg, rgba(255, 190, 60, 0.25), rgba(255, 132, 0, 0.16));
  border: 1px solid rgba(255, 196, 84, 0.28);
  color: #ffdc8a;
  font-size: 11px;
  white-space: nowrap;
}

.room-main {
  width: 100%;
  height: 100%;
  display: flex;
}

.stage-area {
  position: relative;
  flex: 1;
  min-width: 0;
  height: 100%;
  background: #000;
  overflow: hidden;
}

.douyin-player-dynamic-background {
  position: absolute;
  left: 0;
  right: 0;
  top: auto;
  bottom: 0;
  height: 88px;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
  background: #000;
}

.douyin-player-dynamic-bg-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  /* 低分辨率画布放大本身就有模糊效果，只对 88px 高底栏做轻量模糊 */
  filter: blur(10px) saturate(1.1);
  transform: scale(1.08);
  transform-origin: center;
  will-change: auto;
}

.douyin-player-dynamic-background-mask {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
}

.stage-player-wrap {
  position: relative;
  z-index: 1;
  width: 100%;
  height: 100%;
}

.stage-player-wrap :deep(.live-preview-player),
.stage-player-wrap :deep(.xgplayer) {
  width: 100% !important;
  height: 100% !important;
}

.stage-player-wrap :deep(.stream-indicator) {
  display: none !important;
}

.stage-cover-fallback {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #101016;
}

.stage-cover-fallback img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  filter: blur(2px) brightness(0.82);
  transform: scale(1.03);
}

.stage-cover-mask {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at center, rgba(0, 0, 0, 0.1), rgba(0, 0, 0, 0.55));
}

.stream-offline-tip {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  padding: 9px 16px;
  border-radius: 20px;
  background: rgba(0, 0, 0, 0.56);
  color: rgba(255, 255, 255, 0.8);
  font-size: 13px;
  display: flex;
  align-items: center;
  gap: 8px;
  backdrop-filter: blur(8px);
  white-space: nowrap;
}

.offline-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #ffb02e;
}

.stage-bottom-fade {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 150px;
  pointer-events: none;
  background: linear-gradient(180deg, transparent, rgba(0, 0, 0, 0.78));
  z-index: 8;
}

.stage-room-meta {
  position: absolute;
  left: 20px;
  bottom: 76px;
  z-index: 12;
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.8);
  pointer-events: none;
}

.live-status-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 7px;
  border-radius: 3px;
  background: rgba(254, 44, 85, 0.92);
  color: #fff;
  font-size: 11px;
}

.live-status-badge i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #fff;
}

.gift-bar {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 62px;
  z-index: 18;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 16px;
  background: rgba(16, 16, 21, 0.88);
  border-top: 1px solid rgba(255, 255, 255, 0.07);
  backdrop-filter: blur(10px);
}

.gift-entry-btn {
  width: 36px;
  height: 36px;
  flex: 0 0 auto;
  border: 0;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.08);
  color: #ffd166;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.gift-entry-btn.selected {
  background: rgba(254, 44, 85, 0.22);
  color: #ff7a99;
}

.gift-quick-list {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  overflow-x: auto;
  scrollbar-width: none;
}

.gift-quick-list::-webkit-scrollbar {
  display: none;
}

.gift-quick-item {
  flex: 0 0 auto;
  width: 54px;
  border: 0;
  background: transparent;
  padding: 4px 2px;
  border-radius: 6px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  color: rgba(255, 255, 255, 0.68);
  font-size: 10px;
  cursor: pointer;
  font-family: inherit;
}

.gift-quick-item:hover,
.gift-quick-item.selected {
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
}

.gift-quick-item img {
  width: 30px;
  height: 30px;
  object-fit: contain;
}

.gift-quick-item span {
  max-width: 52px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.gift-placeholder-icon {
  width: 30px;
  height: 30px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
}

.gift-bar-actions {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 8px;
}

.more-gift-btn,
.recharge-btn,
.send-gift-btn {
  height: 30px;
  padding: 0 10px;
  border-radius: 5px;
  font-size: 12px;
  cursor: pointer;
  font-family: inherit;
  white-space: nowrap;
}

.more-gift-btn {
  border: 0;
  background: transparent;
  color: rgba(255, 255, 255, 0.7);
  display: inline-flex;
  align-items: center;
  gap: 3px;
}

.more-gift-btn:hover {
  color: #fff;
}

.recharge-btn {
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: transparent;
  color: rgba(255, 255, 255, 0.72);
}

.send-gift-btn {
  border: 0;
  background: #fe2c55;
  color: #fff;
  font-weight: 500;
  padding: 0 14px;
}

.send-gift-btn:hover {
  background: #ff4369;
}

.gift-panel-wrap {
  position: absolute;
  inset: 0;
  z-index: 30;
  display: flex;
  align-items: flex-end;
}

.gift-panel {
  width: 100%;
  height: 310px;
  margin-bottom: 62px;
  background: rgba(22, 22, 29, 0.97);
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow: 0 -12px 40px rgba(0, 0, 0, 0.4);
  display: flex;
  flex-direction: column;
  padding: 14px 20px 18px;
  box-sizing: border-box;
}

.gift-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  flex: 0 0 auto;
}

.gift-panel-tabs {
  display: flex;
  align-items: center;
  gap: 20px;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.5);
}

.gift-panel-tabs .active {
  color: #fff;
  font-weight: 600;
}

.gift-panel-close {
  border: 0;
  background: transparent;
  color: rgba(255, 255, 255, 0.55);
  font-size: 24px;
  line-height: 24px;
  cursor: pointer;
}

.gift-panel-grid {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: grid;
  grid-template-columns: repeat(10, minmax(0, 1fr));
  gap: 8px;
  padding-right: 4px;
}

.gift-panel-item {
  border: 1px solid transparent;
  background: transparent;
  border-radius: 8px;
  padding: 8px 4px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  color: rgba(255, 255, 255, 0.85);
  font-family: inherit;
}

.gift-panel-item:hover,
.gift-panel-item.selected {
  background: rgba(255, 255, 255, 0.08);
  border-color: rgba(254, 44, 85, 0.5);
}

.gift-icon-box {
  width: 42px;
  height: 42px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.gift-icon-box img {
  width: 42px;
  height: 42px;
  object-fit: contain;
}

.gift-name {
  font-size: 12px;
  max-width: 76px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.gift-diamond {
  font-size: 11px;
  color: #ffd166;
}

.gift-panel-empty {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 160px;
  color: rgba(255, 255, 255, 0.45);
  font-size: 13px;
}

.gift-panel-enter-active,
.gift-panel-leave-active {
  transition: opacity 0.18s ease;
}

.gift-panel-enter-from,
.gift-panel-leave-to {
  opacity: 0;
}

.room-side {
  width: clamp(310px, 21.5vw, 540px);
  flex: 0 0 auto;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--color-bg-b1);
  border-left: 1px solid var(--color-line-l1);
}

.anchor-camera {
  position: relative;
  flex: 0 0 auto;
  height: clamp(230px, 39vh, 560px);
  overflow: hidden;
  background: var(--color-bg-b2);
}

.camera-bg {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  filter: brightness(0.72) saturate(0.9);
}

.camera-shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(0, 0, 0, 0.5) 0%, transparent 32%, rgba(0, 0, 0, 0.6) 100%);
}

.camera-live-badge {
  position: absolute;
  top: 76px;
  right: 14px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 7px;
  border-radius: 3px;
  background: #fe2c55;
  color: #fff;
  font-size: 10px;
  letter-spacing: 0.5px;
}

.camera-live-badge i {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #fff;
}

.camera-caption {
  position: absolute;
  left: 14px;
  right: 14px;
  bottom: 14px;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  font-size: 13px;
  font-weight: 600;
  color: #fff;
}

.camera-caption-sub {
  font-size: 11px;
  font-weight: 400;
  color: rgba(255, 255, 255, 0.56);
}

.chat-panel {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: var(--color-bg-b1);
}

.chat-online-row {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 6px;
  height: 40px;
  padding: 0 14px;
  border-bottom: 1px solid var(--color-line-l1);
  color: var(--color-text-t3);
  font-size: 12px;
}

.online-count {
  color: var(--color-text-t1);
  font-weight: 500;
}

.online-avatars {
  margin-left: auto;
  display: inline-flex;
}

.online-avatars img {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  object-fit: cover;
  border: 1px solid var(--color-bg-b1);
  margin-left: -5px;
}

.chat-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 14px 14px 8px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.16) transparent;
}

.chat-message {
  font-size: 13px;
  line-height: 20px;
  word-break: break-word;
  flex: 0 0 auto;
}

.chat-message.system .chat-system {
  display: inline-block;
  padding: 7px 10px;
  border-radius: 6px;
  background: rgba(254, 44, 85, 0.12);
  color: #ff7f9b;
  font-size: 12px;
  line-height: 18px;
}

.chat-message.join .chat-join {
  color: var(--color-text-t3);
  font-size: 12px;
}

.chat-message.anchor .chat-name,
.chat-message.self .chat-name {
  color: #7bc3ff;
}

.chat-message.normal .chat-name {
  color: #8ab4e8;
}

.chat-message.anchor .chat-text {
  color: var(--color-text-t1);
}

.chat-message.self .chat-name {
  color: #ffd166;
}

.chat-message.self .chat-text {
  color: var(--color-text-t1);
}

.chat-quick-row {
  flex: 0 0 auto;
  display: flex;
  gap: 8px;
  padding: 0 14px 8px;
  overflow: hidden;
}

.chat-quick-row button {
  flex: 0 0 auto;
  border: 1px solid var(--color-line-l2);
  background: var(--color-secondary-default);
  color: var(--color-text-t3);
  border-radius: 12px;
  padding: 3px 9px;
  font-size: 11px;
  cursor: pointer;
  font-family: inherit;
  white-space: nowrap;
}

.chat-quick-row button:hover {
  color: var(--color-text-t1);
  background: var(--color-secondary-hover);
}

.chat-input-row {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px 12px;
  border-top: 1px solid var(--color-line-l1);
}

.chat-input-box {
  flex: 1;
  min-width: 0;
  height: 38px;
  border-radius: 6px;
  background: var(--color-secondary-default);
  display: flex;
  align-items: center;
  padding: 0 8px 0 12px;
  box-sizing: border-box;
}

.chat-input-box input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--color-text-t1);
  font-size: 13px;
  font-family: inherit;
}

.chat-input-box input::placeholder {
  color: var(--color-text-t4);
}

.emoji-btn {
  border: 0;
  background: transparent;
  color: var(--color-text-t3);
  padding: 4px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
}

.emoji-btn:hover {
  color: var(--color-text-t1);
}

.chat-send-btn {
  flex: 0 0 auto;
  height: 38px;
  padding: 0 16px;
  border: 0;
  border-radius: 6px;
  background: #fe2c55;
  color: #fff;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  font-family: inherit;
}

.chat-send-btn:hover {
  background: #ff4369;
}

/* ===== 按抖音网页版直播间真实 DOM 尺寸对齐（2560×1311 基准） ===== */
.room-topbar {
  height: 50px;
  padding: 0 10px 0 16px;
  gap: 8px;
  background: transparent;
}

.topbar-left {
  gap: 12px;
}

.back-btn {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  border: 0;
  background: rgba(0, 0, 0, 0.35);
  color: #fff;
  backdrop-filter: blur(8px);
}

.back-btn:hover {
  background: rgba(0, 0, 0, 0.5);
}

.anchor-pill {
  height: 36px;
  padding: 2px 4px 2px 2px;
  border-radius: 18px;
  background: rgba(0, 0, 0, 0.24);
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  backdrop-filter: blur(8px);
}

.anchor-avatar {
  width: 32px;
  height: 32px;
  border: 0;
}

.anchor-meta {
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
  line-height: 1;
}

.anchor-name {
  font-size: 14px;
  line-height: 18px;
  font-weight: 500;
  color: #fff;
  max-width: 150px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.anchor-room-title {
  margin-top: 0;
  font-size: 11px;
  line-height: 14px;
  color: rgba(255, 255, 255, 0.6);
  max-width: 150px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.follow-btn {
  height: 32px;
  padding: 0 8px 0 12px;
  border-radius: 16px;
  background: #fe2c55;
  color: #fff;
  font-size: 14px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex: 0 0 auto;
  margin-left: 2px;
  line-height: 1;
}

.follow-btn.active {
  background: rgba(255, 255, 255, 0.18);
  color: rgba(255, 255, 255, 0.8);
  padding-right: 12px;
}

.follow-g-badge {
  width: 17px;
  height: 17px;
  border-radius: 4px;
  background: #fff;
  color: #fe2c55;
  font-size: 12px;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
}

.follow-btn.active .follow-g-badge {
  display: none;
}

.more-btn {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 0;
  background: rgba(255, 255, 255, 0.12);
  color: rgba(255, 255, 255, 0.85);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex: 0 0 auto;
  padding: 0;
}

.more-btn:hover {
  background: rgba(255, 255, 255, 0.2);
}

.topbar-right {
  gap: 8px;
}

.record-entry-btn {
  height: 32px;
  padding: 0 12px;
  border: 0;
  border-radius: 16px;
  background: rgba(0, 0, 0, 0.24);
  color: rgba(255, 255, 255, 0.95);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 500;
  line-height: 32px;
  cursor: pointer;
  font-variant-numeric: tabular-nums;
  backdrop-filter: blur(8px);
  transition: background 0.16s ease;
}

.record-entry-btn:hover {
  background: rgba(255, 255, 255, 0.18);
}

.record-entry-btn.recording {
  background: rgba(254, 44, 85, 0.26);
}

.record-entry-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #fe2c55;
  flex: 0 0 6px;
}

.record-entry-btn.recording .record-entry-dot {
  animation: record-entry-pulse 1.2s ease-out infinite;
}

@keyframes record-entry-pulse {
  0% {
    box-shadow: 0 0 0 0 rgba(254, 44, 85, 0.55);
  }
  70% {
    box-shadow: 0 0 0 5px rgba(254, 44, 85, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(254, 44, 85, 0);
  }
}

.rank-card {
  position: relative;
  width: 72px;
  height: 48px;
  padding: 5px 10px;
  border: 0;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.24);
  color: #fff;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  gap: 1px;
  cursor: pointer;
  font-family: inherit;
  text-align: left;
  backdrop-filter: blur(8px);
}

.rank-title {
  font-size: 12px;
  line-height: 16px;
  font-weight: 400;
  color: rgba(255, 255, 255, 0.95);
}

.rank-num {
  font-size: 14px;
  line-height: 18px;
  font-weight: 700;
  color: #fff;
}

.rank-trophy {
  position: absolute;
  right: 5px;
  bottom: 4px;
  pointer-events: none;
}

/* 底部礼物栏：88px 高，20 个 92px 横向礼物项 + 更多 + 充值/得奖励 */
.gift-bar {
  height: 88px;
  padding: 0 8px 8px;
  gap: 0;
  align-items: flex-end;
  box-sizing: border-box;
  background: rgba(10, 11, 15, 0.56);
  border-top: 0;
  backdrop-filter: blur(18px);
}

.gift-quick-list {
  flex: 1;
  min-width: 0;
  height: 80px;
  display: flex;
  align-items: stretch;
  gap: 0;
  overflow-x: auto;
  overflow-y: hidden;
  border-radius: 0;
  scrollbar-width: none;
}

.gift-quick-item {
  position: relative;
  flex: 1 1 0;
  min-width: 58px;
  max-width: 93px;
  width: auto;
  height: 80px;
  padding: 2px 0 0;
  border: 0;
  border-radius: 0;
  background: rgba(242, 242, 244, 0.08);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  gap: 0;
  overflow: hidden;
  color: rgba(255, 255, 255, 0.75);
  font-size: 12px;
  cursor: pointer;
  font-family: inherit;
  box-sizing: border-box;
}

.gift-quick-item:first-child {
  border-radius: 8px 0 0 8px;
}

.gift-quick-item:hover,
.gift-quick-item.selected {
  background: rgba(242, 242, 244, 0.16);
  color: rgba(255, 255, 255, 0.95);
}

.gift-quick-item .gift-icon-wrap {
  position: relative;
  width: 40px;
  height: 40px;
  flex: 0 0 40px;
  max-width: none;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: visible;
}

.gift-quick-item img.gift-main-icon {
  width: 38px;
  height: 38px;
  object-fit: contain;
  display: block;
}

.gift-quick-item img.gift-corner {
  position: absolute;
  left: 4px;
  top: 4px;
  width: 92px;
  height: 13px;
  max-width: none;
  object-fit: contain;
  object-position: left center;
  pointer-events: none;
  z-index: 2;
}

.gift-quick-item .gift-quick-name {
  display: block;
  margin-top: 4px;
  height: 16px;
  line-height: 16px;
  max-width: 100%;
  padding: 0 4px;
  box-sizing: border-box;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.75);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.gift-quick-item .gift-quick-price {
  display: block;
  height: 16px;
  line-height: 16px;
  max-width: none;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.5);
  white-space: nowrap;
}

.gift-quick-item .gift-send-mask {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 24px;
  max-width: none;
  background: #fe2c55;
  color: #fff;
  font-size: 12px;
  line-height: 24px;
  text-align: center;
  display: none;
  z-index: 3;
  cursor: pointer;
}

.gift-quick-item:hover .gift-send-mask,
.gift-quick-item.selected .gift-send-mask {
  display: block;
}

.gift-quick-item.placeholder {
  cursor: pointer;
  justify-content: center;
  font-size: 12px;
}

.gift-more-tile {
  flex: 0 0 66px;
  width: 66px;
  height: 80px;
  padding: 0;
  border: 0;
  border-radius: 0 8px 8px 0;
  background: rgba(242, 242, 244, 0.08);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  color: rgba(255, 255, 255, 0.75);
  cursor: pointer;
  font-family: inherit;
  box-sizing: border-box;
}

.gift-more-tile:hover {
  background: rgba(242, 242, 244, 0.16);
}

.gift-more-icon {
  display: block;
  width: 27px;
  height: 27px;
}

.gift-more-label {
  display: inline-flex;
  align-items: center;
  gap: 1px;
  font-size: 12px;
  line-height: 16px;
  color: rgba(255, 255, 255, 0.75);
}

.gift-bar-actions {
  flex: 0 0 92px;
  width: 92px;
  height: 80px;
  padding-left: 8px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  box-sizing: border-box;
}

.gift-action-btn {
  width: 84px;
  height: 36px;
  padding: 0 5px;
  border: 0;
  border-radius: 8px;
  background: rgba(242, 242, 244, 0.08);
  color: rgba(255, 255, 255, 0.9);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  font-size: 12px;
  line-height: 16px;
  cursor: pointer;
  font-family: inherit;
  white-space: nowrap;
  box-sizing: border-box;
}

.gift-action-btn:hover {
  background: rgba(242, 242, 244, 0.16);
}

.gift-action-btn .action-chevron {
  color: rgba(255, 255, 255, 0.55);
  flex: 0 0 auto;
}

.gift-panel {
  margin-bottom: 88px;
}

/* 右侧面板：538px 宽，236px 主播画面 + 在线观众/榜单浮层 + 聊天区 */
.room-side {
  width: clamp(320px, 21.02vw, 538px);
  background: var(--color-bg-b1);
  border-left: 0;
  overflow: hidden;
}

.side-hero {
  position: relative;
  flex: 0 0 236px;
  height: 236px;
  border-radius: 0 0 16px 16px;
  overflow: hidden;
  background: var(--color-bg-b2);
  color: #fff;
}

.side-hero .camera-bg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  filter: brightness(0.82) saturate(0.95);
}

.side-hero-shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(22, 24, 35, 0.34) 0%, rgba(22, 24, 35, 0.08) 36%, rgba(22, 24, 35, 0.82) 100%);
  pointer-events: none;
}

.online-topbar {
  position: relative;
  z-index: 2;
  height: 48px;
  padding: 0 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: rgba(255, 255, 255, 0.9);
  box-sizing: border-box;
}

.online-topbar-left {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 14px;
  line-height: 20px;
}

.online-list-icon {
  opacity: 0.9;
  flex: 0 0 auto;
}

.online-label {
  font-size: 14px;
  line-height: 20px;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.9);
}

.online-sep {
  color: rgba(255, 255, 255, 0.7);
}

.online-count {
  font-size: 14px;
  line-height: 20px;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.9);
}

.online-help {
  width: 14px;
  height: 14px;
  margin-left: 2px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.5);
  color: rgba(255, 255, 255, 0.75);
  font-size: 10px;
  line-height: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
}

.online-filter-btn {
  width: 20px;
  height: 20px;
  padding: 0;
  border: 0;
  background: transparent;
  color: rgba(255, 255, 255, 0.8);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.viewer-filters {
  position: relative;
  z-index: 2;
  height: 44px;
  padding: 4px 16px 16px;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 8px;
  overflow: hidden;
}

.viewer-filter {
  flex: 0 0 auto;
  height: 24px;
  padding: 0 10px;
  border: 0;
  border-radius: 6px;
  background: rgba(242, 242, 244, 0.08);
  color: rgba(255, 255, 255, 0.75);
  font-size: 12px;
  line-height: 24px;
  font-family: inherit;
  cursor: pointer;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
}

.viewer-filter.active {
  background: rgba(242, 242, 244, 0.16);
  color: rgba(255, 255, 255, 0.95);
}

.viewer-rank-list {
  position: relative;
  z-index: 2;
  height: 144px;
  padding: 0 18px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.viewer-rank-row {
  height: 48px;
  display: flex;
  align-items: center;
  gap: 10px;
  color: #fff;
  font-size: 12px;
  flex: 0 0 48px;
}

.viewer-rank-num {
  width: 14px;
  flex: 0 0 14px;
  font-size: 12px;
  line-height: 16px;
  text-align: center;
  color: rgba(255, 255, 255, 0.8);
  font-weight: 500;
}

.viewer-rank-num.top {
  color: #ff5a75;
}

.viewer-avatar-wrap {
  position: relative;
  width: 36px;
  height: 36px;
  flex: 0 0 36px;
  border-radius: 50%;
}

.viewer-avatar-wrap img {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
  display: block;
  border: 1px solid rgba(255, 255, 255, 0.18);
  box-sizing: border-box;
}

.viewer-crown {
  position: absolute;
  left: -2px;
  top: -6px;
  transform: rotate(-14deg);
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.45));
}

.viewer-name {
  font-size: 12px;
  line-height: 18px;
  color: rgba(255, 255, 255, 0.72);
  max-width: 110px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  margin-right: 2px;
}

.viewer-rank-row .chat-level {
  height: 16px;
  min-width: 28px;
  padding: 0 5px 0 3px;
  font-size: 10px;
  line-height: 16px;
  border-radius: 8px;
  margin-right: 0;
}

.viewer-rank-row .chat-gem {
  width: 7px;
  height: 7px;
  flex: 0 0 7px;
}

/* 聊天区：14px 消息、等级徽章、橙色系统提示、无快捷气泡 */
.chat-panel {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: var(--color-bg-b1);
}

.chat-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0 20px 8px;
  display: flex;
  flex-direction: column;
  gap: 0;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.16) transparent;
}

.chat-message {
  flex: 0 0 auto;
  padding: 6px 0;
  font-size: 14px;
  line-height: 20px;
  color: var(--color-text-t1);
  word-break: break-word;
}

.chat-message.system .chat-system {
  display: inline;
  padding: 0;
  border-radius: 0;
  background: transparent;
  color: #ffb64d;
  font-size: 13px;
  line-height: 20px;
}

.chat-message.normal .chat-name,
.chat-message.anchor .chat-name,
.chat-message.join .chat-name,
.chat-message.self .chat-name,
.chat-message.gift .chat-name {
  color: #8ce7ff;
}

.chat-message.normal .chat-text,
.chat-message.anchor .chat-text,
.chat-message.join .chat-text,
.chat-message.self .chat-text,
.chat-message.gift .chat-text {
  color: var(--color-text-t1);
}

.chat-level {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
  height: 18px;
  min-width: 30px;
  padding: 0 6px 0 4px;
  margin-right: 5px;
  border-radius: 9px;
  font-size: 11px;
  line-height: 18px;
  font-weight: 500;
  color: #fff;
  vertical-align: middle;
  box-sizing: border-box;
  letter-spacing: 0;
}

.chat-level .chat-gem {
  width: 8px;
  height: 8px;
  flex: 0 0 8px;
  border-radius: 1.5px;
  background: rgba(255, 255, 255, 0.92);
  transform: rotate(45deg);
  display: inline-block;
  position: relative;
  top: -1px;
}

.chat-level.lv-purple {
  background: linear-gradient(90deg, #8a4dff 0%, #d357ff 100%);
}

.chat-level.lv-violet {
  background: linear-gradient(90deg, #5f4bff 0%, #a75bff 100%);
}

.chat-level.lv-blue {
  background: linear-gradient(90deg, #2f6dff 0%, #5b93ff 100%);
}

.chat-level.lv-slate {
  background: linear-gradient(90deg, #47628f 0%, #6a84ad 100%);
}

.chat-gift-text {
  color: var(--color-text-t1);
  margin-right: 4px;
}

.chat-gift-chip {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  height: 20px;
  padding: 0 5px 0 2px;
  margin-right: 4px;
  border-radius: 4px;
  background: rgba(242, 242, 244, 0.12);
  color: var(--color-text-t1);
  font-size: 13px;
  line-height: 20px;
  vertical-align: middle;
  box-sizing: border-box;
}

.chat-gift-count {
  color: #ffd166;
  font-weight: 500;
}

/* 底部输入行：47px 高、8px 圆角、右置表情/发送圆图标 */
.chat-input-row {
  flex: 0 0 auto;
  margin: 0 8px 14px;
  height: 47px;
  padding: 0 4px 0 9px;
  border: 0;
  border-radius: 8px;
  background: var(--color-bg-b3);
  display: flex;
  align-items: center;
  gap: 2px;
  box-sizing: border-box;
}

.chat-input-row input {
  flex: 1;
  min-width: 0;
  height: 23px;
  padding: 0;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--color-text-t1);
  font-size: 14px;
  line-height: 23px;
  font-family: 'PingFang SC', 'Microsoft YaHei', sans-serif;
}

.chat-input-row input::placeholder {
  color: var(--color-text-t3);
}

.chat-emoji-btn,
.chat-send-btn {
  width: 34px;
  height: 34px;
  flex: 0 0 34px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-family: inherit;
}

.chat-emoji-btn {
  color: var(--color-text-t3);
}

.chat-emoji-btn:hover {
  color: var(--color-text-t2);
}

.chat-send-btn {
  color: var(--color-text-t4);
  cursor: default;
}

.chat-send-btn:hover {
  background: transparent;
}

.chat-send-btn.active {
  color: var(--color-text-t1);
  cursor: pointer;
}

.chat-send-btn .send-arrow {
  stroke: var(--color-bg-b3);
}

:global(html:not(.dark)) .chat-message.normal .chat-name,
:global(html:not(.dark)) .chat-message.anchor .chat-name,
:global(html:not(.dark)) .chat-message.join .chat-name,
:global(html:not(.dark)) .chat-message.self .chat-name,
:global(html:not(.dark)) .chat-message.gift .chat-name {
  color: #0b87c9;
}

:global(html:not(.dark)) .chat-message.system .chat-system {
  color: #b45309;
}

:global(html:not(.dark)) .chat-level {
  color: #fff;
}

:global(html:not(.dark)) .chat-name {
  color: #0b87c9;
}

.room-toast {
  position: fixed;
  left: 50%;
  top: 96px;
  transform: translateX(-50%);
  z-index: 60;
  padding: 9px 18px;
  border-radius: 6px;
  background: rgba(20, 20, 26, 0.92);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #fff;
  font-size: 13px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.32);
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

@media (max-width: 1080px) {
  .room-side { width: 300px; }
  .fans-btn { display: none; }
  .topbar-right .quality-tag { display: none; }
  .stage-room-meta { display: none; }
  .gift-bar-actions .recharge-btn { display: none; }
}

@media (max-width: 820px) {
  .room-side { display: none; }
  .gift-quick-item { width: 46px; }
  .gift-quick-item img { width: 26px; height: 26px; }
  .more-gift-btn { display: none; }
}

/* ============ 直播间视频区 / 弹幕画布 / 自绘控制栏（对齐真实抖音直播间） ============ */
.stage-player-wrap {
  position: relative;
  height: calc(100% - 88px);
  background: #000;
}

/* 使用 BasePlayer/xgplayer 原生控制栏，仅对直播间覆盖对齐真实样式 */
.stage-player-wrap :deep(.live-preview) {
  width: 100%;
  height: 100%;
}

/* 直播间控制栏是透明悬浮且会自动隐藏，视频画面铺满整个播放器，
   覆盖 xgplayer 默认给底部控制栏预留的 48px（否则底部会露出一条黑边） */
.stage-player-wrap :deep(.xg-video-container.xg-video-container) {
  bottom: 0 !important;
}

.stage-player-wrap :deep(.xgplayer-controls) {
  height: 48px !important;
  padding: 0 !important;
  background: transparent !important;
  background-color: transparent !important;
  background-image: none !important;
  box-sizing: border-box;
  opacity: 0 !important;
  visibility: hidden !important;
  pointer-events: none !important;
  transition: opacity 0.2s ease, visibility 0.2s ease !important;
}

/* 控制栏显隐交由 xgplayer controls 的 autoHide 状态类控制：
   鼠标触碰/移动时去除 xgplayer-inactive 显示，静止后恢复 xgplayer-inactive 自动隐藏 */
.stage-player-wrap :deep(.xgplayer:not(.xgplayer-inactive) .xgplayer-controls) {
  opacity: 1 !important;
  visibility: visible !important;
  pointer-events: auto !important;
}

/* 真实直播间右侧视觉顺序（从左到右）：清晰度 → 屏幕旋转 → 弹幕设置 → 礼物设置 → 音量 → 小窗 → 网页全屏 → 全屏
   图标尺寸/样式沿用 BasePlayer 与各插件自带实现，与推荐页一致 */
.stage-player-wrap :deep(.xgplayer-fullscreen) { order: 0; }
.stage-player-wrap :deep(.xgplayer-cssfullscreen) { order: 1; }
.stage-player-wrap :deep(.xgplayer-mini-win) { order: 2; }
.stage-player-wrap :deep(.xgplayer-volume) { order: 3; }
.stage-player-wrap :deep(.xgplayer-live-gift-setting) { order: 4; }
.stage-player-wrap :deep(.xgplayer-live-danmaku-setting) { order: 5; }
.stage-player-wrap :deep(.xgplayer-live-rotate) { order: 6; }
.stage-player-wrap :deep(.xgplayer-clarity-switch) { order: 7; }
.stage-player-wrap :deep(.xgplayer-live-record) { order: 8; }
.stage-player-wrap :deep(.xgplayer-definition) { display: none !important; }

/* 隐藏直播场景不需要的播放按钮外圈/进度条 */
.stage-player-wrap :deep(.xgplayer-progress),
.stage-player-wrap :deep(.xgplayer-time) {
  display: none !important;
}

.live-danmaku-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 6;
  pointer-events: none;
}

.room-player-controls {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 48px;
  padding: 8px;
  box-sizing: border-box;
  z-index: 12;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: linear-gradient(180deg, rgba(0, 0, 0, 0), rgba(0, 0, 0, 0.42));
  opacity: 0.92;
  transition: opacity 0.24s ease;
}

.room-player-controls.is-hidden {
  opacity: 0;
  pointer-events: none;
}

.room-controls-left,
.room-controls-right {
  height: 32px;
  display: flex;
  align-items: center;
}

.room-controls-left {
  padding-left: 12px;
  gap: 8px;
}

.room-controls-right {
  padding-right: 12px;
  gap: 2px;
}

.room-ctrl-btn,
.room-ctrl-text {
  position: relative;
  height: 32px;
  padding: 0;
  border: 0;
  background: transparent;
  color: rgba(255, 255, 255, 0.94);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-family: inherit;
  flex: 0 0 auto;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.45));
  transition: color 0.16s ease, opacity 0.16s ease;
}

.room-ctrl-btn {
  width: 32px;
}

.room-ctrl-text {
  width: 46px;
  font-size: 15px;
  font-weight: 500;
  letter-spacing: 0.2px;
}

.room-ctrl-btn:hover,
.room-ctrl-text:hover {
  color: #fff;
}

.room-ctrl-danmaku.off {
  opacity: 0.5;
}

.room-ctrl-btn::after,
.room-ctrl-text::after {
  content: attr(data-tip);
  position: absolute;
  left: 50%;
  bottom: calc(100% + 8px);
  transform: translateX(-50%) translateY(4px);
  padding: 4px 8px;
  border-radius: 4px;
  background: rgba(37, 38, 50, 0.94);
  color: #fff;
  font-size: 12px;
  font-weight: 400;
  line-height: 18px;
  white-space: nowrap;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.16s ease, transform 0.16s ease;
  filter: none;
  z-index: 20;
}

.room-ctrl-btn:hover::after,
.room-ctrl-text:hover::after {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}

/* 网页全屏：隐藏右侧面板与礼物栏，视频铺满窗口 */
.live-room-page.web-fullscreen .room-side,
.live-room-page.web-fullscreen .gift-bar {
  display: none !important;
}

.live-room-page.web-fullscreen .stage-player-wrap {
  height: 100%;
}

/* 屏幕旋转由 LiveRotate 插件直接写入 video inline transform（与真实抖音一致），此处不再覆盖 */
.live-danmaku-canvas.disabled {
  opacity: 0;
}

.stage-player-wrap :deep(.room-player-controls) {
  display: none !important;
}

/* ==================== 真实抖音直播间 UI 对齐覆盖（按真实 DOM/计算样式抓取） ==================== */
/* 礼物栏：按真实抖音直播间 DOM/计算样式（外层透明，20 个礼物等分，更多 66px，右侧双按钮 92px） */
.live-room-page .gift-bar {
  height: 88px;
  padding: 0 8px;
  align-items: flex-end;
  gap: 0;
  background: transparent;
  border-top: 0;
  backdrop-filter: none;
  box-sizing: border-box;
}

.live-room-page .gift-quick-list {
  flex: 1 1 0%;
  min-width: 0;
  height: 80px;
  display: flex;
  align-items: stretch;
  gap: 0;
  overflow: hidden;
  border-radius: 0;
  scrollbar-width: none;
}

.live-room-page .gift-quick-item {
  position: relative;
  flex: 1 1 0%;
  width: auto;
  min-width: 0;
  max-width: none;
  height: 80px;
  padding: 0;
  border-radius: 0;
  background: rgba(242, 242, 244, 0.08);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  gap: 0;
  overflow: hidden;
  color: rgba(255, 255, 255, 0.75);
  font-size: 12px;
  box-sizing: border-box;
}

.live-room-page .gift-quick-item:first-child {
  border-radius: 8px 0 0 8px;
}

.live-room-page .gift-quick-item:hover {
  background: rgba(242, 242, 244, 0.16);
}

.live-room-page .gift-quick-item.selected {
  background: rgba(242, 242, 244, 0.08);
}

.live-room-page .gift-quick-item .gift-icon-wrap {
  width: 40px;
  height: 40px;
  flex: 0 0 40px;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  box-sizing: border-box;
}

.live-room-page .gift-quick-item img.gift-main-icon {
  width: 38px;
  height: 38px;
  margin-top: 4px;
  object-fit: contain;
  display: block;
}

.live-room-page .gift-quick-item img.gift-corner {
  position: absolute;
  left: 2px;
  top: 1px;
  width: auto;
  max-width: 82px;
  height: 14px;
  max-height: 14px;
  object-fit: contain;
  object-position: left top;
  pointer-events: none;
  z-index: 2;
}

.live-room-page .gift-quick-item .gift-quick-name {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 20px;
  line-height: 20px;
  margin: 0;
  padding: 0 4px;
  box-sizing: border-box;
  max-width: 100%;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.75);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.live-room-page .gift-quick-item .gift-quick-price {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 16px;
  line-height: 16px;
  margin: 0;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.5);
  white-space: nowrap;
}

.live-room-page .gift-quick-item .gift-send-mask {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 24px;
  border-radius: 0 0 4px 4px;
  background: #fe2c55;
  color: #fff;
  font-size: 12px;
  line-height: 14px;
  display: none;
  align-items: center;
  justify-content: center;
  z-index: 3;
}

.live-room-page .gift-quick-item:hover .gift-send-mask {
  display: flex;
}

.live-room-page .gift-more-tile {
  flex: 0 0 66px;
  width: 66px;
  height: 80px;
  padding: 0;
  font-family: inherit;
  border: 1px solid transparent;
  border-radius: 0 8px 8px 0;
  background: rgba(242, 242, 244, 0.08);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0;
  color: rgba(255, 255, 255, 0.75);
  cursor: pointer;
  box-sizing: border-box;
}

.live-room-page .gift-more-tile:hover {
  background: rgba(242, 242, 244, 0.16);
}

.live-room-page .gift-more-icon {
  width: 40px;
  height: 40px;
  display: block;
  background: url("https://lf-webcast-platform.bytetos.com/obj/webcast-platform-cdn/webcast/douyin_live/media/more_icon.92622b8d98a57b23.svg") center / contain no-repeat;
}

.live-room-page .gift-more-label {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 1px;
  width: 64px;
  margin-top: 2px;
  height: 20px;
  font-size: 12px;
  line-height: 14px;
  color: rgba(255, 255, 255, 0.75);
}

.live-room-page .gift-more-label svg {
  flex: 0 0 auto;
  color: rgba(255, 255, 255, 0.75);
}

.live-room-page .gift-bar-actions {
  flex: 0 0 92px;
  width: 92px;
  height: 80px;
  padding-left: 8px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  box-sizing: border-box;
  background: transparent;
}

.live-room-page .gift-action-btn {
  width: 84px;
  height: 36px;
  padding: 6px;
  border: 0;
  border-radius: 8px;
  background: rgba(242, 242, 244, 0.08);
  color: rgba(255, 255, 255, 0.75);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
  font-size: 12px;
  line-height: 16px;
  cursor: pointer;
  font-family: inherit;
  white-space: nowrap;
  box-sizing: border-box;
}

.live-room-page .gift-action-btn.task {
  background: rgba(255, 255, 255, 0.08);
  border-radius: 4px;
  justify-content: flex-start;
}

.live-room-page .gift-action-btn:hover {
  background: rgba(242, 242, 244, 0.16);
}

.live-room-page .gift-action-icon {
  display: block;
  flex: 0 0 auto;
  background-position: center;
  background-repeat: no-repeat;
  background-size: contain;
}

.live-room-page .gift-action-icon.recharge-icon {
  width: 24px;
  height: 24px;
  background-image: url("https://lf6-cdn-tos.douyinstatic.com/obj/venus/pc/icon_big.png");
}

.live-room-page .gift-action-icon.task-icon {
  width: 18px;
  height: 18px;
  margin-left: 3px;
  background-image: url("https://p3-webcast.douyinpic.com/img/webcast/pc_webcast_excitation_icon.png~tplv-obj.image");
}

.live-room-page .gift-action-text-wrap {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
  font-size: 12px;
  line-height: 16px;
  color: rgba(255, 255, 255, 0.75);
}

.live-room-page .gift-action-task-text {
  width: 36px;
  flex: 0 0 36px;
  display: block;
  text-align: center;
  font-size: 10px;
  line-height: 16px;
  color: rgba(255, 255, 255, 0.75);
}

.live-room-page .gift-action-btn .action-chevron {
  color: rgba(255, 255, 255, 0.75);
  flex: 0 0 auto;
}

/* 在线观众面板：538x236，背景 #33343F，底部圆角 16px */
.live-room-page .room-side {
  width: clamp(320px, 21.02vw, 538px);
  background: #161823;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.live-room-page .side-hero {
  position: relative;
  flex: 0 0 236px;
  height: 236px;
  background: #33343f;
  border-radius: 0 0 16px 16px;
  overflow: hidden;
  color: #fff;
}

.live-room-page .side-hero .camera-bg,
.live-room-page .side-hero-shade {
  display: none !important;
}

.live-room-page .online-topbar {
  position: relative;
  z-index: 2;
  height: 48px;
  padding: 0 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-sizing: border-box;
}

.live-room-page .online-topbar-left {
  display: flex;
  align-items: center;
  min-width: 0;
  height: 48px;
}

.live-room-page .online-list-icon {
  width: 24px;
  height: 24px;
  margin-right: 6px;
  color: rgba(255, 255, 255, 0.5);
  flex: 0 0 24px;
}

.live-room-page .online-label {
  font-size: 16px;
  font-weight: 500;
  line-height: 24px;
  color: rgba(255, 255, 255, 0.9);
  white-space: nowrap;
}

.live-room-page .online-sep {
  font-size: 14px;
  line-height: 22px;
  color: rgba(255, 255, 255, 0.3);
  margin: 0 4px;
}

.live-room-page .online-count {
  font-size: 14px;
  line-height: 22px;
  color: rgba(255, 255, 255, 0.55);
  white-space: nowrap;
}

.live-room-page .online-help {
  width: 14px;
  height: 14px;
  margin-left: 6px;
  border: 1px solid rgba(255, 255, 255, 0.42);
  border-radius: 50%;
  color: rgba(255, 255, 255, 0.5);
  font-size: 10px;
  line-height: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  flex: 0 0 14px;
}

.live-room-page .online-filter-btn {
  display: none !important;
}

.live-room-page .viewer-filters {
  height: 44px;
  padding: 4px 16px 16px;
  display: flex;
  align-items: flex-start;
  justify-content: flex-start;
  gap: 12px;
  box-sizing: border-box;
  overflow: visible;
  flex-wrap: nowrap;
}

.live-room-page .viewer-filter {
  height: 24px;
  padding: 3px 10px;
  margin: 0;
  border: 0;
  border-radius: 6px;
  background: rgba(242, 242, 244, 0.08);
  color: rgba(255, 255, 255, 0.75);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-family: inherit;
  flex: 0 0 auto;
  box-sizing: border-box;
}

.live-room-page .viewer-filter p {
  margin: 0;
  padding: 0;
  font-size: 13px;
  font-weight: 400;
  line-height: 18px;
  color: inherit;
  white-space: nowrap;
}

.live-room-page .viewer-filter.active {
  background: rgba(242, 242, 244, 0.16);
  color: #fff;
}

.live-room-page .viewer-rank-list {
  height: 144px;
  padding: 0;
  overflow: hidden;
  display: block;
}

.live-room-page .viewer-rank-row {
  height: 48px;
  padding: 0 16px;
  display: flex;
  align-items: center;
  gap: 12px;
  box-sizing: border-box;
}

.live-room-page .viewer-rank-num {
  width: 24px;
  flex: 0 0 24px;
  font-size: 16px;
  font-weight: 500;
  line-height: 22px;
  color: #ff4d5a;
  text-align: left;
}

.live-room-page .viewer-avatar-wrap {
  width: 32px;
  height: 32px;
  flex: 0 0 32px;
  border-radius: 50%;
  overflow: hidden;
  background: #4b4c58;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.live-room-page .viewer-avatar-wrap img {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  object-fit: cover;
  display: block;
}

.live-room-page .viewer-avatar-fallback {
  font-size: 14px;
  color: rgba(255, 255, 255, 0.8);
}

.live-room-page .viewer-info {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 4px;
}

.live-room-page .viewer-name {
  font-size: 14px;
  line-height: 20px;
  color: rgba(255, 255, 255, 0.9);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.live-room-page .viewer-level-badge {
  height: 14px;
  width: auto;
  flex: 0 0 auto;
  display: block;
}

.live-room-page .viewer-empty {
  height: 144px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(255, 255, 255, 0.4);
  font-size: 13px;
}

/* 聊天区：透明底 + 20px 内边距 + 14px/20px 消息行 */
.live-room-page .chat-panel {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: #161823;
  overflow: hidden;
}

.live-room-page .chat-list {
  flex: 1;
  min-height: 0;
  width: 100%;
  padding: 0 20px 8px;
  box-sizing: border-box;
  overflow-y: auto;
  overflow-x: hidden;
  scrollbar-width: none;
}

.live-room-page .chat-list::-webkit-scrollbar {
  display: none;
}

.live-room-page .chat-message {
  display: block;
  margin: 0;
  padding: 6px 0;
  font-size: 14px;
  line-height: 20px;
  color: rgba(255, 255, 255, 0.92) !important;
  background: transparent;
  border: 0;
  word-break: break-word;
}

.live-room-page .chat-system {
  color: #eba825 !important;
  font-size: 14px;
  line-height: 20px;
}

.live-room-page .chat-level-img {
  height: 18px;
  width: auto;
  display: inline-block;
  vertical-align: middle;
  margin-right: 4px;
  position: relative;
  top: -1px;
}

.live-room-page .chat-name {
  color: #7ac8ff !important;
  font-size: 14px;
  line-height: 20px;
}

.live-room-page .chat-text {
  color: rgba(255, 255, 255, 0.95) !important;
  font-size: 14px;
  line-height: 20px;
}

.live-room-page .chat-join-name {
  color: #7ac8ff !important;
  font-size: 14px;
}

.live-room-page .chat-join-text {
  color: rgba(255, 255, 255, 0.55) !important;
  font-size: 14px;
  margin-left: 4px;
}

.live-room-page .chat-gift-text {
  color: rgba(255, 255, 255, 0.9) !important;
  font-size: 14px;
  margin-left: 4px;
}

.live-room-page .chat-gift-chip {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 22px;
  padding: 0 6px;
  margin: 0 4px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.08);
  color: #ffd76a;
  font-size: 12px;
  line-height: 22px;
  vertical-align: middle;
}

.live-room-page .chat-gift-chip svg {
  width: 14px;
  height: 14px;
  flex: 0 0 14px;
}

.live-room-page .chat-gift-count {
  color: rgba(255, 255, 255, 0.9) !important;
  font-size: 12px;
}

.live-room-page .chat-input-row {
  flex: 0 0 46px;
  height: 46px;
  margin: 10px 8px 17px;
  padding: 0 5px 0 0;
  border-radius: 8px;
  background: #41424c;
  display: flex;
  align-items: center;
  box-sizing: border-box;
  width: auto;
}

.live-room-page .chat-input-row input {
  flex: 1;
  min-width: 0;
  height: 46px;
  padding: 0 0 0 12px;
  border: 0;
  outline: none;
  background: transparent;
  color: rgba(255, 255, 255, 0.92);
  font-size: 14px;
  font-family: inherit;
}

.live-room-page .chat-input-row input::placeholder {
  color: rgba(255, 255, 255, 0.45);
}

.live-room-page .chat-emoji-btn,
.live-room-page .chat-send-btn {
  width: 36px;
  height: 36px;
  flex: 0 0 36px;
  padding: 0;
  margin: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: #9a9ca6;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.live-room-page .chat-send-btn {
  color: #9a9ca6;
}

.live-room-page .chat-send-btn .send-arrow {
  stroke: #41424c;
}

.live-room-page .chat-send-btn.active {
  color: #fe2c55;
}

.live-room-page .chat-send-btn.active .send-arrow {
  stroke: #fff;
}

/* ==================== 本轮对齐：透明控制栏 / 图标字号 / 触发面板 / 关注按钮 / 观众展开 / 侧栏收起 / 礼物面板 ==================== */
/* 控制栏：真实抖音直播间为完全透明，无黑底、无渐变 */
.stage-player-wrap :deep(.xgplayer-controls) {
  background: transparent !important;
  background-color: transparent !important;
  background-image: none !important;
}

/* 左侧播放按钮真实 x20，刷新按钮紧随其后 */
.stage-player-wrap :deep(.xg-left-grid) {
  margin-left: 20px !important;
}

/* 礼物栏：按真实字号/行高收紧，避免字体与行高偏大 */
.live-room-page .gift-quick-item .gift-quick-name {
  height: 16px;
  line-height: 16px;
  margin-top: 4px;
  font-size: 12px;
  font-weight: 400;
  color: rgba(255, 255, 255, 0.75);
}

.live-room-page .gift-quick-item .gift-quick-price {
  height: 14px;
  line-height: 14px;
  margin-top: 2px;
  font-size: 12px;
  font-weight: 400;
  color: rgba(255, 255, 255, 0.4);
}

/* 关注按钮：真实 57×24，圆角 9999px，12px/20px，G 徽标 16×16 */
.live-room-page .anchor-pill {
  height: 36px;
  padding: 2px 6px 2px 2px;
  gap: 0;
  border-radius: 33px;
  background: rgba(0, 0, 0, 0.2);
  backdrop-filter: none;
}

.live-room-page .anchor-pill .anchor-avatar {
  margin-right: 8px;
}

.live-room-page .anchor-pill .anchor-meta {
  max-width: 124px;
  margin-right: 6px;
}

.live-room-page .anchor-pill .anchor-name {
  max-width: 124px;
  font-size: 14px;
  line-height: 18px;
  font-weight: 500;
}

.live-room-page .anchor-pill .anchor-room-title {
  font-size: 11px;
  line-height: 14px;
  margin-top: 0;
  color: rgba(255, 255, 255, 0.6);
}

.live-room-page .follow-btn {
  height: 24px;
  min-width: 57px;
  width: auto;
  padding: 2px 7px 2px 6px;
  margin-left: 0;
  border-radius: 9999px;
  border: 0;
  background: #fe2c55;
  color: #fff;
  font-size: 12px;
  font-weight: 500;
  line-height: 20px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
  white-space: nowrap;
  cursor: pointer;
  font-family: inherit;
  box-sizing: border-box;
}

.live-room-page .follow-btn.active {
  background: rgba(255, 255, 255, 0.18);
  color: rgba(255, 255, 255, 0.8);
  padding-right: 7px;
}

.live-room-page .follow-g-badge {
  width: 16px;
  height: 16px;
  flex: 0 0 16px;
  border-radius: 4px;
  background: #fff;
  color: #fe2c55;
  font-size: 12px;
  font-weight: 500;
  line-height: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.live-room-page .anchor-pill .more-btn {
  width: 30px;
  height: 30px;
  flex: 0 0 30px;
  margin-left: 0;
  background: rgba(0, 0, 0, 0.25);
  color: rgba(255, 255, 255, 0.85);
}

.live-room-page .anchor-pill .more-btn svg {
  width: 16px;
  height: 16px;
}

/* 右侧栏：可收起/展开，视频区域自动铺满释放的宽度 */
.live-room-page .room-main {
  position: relative;
}

.live-room-page .room-side.collapsed {
  display: none;
}

.live-room-page .side-expand-btn {
  position: absolute;
  top: 8px;
  right: 16px;
  z-index: 60;
  height: 48px;
  padding: 0 16px 0 10px;
  border: 0;
  border-radius: 24px;
  background: rgba(0, 0, 0, 0.34);
  color: rgba(255, 255, 255, 0.92);
  display: inline-flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  backdrop-filter: blur(8px);
  box-sizing: border-box;
}

.live-room-page .side-expand-btn:hover {
  background: rgba(0, 0, 0, 0.52);
}

.live-room-page .side-expand-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  flex: 0 0 26px;
}

.live-room-page .side-expand-icon svg {
  width: 24px;
  height: 24px;
  display: block;
  transform: scaleX(-1);
}

.live-room-page .side-expand-avatars {
  display: inline-flex;
  align-items: center;
}

.live-room-page .side-expand-avatars img {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  object-fit: cover;
  display: block;
  margin-left: -5px;
  background: #555;
}

.live-room-page .side-expand-avatars img:first-child {
  margin-left: 0;
}

.live-room-page .side-expand-count {
  margin-left: 2px;
  font-size: 16px;
  line-height: 22px;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.92);
  white-space: nowrap;
}

/* 在线观众：头部左侧图标真实 36×36（SVG 22）点击收起整条右侧栏 */
.live-room-page .online-topbar {
  padding: 0 16px 0 9px;
}

.live-room-page .online-topbar-left {
  cursor: pointer;
  user-select: none;
}

.live-room-page .online-collapse-btn {
  width: 36px;
  height: 36px;
  flex: 0 0 36px;
  padding: 0;
  margin-right: 1px;
  border: 0;
  background: transparent;
  color: rgba(255, 255, 255, 0.9);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.live-room-page .online-collapse-btn svg {
  width: 22px;
  height: 22px;
  display: block;
}

.live-room-page .online-collapse-btn:hover {
  opacity: 0.75;
}

/* 在线观众榜单：默认 3 行，触碰/点击展开后显示更多并可滚动浏览（底部固定高度内滚动） */
.live-room-page .side-hero {
  transition: none;
}

.live-room-page .side-hero:hover,
.live-room-page .side-hero.expanded {
  flex: 0 0 auto;
  height: auto;
}

.live-room-page .viewer-rank-list {
  height: 144px;
  max-height: 144px;
  overflow-y: hidden;
  overflow-x: hidden;
  padding: 0;
  box-sizing: border-box;
}

.live-room-page .side-hero:hover .viewer-rank-list,
.live-room-page .side-hero.expanded .viewer-rank-list {
  height: auto;
  max-height: 360px;
  overflow-y: auto;
}

.live-room-page .viewer-rank-list::-webkit-scrollbar {
  width: 4px;
}

.live-room-page .viewer-rank-list::-webkit-scrollbar-track {
  background: transparent;
}

.live-room-page .viewer-rank-list::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.18);
  border-radius: 2px;
}

.live-room-page .viewer-rank-row:hover {
  background: rgba(255, 255, 255, 0.08);
}

.live-room-page .viewer-rank-num {
  color: rgba(255, 255, 255, 0.55);
}

.live-room-page .viewer-rank-row.rank-1 .viewer-rank-num {
  color: #ff4d5a;
}

.live-room-page .viewer-rank-row.rank-2 .viewer-rank-num {
  color: #ff9f43;
}

.live-room-page .viewer-rank-row.rank-3 .viewer-rank-num {
  color: #ffd15c;
}

.live-room-page .viewer-rank-row.rank-4 .viewer-rank-num {
  color: rgba(255, 255, 255, 0.55);
}

/* 礼物“更多”面板：位于视频区右侧、紧邻评论区，铺满高度（对齐真实弹层） */
.live-room-page .gift-panel-wrap {
  z-index: 60;
  padding: 0 0 88px 0;
  align-items: flex-end;
  justify-content: flex-end;
  box-sizing: border-box;
}

.live-room-page .gift-panel {
  position: relative;
  width: 480px;
  max-width: calc(100% - 40px);
  height: calc(100% - 128px);
  max-height: none;
  margin-bottom: 0;
  padding: 0;
  background: #1e202c;
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 16px;
  box-shadow: 0 12px 44px rgba(0, 0, 0, 0.5);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-sizing: border-box;
}

.live-room-page .gift-panel .gift-panel-close {
  position: absolute;
  right: 14px;
  top: 18px;
  z-index: 3;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: #fff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  box-sizing: border-box;
}

.live-room-page .gift-panel .gift-panel-close svg {
  width: 16px;
  height: 16px;
}

.live-room-page .gift-panel .gift-panel-top {
  flex: 0 0 auto;
  padding: 18px 48px 10px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.live-room-page .gift-panel .gift-panel-slogan {
  color: #f6c84c;
  font-size: 13px;
  font-weight: 600;
  line-height: 20px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.live-room-page .gift-panel .gift-personal-btn {
  flex: 0 0 auto;
  height: 32px;
  padding: 0 14px;
  border: 0;
  border-radius: 8px;
  background: #353746;
  color: #fff;
  font-size: 12px;
  font-family: inherit;
  cursor: pointer;
}

.live-room-page .gift-panel .gift-personal-btn:hover {
  background: #434556;
}

.live-room-page .gift-panel .gift-panel-tabs-row {
  flex: 0 0 44px;
  height: 44px;
  padding: 0 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  box-sizing: border-box;
}

.live-room-page .gift-panel .gift-panel-tabs {
  display: flex;
  align-items: center;
  gap: 17px;
  height: 44px;
  font-size: 14px;
  color: rgba(255, 255, 255, 0.55);
}

.live-room-page .gift-panel .gift-panel-tabs button {
  position: relative;
  height: 44px;
  padding: 0;
  border: 0;
  outline: none;
  background: transparent;
  color: inherit;
  font-family: inherit;
  font-size: 14px;
  font-weight: 400;
  line-height: 44px;
  cursor: pointer;
  white-space: nowrap;
  -webkit-tap-highlight-color: transparent;
}

.live-room-page .gift-panel .gift-panel-tabs button.active {
  color: #fff;
  font-weight: 600;
}

.live-room-page .gift-panel .gift-panel-tabs button.active::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 3px;
  border-radius: 2px;
  background: #fe2c55;
}

.live-room-page .gift-panel .gift-panel-search {
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  background: transparent;
  color: rgba(255, 255, 255, 0.5);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.live-room-page .gift-panel .gift-panel-grid {
  flex: 1;
  min-height: 0;
  padding: 8px 16px 14px;
  overflow-y: auto;
  overflow-x: hidden;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 2px 4px;
  align-content: start;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.18) transparent;
}

.live-room-page .gift-panel .gift-panel-grid::-webkit-scrollbar {
  width: 4px;
}

.live-room-page .gift-panel .gift-panel-grid::-webkit-scrollbar-track {
  background: transparent;
}

.live-room-page .gift-panel .gift-panel-grid::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.18);
  border-radius: 2px;
}

.live-room-page .gift-panel .gift-panel-item {
  position: relative;
  height: 104px;
  min-height: 104px;
  padding: 4px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0;
  cursor: pointer;
  font-family: inherit;
  line-height: normal;
  color: rgba(255, 255, 255, 0.9);
  box-sizing: border-box;
  overflow: visible;
  z-index: 1;
}

.live-room-page .gift-panel .gift-panel-item:hover,
.live-room-page .gift-panel .gift-panel-item.selected {
  background: transparent;
  border-color: transparent;
  z-index: 5;
}

.live-room-page .gift-panel .gift-panel-item:hover::before,
.live-room-page .gift-panel .gift-panel-item.selected::before {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  bottom: -24px;
  border-radius: 8px;
  background: #2d2f3d;
  z-index: -1;
}

.live-room-page .gift-panel .gift-panel-item:hover .gift-name,
.live-room-page .gift-panel .gift-panel-item.selected .gift-name {
  display: none;
}

.live-room-page .gift-panel .gift-panel-item:hover .gift-diamond,
.live-room-page .gift-panel .gift-panel-item.selected .gift-diamond {
  margin-top: 2px;
}

.live-room-page .gift-panel .gift-panel-send {
  display: none;
  position: absolute;
  left: 4px;
  right: 4px;
  bottom: -20px;
  width: auto;
  height: 28px;
  margin-top: 0;
  border-radius: 4px;
  background: #fe2c55;
  color: #fff;
  font-size: 12px;
  font-weight: 500;
  line-height: 28px;
  text-align: center;
  pointer-events: none;
  z-index: 2;
}

.live-room-page .gift-panel .gift-panel-item:hover .gift-panel-send,
.live-room-page .gift-panel .gift-panel-item.selected .gift-panel-send {
  display: block;
}

.live-room-page .gift-panel .gift-panel-corner {
  position: absolute;
  left: 4px;
  top: 4px;
  z-index: 2;
  height: 14px;
  pointer-events: none;
}

.live-room-page .gift-panel .gift-panel-corner img {
  display: block;
  height: 14px;
  width: auto;
  max-width: 76px;
  object-fit: contain;
}

.live-room-page .gift-panel .gift-icon-box {
  width: 64px;
  height: 64px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.live-room-page .gift-panel .gift-icon-box img {
  width: 64px;
  height: 64px;
  object-fit: contain;
  display: block;
}

.live-room-page .gift-panel .gift-name {
  margin-top: 1px;
  max-width: 100%;
  font-size: 12px;
  line-height: 16px;
  height: 16px;
  color: rgba(255, 255, 255, 0.9);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.live-room-page .gift-panel .gift-diamond {
  margin-top: 0;
  font-size: 12px;
  line-height: 16px;
  height: 16px;
  color: rgba(255, 255, 255, 0.5);
}

/* ==================== 直播间分享面板（更多按钮弹出的 SharePanel） ==================== */
.live-room-page .anchor-pill {
  position: relative;
  overflow: visible;
}

.live-room-page .more-share-wrap {
  display: flex;
  align-items: center;
  flex: 0 0 auto;
}

.live-room-page .anchor-pill .more-btn.active,
.live-room-page .anchor-pill .more-btn:hover {
  background: rgba(255, 255, 255, 0.22);
}

.live-share-popover {
  position: absolute;
  top: calc(100% + 12px);
  left: 44px;
  z-index: 200;
  width: 300px;
  --color-bg-b1-white: #252632;
  --color-bg-b1: #1f2029;
  --color-bg-b2: rgba(255, 255, 255, 0.08);
  --color-secondary-default: #33343f;
  --color-text-t1: #ffffff;
  --color-text-t4: rgba(255, 255, 255, 0.5);
  --color-line-l3: rgba(255, 255, 255, 0.12);
  --shadow-2: 0 8px 30px rgba(0, 0, 0, 0.5);
  --share-btn-bg-color: #33343f;
  --share-btn-bg-color-hover: #404252;
  --share-btn-text-color: #ffffff;
  --share-qrcode-text-color: #ffffff;
  --qr-bg: #ffffff;
}

.live-share-popover :deep(.share-panel) {
  width: 300px;
  min-width: 300px;
  height: 516px;
  max-height: calc(100vh - 96px);
  background: #252632;
  border-radius: 16px;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.5);
  color: #fff;
}

.live-share-popover :deep(.share-panel .search-wrapper .search-input-box) {
  background-color: #33343f;
  border-radius: 8px;
}

.live-share-popover :deep(.share-panel .search-wrapper .search-input) {
  color: #fff;
  font-size: 14px;
}

.live-share-popover :deep(.share-panel .search-wrapper .search-input::placeholder) {
  color: rgba(255, 255, 255, 0.4);
}

.live-share-popover :deep(.share-panel .friend-list-wrapper .section-title) {
  color: rgba(255, 255, 255, 0.5);
  font-size: 13px;
  padding: 10px 0 8px;
}

.live-share-popover :deep(.share-panel .friend-list-wrapper .friend-item) {
  height: 60px;
  border-radius: 8px;
}

.live-share-popover :deep(.share-panel .friend-list-wrapper .friend-item:hover) {
  background-color: rgba(255, 255, 255, 0.06);
}

.live-share-popover :deep(.share-panel .friend-list-wrapper .friend-avatar) {
  width: 40px;
  height: 40px;
  border-color: rgba(255, 255, 255, 0.1);
}

.live-share-popover :deep(.share-panel .friend-list-wrapper .friend-name) {
  color: #fff;
  font-size: 15px;
}

.live-share-popover :deep(.share-panel .friend-list-wrapper .share-btn) {
  width: 68px;
  height: 32px;
  border-radius: 8px;
  background: #fe2c55;
  color: #fff;
  font-size: 14px;
  line-height: 32px;
}

.live-share-popover :deep(.share-panel .friend-list-wrapper .share-btn:hover) {
  background: #e92149;
}

.live-share-popover :deep(.share-panel .friend-list-wrapper .empty-state),
.live-share-popover :deep(.share-panel .friend-list-wrapper .empty-search),
.live-share-popover :deep(.share-panel .friend-list-wrapper .no-more) {
  color: rgba(255, 255, 255, 0.5);
}

.live-share-popover :deep(.share-panel .bottom-actions) {
  padding: 16px 16px !important;
  background-color: #1f2029;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}

.live-share-popover :deep(.share-panel .bottom-actions .action-btn) {
  background-color: #33343f;
  color: #fff;
}

.live-share-popover :deep(.share-panel .bottom-actions .action-btn:hover) {
  background-color: #404252;
}

.live-share-popover :deep(.share-panel .bottom-actions .action-btn.copy-link-btn) {
  height: 36px;
  border-radius: 8px;
  font-size: 14px;
}

.live-share-popover :deep(.share-panel .bottom-actions .action-btn.copy-link-btn span) {
  color: #fff;
}

.live-share-popover :deep(.share-panel .bottom-actions .action-btn.copy-link-btn path),
.live-share-popover :deep(.share-panel .bottom-actions .action-btn.icon-only path) {
  fill: #fff;
}

.live-share-popover :deep(.share-panel .bottom-actions .action-btn.icon-only) {
  width: 36px;
  height: 36px;
  border-radius: 8px;
}

.live-share-popover :deep(.share-panel .bottom-actions .report-btn svg) {
  width: 16px;
  height: 16px;
  color: #fff;
}

.live-share-popover :deep(.share-panel .bottom-actions .action-tooltip) {
  background: #33343f;
  color: #fff;
}

.live-share-popover :deep(.share-panel .bottom-actions .action-tooltip::after) {
  border-top-color: #33343f;
}

.share-pop-enter-active,
.share-pop-leave-active {
  transition: opacity 0.15s ease, transform 0.15s ease;
  transform-origin: top left;
}

.share-pop-enter-from,
.share-pop-leave-to {
  opacity: 0;
  transform: translateY(-4px) scale(0.98);
}
</style>
