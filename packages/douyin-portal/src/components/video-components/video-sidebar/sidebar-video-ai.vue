<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { IAwemeInfo } from '@/api/tyeps/common/aweme'
import { decryptSecret } from '@/utils/ai-secure-store'
import { formatCount } from '@/utils/channel-format'

interface VideoAiSummary {
  oneLine: string
  points: string[]
  tags: string[]
  by: 'ai' | 'local'
}

const props = defineProps<{
  aweme: IAwemeInfo
}>()

const summaryCache = new Map<string, VideoAiSummary>()
const loading = ref(false)
const summary = ref<VideoAiSummary | null>(null)
let requestSeq = 0
let activeController: AbortController | null = null

const awemeAny = computed(() => props.aweme as any)
const nickname = computed(() => String(awemeAny.value?.author?.nickname || '抖音作者'))
const description = computed(() => String(awemeAny.value?.desc || '').trim())

const tags = computed<string[]>(() => {
  const info = awemeAny.value || {}
  const list: string[] = []
  const push = (value: unknown) => {
    const text = String(value || '').trim().replace(/^#/, '')
    if (text && !list.includes(text)) list.push(text)
  }
  if (Array.isArray(info.text_extra)) {
    info.text_extra.forEach((item: any) => {
      push(item?.hashtag_name || item?.hashtag || '')
    })
  }
  const matches = description.value.match(/#([^\s#]+)/g) || []
  matches.forEach((item) => push(item))
  return list.slice(0, 8)
})

const durationText = computed(() => {
  const seconds = Math.round(Number(awemeAny.value?.video?.duration || awemeAny.value?.duration || 0) / 1000)
  if (!seconds || seconds < 0) return ''
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
})

const dateText = computed(() => {
  const ts = Number(awemeAny.value?.create_time || 0)
  if (!ts) return ''
  const date = new Date(ts * 1000)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`
})

const cacheKey = computed(
  () => `${awemeAny.value?.aweme_id || ''}:${description.value}:${props.aweme?.statistics?.digg_count || 0}`
)

const buildLocalSummary = (): VideoAiSummary => {
  const desc = description.value
  const plainDesc = desc.replace(/#[^\s#]+/g, ' ').replace(/\s+/g, ' ').trim()
  const sentences = plainDesc
    .split(/[。！？!?；;\n]+/)
    .map((item) => item.trim())
    .filter((item) => item.length >= 4)

  const points: string[] = []
  sentences.slice(0, 3).forEach((sentence) => {
    const clipped = sentence.length > 46 ? `${sentence.slice(0, 46)}…` : sentence
    if (clipped && !points.includes(clipped)) points.push(clipped)
  })

  const st = awemeAny.value?.statistics || {}
  const metaParts: string[] = []
  if (durationText.value) metaParts.push(`时长 ${durationText.value}`)
  if (dateText.value) metaParts.push(`发布于 ${dateText.value}`)
  if (metaParts.length) {
    points.push(`作者 @${nickname.value}，${metaParts.join('，')}。`)
  }
  if (st.digg_count || st.comment_count || st.collect_count) {
    points.push(
      `互动数据：点赞 ${formatCount(Number(st.digg_count || 0))} · 评论 ${formatCount(Number(st.comment_count || 0))} · 收藏 ${formatCount(Number(st.collect_count || 0))}`
    )
  }
  if (tags.value.length) {
    points.push(`主要内容围绕 ${tags.value.slice(0, 4).map((tag) => `#${tag}`).join(' ')} 展开。`)
  }
  if (!points.length) {
    points.push(`这是 @${nickname.value} 发布的一条抖音视频，可结合视频画面进一步了解内容。`)
  }

  let oneLine = sentences[0] || ''
  if (!oneLine) {
    oneLine = tags.value.length
      ? `@${nickname.value} 分享的 ${tags.value[0]} 相关视频`
      : `@${nickname.value} 发布的抖音视频`
  }
  if (oneLine.length > 64) oneLine = `${oneLine.slice(0, 64)}…`

  return {
    oneLine,
    points: points.slice(0, 5),
    tags: tags.value,
    by: 'local'
  }
}

const AI_PRESETS: Record<string, { baseUrl: string; model: string }> = {
  doubao: {
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    model: 'doubao-seed-2-1-pro-260628'
  },
  zhipu: { baseUrl: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4.7-flash' },
  siliconflow: { baseUrl: 'https://api.siliconflow.cn/v1', model: 'Qwen/Qwen2.5-7B-Instruct' },
  qwen: {
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen-plus'
  },
  deepseek: { baseUrl: 'https://api.deepseek.com', model: 'deepseek-chat' },
  openrouter: { baseUrl: 'https://openrouter.ai/api/v1', model: 'openrouter/free' },
  ollama: { baseUrl: 'http://localhost:11434/v1', model: 'qwen2.5:7b' },
  custom: { baseUrl: '', model: '' }
}

const resolveAiConfig = async () => {
  try {
    const raw = localStorage.getItem('ai-douyin-settings-v1')
    if (!raw) return null
    const stored = JSON.parse(raw)
    const providerId = String(stored?.provider || 'doubao')
    const preset = AI_PRESETS[providerId] || AI_PRESETS.custom
    const profile = stored?.profiles?.[providerId] || {}
    const baseUrl = String(
      profile.baseUrl || stored.baseUrl || preset.baseUrl || ''
    )
      .trim()
      .replace(/\/+$/, '')
    const model = String(profile.model || stored.model || preset.model || '').trim()
    if (!baseUrl || !model) return null

    let apiKey = ''
    const rawProfileKey = profile.apiKey
    if (typeof rawProfileKey === 'string' && rawProfileKey.startsWith('enc:v1:')) {
      apiKey = (await decryptSecret(rawProfileKey)) || ''
    } else if (typeof rawProfileKey === 'string') {
      apiKey = rawProfileKey.trim()
    }
    if (!apiKey && typeof profile.apiKeyEncrypted === 'string' && profile.apiKeyEncrypted) {
      apiKey = (await decryptSecret(profile.apiKeyEncrypted)) || ''
    }
    if (!apiKey && typeof stored?.apiKey === 'string') {
      apiKey = stored.apiKey.startsWith('enc:v1:')
        ? (await decryptSecret(stored.apiKey)) || ''
        : stored.apiKey.trim()
    }
    if (providerId !== 'ollama' && !apiKey) return null
    return { baseUrl, model, apiKey }
  } catch {
    return null
  }
}

const requestRemoteSummary = async (
  signal: AbortSignal
): Promise<VideoAiSummary | null> => {
  const config = await resolveAiConfig()
  if (!config) return null

  const info = awemeAny.value || {}
  const st = info.statistics || {}
  const lines = [
    `作者：@${nickname.value}`,
    `文案：${description.value || '（无文案）'}`,
    durationText.value ? `时长：${durationText.value}` : '',
    dateText.value ? `发布日期：${dateText.value}` : '',
    tags.value.length ? `话题标签：${tags.value.map((t) => `#${t}`).join(' ')}` : '',
    `互动数据：点赞 ${Number(st.digg_count || 0)}，评论 ${Number(st.comment_count || 0)}，收藏 ${Number(st.collect_count || 0)}`
  ].filter(Boolean)

  const localController = new AbortController()
  const abortHandler = () => localController.abort()
  signal.addEventListener('abort', abortHandler)
  const timer = setTimeout(() => localController.abort(), 18000)

  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`
    const response = await fetch(`${config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      signal: localController.signal,
      body: JSON.stringify({
        model: config.model,
        stream: false,
        max_tokens: 600,
        messages: [
          {
            role: 'system',
            content:
              '你是 AI 抖音的视频内容助手。请只根据用户提供的视频公开信息识别主题并总结，禁止编造未提供的画面细节。'
          },
          {
            role: 'user',
            content: `请总结下面这条抖音视频。\n${lines.join('\n')}\n\n输出格式：\n第一行：一句话概括（不超过40字，不要加任何前缀）\n之后每行一个核心要点，以“- ”开头，输出3到5条。`
          }
        ]
      })
    })
    if (!response.ok) return null
    const data = await response.json()
    const content = String(data?.choices?.[0]?.message?.content || '').trim()
    if (!content) return null

    const rawLines = content
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean)
    if (!rawLines.length) return null

    const oneLine = rawLines[0]
      .replace(/^(一句话(概括|总结)|总结|概括)[:：]\s*/, '')
      .replace(/^[-*•]\s*/, '')
      .slice(0, 80)
    const remotePoints = rawLines
      .slice(1)
      .map((line) => line.replace(/^[-*•]\s*/, '').replace(/^\d+[.、)]\s*/, '').trim())
      .filter((line) => line.length >= 2)
      .slice(0, 5)

    const local = buildLocalSummary()
    return {
      oneLine: oneLine || local.oneLine,
      points: remotePoints.length >= 2 ? remotePoints : local.points,
      tags: local.tags,
      by: 'ai'
    }
  } catch {
    return null
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', abortHandler)
  }
}

const generate = async (force = false) => {
  if (!props.aweme) return
  const key = cacheKey.value
  if (!force && summaryCache.has(key)) {
    summary.value = summaryCache.get(key) || null
    loading.value = false
    return
  }

  if (activeController) activeController.abort()
  const controller = new AbortController()
  activeController = controller
  const seq = ++requestSeq
  loading.value = true
  summary.value = null

  try {
    // 先短暂展示识别状态，再优先调用已配置的 AI 模型；未配置或失败时使用本地视频信息总结
    await new Promise((resolve) => setTimeout(resolve, 260))
    if (seq !== requestSeq || controller.signal.aborted) return
    const remote = await requestRemoteSummary(controller.signal)
    if (seq !== requestSeq || controller.signal.aborted) return
    const result = remote || buildLocalSummary()
    summaryCache.set(key, result)
    summary.value = result
  } finally {
    if (seq === requestSeq) {
      loading.value = false
    }
  }
}

const handleRefresh = () => {
  summaryCache.delete(cacheKey.value)
  generate(true)
}

onMounted(() => generate())

watch(
  () => props.aweme?.aweme_id,
  () => generate()
)

onBeforeUnmount(() => {
  requestSeq += 1
  if (activeController) {
    activeController.abort()
    activeController = null
  }
})
</script>

<template>
  <div class="sidebar-video-ai">
    <div class="svai-header">
      <div class="svai-brand">
        <span class="svai-brand-icon">
          <svg width="18" height="18" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path
              d="M5.352 3.497A2.66 2.66 0 0 1 8.12 1.003l.073.004a2.65 2.65 0 0 1 1.838.938c.399.474.629 1.086.605 1.744l-.003.064a2.506 2.506 0 0 1-.076.485l-.068.262 1.15-.295.066-.016c1.393-.322 2.825.479 3.2 1.836l.03.108a2.557 2.557 0 0 1-.314 1.911l-.035.057c-.336.52-.857.925-1.5 1.107l-.063.017a2.617 2.617 0 0 1-.493.079l-.274.017.642.988.037.056c.728 1.185.42 2.739-.73 3.524l-.057.038a2.668 2.668 0 0 1-2.043.357l-.066-.015a2.63 2.63 0 0 1-1.533-1.063l-.035-.053-.034-.053a2.635 2.635 0 0 1-.194-.384l-.101-.25-.755.904c-.913 1.094-2.545 1.306-3.677.458l-.054-.041a2.582 2.582 0 0 1-.976-1.801l-.006-.066a2.566 2.566 0 0 1 .947-2.16l.21-.173-1.108-.427C1.363 8.636.653 7.135 1.168 5.8A2.62 2.62 0 0 1 2.67 4.302a2.68 2.68 0 0 1 2.382.218l.23.143.07-1.168zm2.726-1.313a1.437 1.437 0 0 0-1.52 1.281v.005l-.275 4.462a.027.027 0 0 1-.031.024l-.007-.002-.098-.037-1.259-.486c.1-.167.168-.359.186-.578l.003-.054a1.43 1.43 0 0 0-.739-1.321l-.049-.025-.062-.03a1.453 1.453 0 0 0-.883-.09l-.06.014a1.43 1.43 0 0 0-.986.856 1.414 1.414 0 0 0 .767 1.82l.005.002 4.227 1.637c.018.007.022.029.012.04l-.066.08-.86 1.03a1.366 1.366 0 0 0-.462-.336l-.04-.017-.05-.02a1.477 1.477 0 0 0-1.503.284l-.04.037a1.409 1.409 0 0 0 .11 2.098 1.458 1.458 0 0 0 1.993-.156l.002-.002.001-.001 2.889-3.45a.03.03 0 0 1 .023-.01c.008 0 .014.002.018.006l.004.006.055.086.728 1.121c-.167.072-.326.18-.465.329l-.03.031a1.419 1.419 0 0 0-.2 1.587 1.456 1.456 0 0 0 2.058.546 1.409 1.409 0 0 0 .465-1.916v-.003l-.002-.002-2.442-3.77-.003-.006a.025.025 0 0 1 .02-.032l.1-.026 1.31-.337c.02.193.08.387.195.576.305.493.887.772 1.469.678l.067-.013c.333-.069.611-.246.81-.483l.174-.262c.149-.286.2-.622.122-.959l-.01-.043a1.441 1.441 0 0 0-1.706-1.027h-.006L7.64 6.447h-.001c-.008.003-.017 0-.024-.005a.027.027 0 0 1-.01-.022l.008-.12.08-1.31A1.444 1.444 0 0 0 9.42 3.819a1.387 1.387 0 0 0-.178-.924l-.033-.053a1.44 1.44 0 0 0-1.086-.654l-.045-.004z"
              fill="currentColor"
            ></path>
          </svg>
        </span>
        <span class="svai-brand-name">AI抖音</span>
      </div>
      <button
        type="button"
        class="svai-refresh"
        :disabled="loading"
        @click="handleRefresh"
      >
        重新识别
      </button>
    </div>

    <div v-if="loading" class="svai-loading">
      <span class="svai-loading-dot"></span>
      <span class="svai-loading-dot"></span>
      <span class="svai-loading-dot"></span>
      <span class="svai-loading-text">正在识别视频画面与内容...</span>
    </div>

    <template v-else-if="summary">
      <section class="svai-card svai-summary-card">
        <div class="svai-card-title">
          <span>视频总结</span>
          <span class="svai-badge">{{ summary.by === 'ai' ? 'AI 生成' : 'AI 识别' }}</span>
        </div>
        <p class="svai-oneline">{{ summary.oneLine }}</p>
      </section>

      <section v-if="summary.points.length" class="svai-card">
        <div class="svai-card-title">
          <span>核心要点</span>
        </div>
        <ul class="svai-points">
          <li v-for="(point, index) in summary.points" :key="index">
            <span class="svai-point-index">{{ index + 1 }}</span>
            <span class="svai-point-text">{{ point }}</span>
          </li>
        </ul>
      </section>

      <section v-if="summary.tags.length" class="svai-card">
        <div class="svai-card-title">
          <span>话题标签</span>
        </div>
        <div class="svai-tags">
          <span v-for="tag in summary.tags" :key="tag" class="svai-tag">#{{ tag }}</span>
        </div>
      </section>

      <section class="svai-card svai-meta-card">
        <div class="svai-meta-row">
          <span class="svai-meta-label">作者</span>
          <span class="svai-meta-value">@{{ nickname }}</span>
        </div>
        <div v-if="durationText || dateText" class="svai-meta-row">
          <span class="svai-meta-label">视频信息</span>
          <span class="svai-meta-value">
            {{ [durationText, dateText].filter(Boolean).join(' · ') }}
          </span>
        </div>
      </section>

      <div class="svai-disclaimer">
        内容由 AI 基于视频公开信息自动识别生成，仅供观看参考
      </div>
    </template>
  </div>
</template>

<style scoped>
.sidebar-video-ai {
  height: 100%;
  overflow-y: auto;
  padding: 14px 16px 20px;
  box-sizing: border-box;
  scrollbar-width: none;
}

.sidebar-video-ai::-webkit-scrollbar {
  display: none;
}

.svai-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.svai-brand {
  display: flex;
  align-items: center;
  gap: 6px;
  color: rgba(255, 255, 255, 0.96);
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
}

.svai-brand-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #fff;
}

.svai-refresh {
  border: 0;
  outline: none;
  background: transparent;
  color: rgba(255, 255, 255, 0.55);
  font-size: 12px;
  line-height: 18px;
  padding: 4px 0;
  cursor: pointer;
  transition: color 0.15s ease;
}

.svai-refresh:hover:not(:disabled) {
  color: rgba(255, 255, 255, 0.9);
}

.svai-refresh:disabled {
  cursor: default;
  opacity: 0.5;
}

.svai-loading {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  padding: 16px 14px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.06);
  color: rgba(255, 255, 255, 0.65);
  font-size: 13px;
  line-height: 20px;
}

.svai-loading-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #fe2c55;
  animation: svai-bounce 1s infinite ease-in-out;
}

.svai-loading-dot:nth-child(2) {
  animation-delay: 0.15s;
}

.svai-loading-dot:nth-child(3) {
  animation-delay: 0.3s;
}

.svai-loading-text {
  margin-left: 4px;
}

@keyframes svai-bounce {
  0%,
  80%,
  100% {
    opacity: 0.25;
    transform: translateY(0);
  }
  40% {
    opacity: 1;
    transform: translateY(-3px);
  }
}

.svai-card {
  padding: 12px 14px;
  margin-bottom: 10px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.06);
  box-sizing: border-box;
}

.svai-card-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  color: rgba(255, 255, 255, 0.94);
  font-size: 13px;
  font-weight: 600;
  line-height: 20px;
}

.svai-badge {
  padding: 1px 6px;
  border-radius: 4px;
  background: rgba(254, 44, 85, 0.16);
  color: #fe5574;
  font-size: 11px;
  font-weight: 400;
  line-height: 16px;
}

.svai-oneline {
  margin: 8px 0 0;
  color: rgba(255, 255, 255, 0.86);
  font-size: 13px;
  line-height: 21px;
  word-break: break-word;
}

.svai-points {
  list-style: none;
  padding: 0;
  margin: 8px 0 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.svai-points li {
  display: flex;
  align-items: flex-start;
  gap: 7px;
}

.svai-point-index {
  flex-shrink: 0;
  width: 16px;
  height: 16px;
  margin-top: 2px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.14);
  color: rgba(255, 255, 255, 0.86);
  font-size: 10px;
  line-height: 16px;
  text-align: center;
}

.svai-point-text {
  color: rgba(255, 255, 255, 0.76);
  font-size: 13px;
  line-height: 20px;
  word-break: break-word;
}

.svai-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 9px;
}

.svai-tag {
  padding: 3px 7px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.08);
  color: rgba(255, 255, 255, 0.68);
  font-size: 12px;
  line-height: 17px;
}

.svai-meta-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.svai-meta-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  font-size: 12px;
  line-height: 18px;
}

.svai-meta-label {
  flex-shrink: 0;
  color: rgba(255, 255, 255, 0.42);
}

.svai-meta-value {
  color: rgba(255, 255, 255, 0.72);
  word-break: break-word;
}

.svai-disclaimer {
  margin-top: 4px;
  color: rgba(255, 255, 255, 0.34);
  font-size: 11px;
  line-height: 16px;
  text-align: center;
}

@media screen and (min-width: 2560px) {
  .sidebar-video-ai {
    padding: 20px;
  }

  .svai-brand {
    font-size: 20px;
  }

  .svai-oneline,
  .svai-point-text {
    font-size: 18px;
    line-height: 28px;
  }

  .svai-card-title {
    font-size: 18px;
  }

  .svai-tag {
    font-size: 15px;
  }

  .svai-meta-row,
  .svai-refresh,
  .svai-disclaimer {
    font-size: 14px;
  }
}
</style>
