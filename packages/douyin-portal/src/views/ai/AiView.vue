<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  watch
} from 'vue'
import { useRouter } from 'vue-router'
import Modal from '@/components/base/Modal.vue'
import AiBrandMark from '@/views/ai/components/AiBrandMark.vue'
import { renderAiMarkdown } from '@/utils/aiMarkdown'
import {
  decryptSecret,
  encryptSecret,
  isEncryptedSecret,
  isSecureStorageAvailable
} from '@/utils/aiSecureStore'
import useTheme from '@/composables/useTheme'

type AiRole = 'user' | 'assistant'
type AiSourceKind = 'video' | 'note' | 'article'
type SummaryDepth = 'brief' | 'detailed'
type ProcessStepStatus = 'pending' | 'active' | 'done' | 'error'

interface AiProcessStep {
  id: string
  label: string
  detail?: string
  status: ProcessStepStatus
}

interface AiUsage {
  promptTokens: number
  completionTokens: number
  totalTokens: number
  estimated: boolean
}

interface AiVideoChapter {
  time: string
  title: string
}

interface AiVideoSummary {
  url: string
  videoId?: string
  title: string
  author: string
  duration: string
  coverGradient: string
  coverEmoji: string
  keyPoints: string[]
  chapters: AiVideoChapter[]
  conclusion: string
  demo: boolean
}

interface AiAttachment {
  id: string
  name: string
  type: string
  size: number
  preview?: string
}

interface AiSource {
  id: number
  title: string
  site: string
  kind: AiSourceKind
  duration?: string
  excerpt?: string
  query?: string
  gradient: string
  emoji: string
}

interface AiMessage {
  id: string
  role: AiRole
  content: string
  reasoning?: string
  reasoningOpen?: boolean
  thinkingSeconds?: number
  deepThink?: boolean
  smartSearch?: boolean
  searching?: boolean
  sources?: AiSource[]
  sourcesOpen?: boolean
  attachments?: AiAttachment[]
  pending?: boolean
  error?: string
  demo?: boolean
  model?: string
  steps?: AiProcessStep[]
  processOpen?: boolean
  usage?: AiUsage
  createdAt: number
  videoSummary?: AiVideoSummary
  videoUrl?: string
  videoDepth?: SummaryDepth
}

interface AiConversation {
  id: string
  title: string
  messages: AiMessage[]
  createdAt: number
  updatedAt: number
}

interface AiProviderProfile {
  apiKey: string
  apiKeyEncrypted?: string
  baseUrl: string
  model: string
}

interface AiSettings {
  provider: string
  apiKey: string
  baseUrl: string
  model: string
  profiles: Record<string, AiProviderProfile>
  deepThink: boolean
  smartSearch: boolean
}

interface AiProviderPreset {
  id: string
  name: string
  shortName: string
  subtitle: string
  badge: string
  badgeTone: 'brand' | 'free' | 'local' | 'neutral'
  baseUrl: string
  model: string
  keyPlaceholder: string
  requiresKey: boolean
  keyUrl?: string
  freeNote: string
}

interface SummaryDepthRequest {
  url: string
  depth: SummaryDepth
}

interface SuggestionItem {
  label: string
  icon: string
  title: string
  prompt: string
  action?: 'video-summary'
}

type SettingsTab = 'general' | 'data'

const STORAGE_KEYS = {
  conversations: 'ai-douyin-conversations-v1',
  settings: 'ai-douyin-settings-v1',
  activeId: 'ai-douyin-active-id-v1',
  sidebarCollapsed: 'ai-douyin-sidebar-collapsed-v1',
  showFullUi: 'ai-douyin-show-full-ui-v1'
}

const DEFAULT_PROVIDER_ID = 'doubao'

const AI_PROVIDERS: AiProviderPreset[] = [
  {
    id: 'doubao',
    name: '豆包 · 火山方舟',
    shortName: '豆包',
    subtitle: '抖音同系 · 字节跳动大模型',
    badge: '抖音同系',
    badgeTone: 'brand',
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    model: 'doubao-seed-2-1-pro-260628',
    keyPlaceholder: '火山方舟 API Key（ARK_API_KEY）',
    requiresKey: true,
    keyUrl: 'https://console.volcengine.com/ark/region:ark+cn-beijing/apikey',
    freeNote: '火山方舟新用户每个模型有 50 万 tokens 免费推理额度，可在「开通管理」开启「安心体验模式」避免超额扣费；模型名也可填写控制台创建的接入点 ID（ep-...）。'
  },
  {
    id: 'zhipu',
    name: '智谱 GLM',
    shortName: '智谱 GLM',
    subtitle: 'GLM Flash 系列免费',
    badge: '免费',
    badgeTone: 'free',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    model: 'glm-4.7-flash',
    keyPlaceholder: '智谱开放平台 API Key',
    requiresKey: true,
    keyUrl: 'https://open.bigmodel.cn/usercenter/apikeys',
    freeNote: 'glm-4.7-flash、glm-4-flash 等 4.x Flash 文本模型目前 0 元，通常有并发与速率限制，适合日常轻量问答。'
  },
  {
    id: 'siliconflow',
    name: '硅基流动',
    shortName: '硅基流动',
    subtitle: '多款开源模型限免',
    badge: '免费',
    badgeTone: 'free',
    baseUrl: 'https://api.siliconflow.cn/v1',
    model: 'Qwen/Qwen2.5-7B-Instruct',
    keyPlaceholder: '硅基流动 API Key',
    requiresKey: true,
    keyUrl: 'https://cloud.siliconflow.cn/me/account/ak',
    freeNote: '控制台标「免费」的模型不收费（如 Qwen2.5-7B-Instruct、GLM-Z1-9B 等），需实名认证并受速率限制，免费清单会调整。'
  },
  {
    id: 'qwen',
    name: '通义千问 · 阿里云百炼',
    shortName: '通义千问',
    subtitle: '新用户每模型 100 万 tokens',
    badge: '免费额度',
    badgeTone: 'free',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen-plus',
    keyPlaceholder: 'DashScope / 百炼 API Key',
    requiresKey: true,
    keyUrl: 'https://bailian.console.aliyun.com/',
    freeNote: '首次开通阿里云百炼会发放各模型新人免费额度（每模型 100 万 tokens，有效期 90 天），建议开启「免费额度用完即停」。'
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    shortName: 'DeepSeek',
    subtitle: 'OpenAI 兼容 · 按量计费',
    badge: '常用',
    badgeTone: 'neutral',
    baseUrl: 'https://api.deepseek.com',
    model: 'deepseek-chat',
    keyPlaceholder: 'sk-...',
    requiresKey: true,
    keyUrl: 'https://platform.deepseek.com/api_keys',
    freeNote: '没有长期免费额度，按量计费；支持深度思考模型 deepseek-reasoner，适合代码、推理和长文本任务。'
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    shortName: 'OpenRouter',
    subtitle: '聚合多模型 · 免费路由',
    badge: '免费',
    badgeTone: 'free',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'openrouter/free',
    keyPlaceholder: 'OpenRouter API Key',
    requiresKey: true,
    keyUrl: 'https://openrouter.ai/keys',
    freeNote: '模型填 openrouter/free 会自动路由到可用的免费模型；也可手动填写带 :free 后缀的模型 ID，免费层有每日/速率限制。'
  },
  {
    id: 'ollama',
    name: 'Ollama 本地模型',
    shortName: 'Ollama',
    subtitle: '本机运行 · 完全免费',
    badge: '本地',
    badgeTone: 'local',
    baseUrl: 'http://localhost:11434/v1',
    model: 'qwen2.5:7b',
    keyPlaceholder: '本地模型无需 API Key',
    requiresKey: false,
    keyUrl: 'https://ollama.com/download',
    freeNote: '需要本机安装 Ollama 并先执行 ollama pull qwen2.5:7b；浏览器直连本地服务时需允许跨域（设置环境变量 OLLAMA_ORIGINS）。'
  },
  {
    id: 'custom',
    name: '自定义 OpenAI 兼容',
    shortName: '自定义服务',
    subtitle: '任意兼容 /chat/completions 的服务',
    badge: '高级',
    badgeTone: 'neutral',
    baseUrl: '',
    model: '',
    keyPlaceholder: 'API Key（本机服务可留空）',
    requiresKey: false,
    freeNote: '支持任何 OpenAI 兼容接口。Base URL 填到 /v1 这一层，不要带 /chat/completions；本机免 Key 服务可直接留空 API Key。'
  }
]

const getProviderPreset = (id: string): AiProviderPreset =>
  AI_PROVIDERS.find((provider) => provider.id === id) ||
  AI_PROVIDERS.find((provider) => provider.id === DEFAULT_PROVIDER_ID) ||
  AI_PROVIDERS[0]

const buildDefaultProfile = (id: string): AiProviderProfile => {
  const preset = getProviderPreset(id)
  return {
    apiKey: '',
    apiKeyEncrypted: '',
    baseUrl: preset.baseUrl,
    model: preset.model
  }
}

const inferProviderId = (baseUrl: string) => {
  const url = (baseUrl || '').toLowerCase()
  if (!url) return DEFAULT_PROVIDER_ID
  if (url.includes('ark.cn-beijing.volces.com') || url.includes('volces.com/api/v3')) return 'doubao'
  if (url.includes('bigmodel.cn')) return 'zhipu'
  if (url.includes('siliconflow')) return 'siliconflow'
  if (url.includes('dashscope')) return 'qwen'
  if (url.includes('deepseek')) return 'deepseek'
  if (url.includes('openrouter')) return 'openrouter'
  if (url.includes('11434')) return 'ollama'
  return 'custom'
}

const createDefaultProfiles = (): Record<string, AiProviderProfile> =>
  AI_PROVIDERS.reduce<Record<string, AiProviderProfile>>((acc, provider) => {
    acc[provider.id] = buildDefaultProfile(provider.id)
    return acc
  }, {})

const DEFAULT_SETTINGS: AiSettings = {
  provider: DEFAULT_PROVIDER_ID,
  apiKey: '',
  baseUrl: getProviderPreset(DEFAULT_PROVIDER_ID).baseUrl,
  model: getProviderPreset(DEFAULT_PROVIDER_ID).model,
  profiles: createDefaultProfiles(),
  deepThink: false,
  smartSearch: false
}

const suggestions: SuggestionItem[] = [
  {
    label: '生活百科',
    icon: '🍰',
    title: '小桃子喜欢的甜食有哪些',
    prompt: '小桃子喜欢的甜食有哪些？帮我整理一份清单，并说说每种甜食的特点。'
  },
  {
    label: '创作灵感',
    icon: '🏠',
    title: '装修找设计师还是装修公司',
    prompt: '装修找设计师还是装修公司？帮我分析一下两者的区别、费用和适合的人群。'
  },
  {
    label: '生活百科',
    icon: '💼',
    title: '没存款不想上班要怎么生活',
    prompt: '没存款不想上班要怎么生活？给我一些现实可行的建议和过渡方案。'
  },
  {
    label: '创作灵感',
    icon: '✍️',
    title: '帮我生成1篇适合公众号的文章模板',
    prompt: '帮我生成1篇适合公众号的文章模板，主题是普通人的周末生活，包含标题、开头、正文结构和结尾。'
  }
]

const safeParse = <T>(raw: string | null, fallback: T): T => {
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

const createId = (prefix: string) => {
  try {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
      return `${prefix}-${crypto.randomUUID()}`
    }
  } catch {
    // 忽略随机 ID 生成异常，回退到时间戳
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const readImagePreview = (file: File): Promise<string | undefined> => {
  if (!file.type.startsWith('image/') || file.size > 2 * 1024 * 1024) {
    return Promise.resolve(undefined)
  }
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : undefined)
    reader.onerror = () => resolve(undefined)
    reader.readAsDataURL(file)
  })
}

const normalizeAttachments = (value: unknown): AiAttachment[] => {
  if (!Array.isArray(value)) return []
  return value
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item) => ({
      id: typeof item.id === 'string' ? item.id : createId('att'),
      name: typeof item.name === 'string' ? item.name : '附件',
      type: typeof item.type === 'string' ? item.type : 'application/octet-stream',
      size: typeof item.size === 'number' ? item.size : 0,
      preview: typeof item.preview === 'string' ? item.preview : undefined
    }))
    .slice(0, 5)
}

const normalizeSources = (value: unknown): AiSource[] | undefined => {
  if (!Array.isArray(value)) return undefined
  const sources = value
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item, index) => ({
      id: typeof item.id === 'number' ? item.id : index + 1,
      title: typeof item.title === 'string' ? item.title : '参考来源',
      site: typeof item.site === 'string' ? item.site : '抖音',
      kind: (item.kind === 'note' || item.kind === 'article' ? item.kind : 'video') as AiSourceKind,
      duration: typeof item.duration === 'string' ? item.duration : undefined,
      excerpt: typeof item.excerpt === 'string' ? item.excerpt : undefined,
      query: typeof item.query === 'string' ? item.query : undefined,
      gradient: typeof item.gradient === 'string' ? item.gradient : 'linear-gradient(135deg,#25f4ee,#3b82f6)',
      emoji: typeof item.emoji === 'string' ? item.emoji : '🎬'
    }))
  return sources.length ? sources : undefined
}

const normalizeVideoSummary = (value: unknown): AiVideoSummary | undefined => {
  if (!value || typeof value !== 'object') return undefined
  const item = value as Record<string, unknown>
  if (typeof item.url !== 'string' || !item.url) return undefined
  const chapters = Array.isArray(item.chapters)
    ? item.chapters
        .filter((chapter): chapter is Record<string, unknown> => Boolean(chapter) && typeof chapter === 'object')
        .map((chapter) => ({
          time: typeof chapter.time === 'string' ? chapter.time : '',
          title: typeof chapter.title === 'string' ? chapter.title : ''
        }))
        .filter((chapter) => chapter.title)
    : []
  const keyPoints = Array.isArray(item.keyPoints)
    ? item.keyPoints.filter((point): point is string => typeof point === 'string')
    : []
  return {
    url: item.url,
    videoId: typeof item.videoId === 'string' ? item.videoId : undefined,
    title: typeof item.title === 'string' ? item.title : '抖音视频总结',
    author: typeof item.author === 'string' ? item.author : '抖音视频',
    duration: typeof item.duration === 'string' ? item.duration : '',
    coverGradient:
      typeof item.coverGradient === 'string'
        ? item.coverGradient
        : 'linear-gradient(135deg, #fe2c55 0%, #ff8a5b 100%)',
    coverEmoji: typeof item.coverEmoji === 'string' ? item.coverEmoji : '🎞️',
    keyPoints,
    chapters,
    conclusion: typeof item.conclusion === 'string' ? item.conclusion : '',
    demo: Boolean(item.demo)
  }
}

const extractFirstUrl = (text: string) => {
  const match = text.match(/https?:\/\/[^\s，。！？、）)】\]]+/i)
  return match ? match[0].replace(/[.,;!?]+$/, '') : ''
}

const isDouyinUrl = (url: string) => /douyin\.com|iesdouyin\.com/i.test(url)

const extractDouyinLink = (text: string) => {
  const url = extractFirstUrl(text)
  return url && isDouyinUrl(url) ? url : ''
}

const parseVideoMeta = (url: string) => {
  const idMatch = url.match(/(?:video|note)\/(\d+)/) || url.match(/[?&]modal_id=(\d+)/)
  return {
    url,
    videoId: idMatch?.[1] || undefined
  }
}

const buildDemoVideoSummary = (url: string, depth: SummaryDepth) => {
  const meta = parseVideoMeta(url)
  const brief = depth === 'brief'
  const keyPoints = brief
    ? [
        '开场用一句话抛出主题，直接告诉观众这条视频能解决什么问题。',
        '中段按步骤拆解方法，每个步骤都配了具体场景或示例。',
        '结尾回顾重点，并给出可以直接照着做的行动建议。'
      ]
    : [
        '开场用一句话抛出主题，直接告诉观众这条视频能解决什么问题。',
        '中段先交代背景和常见误区，再按步骤拆解可执行的方法。',
        '每个步骤都配有具体场景或对比示例，方便理解前后差异。',
        '结尾回顾重点，并给出可以直接照着做的行动建议与注意事项。'
      ]
  const chapters: AiVideoChapter[] = brief
    ? [
        { time: '00:00', title: '开场：抛出主题与核心看点' },
        { time: '00:18', title: '中段：分步骤讲解方法与示例' },
        { time: '01:05', title: '结尾：总结重点与行动建议' }
      ]
    : [
        { time: '00:00', title: '开场：抛出主题与核心看点' },
        { time: '00:12', title: '背景：为什么这件事值得关注' },
        { time: '00:28', title: '方法：分步骤讲解与示例演示' },
        { time: '00:52', title: '对比：常见误区与改进细节' },
        { time: '01:12', title: '结尾：总结重点与行动建议' }
      ]
  const conclusion = brief
    ? '先抓住视频给出的核心方法，再结合自己的场景选择其中 1–2 步开始尝试。'
    : '这条视频的价值在于把复杂问题拆成了可执行的步骤。建议先收藏，按「开场目标 → 核心方法 → 注意事项」的顺序复盘一遍，再挑出最适合自己的步骤落地。'

  const summary: AiVideoSummary = {
    url: meta.url,
    videoId: meta.videoId,
    title: meta.videoId ? `抖音视频 #${meta.videoId.slice(-6)} 内容总结` : '抖音视频内容总结',
    author: '演示示例 · 未读取真实视频',
    duration: '01:32',
    coverGradient: 'linear-gradient(135deg, #fe2c55 0%, #ff8a5b 48%, #25f4ee 100%)',
    coverEmoji: '🎞️',
    keyPoints,
    chapters,
    conclusion,
    demo: true
  }

  const reasoning = [
    `用户提供了一条抖音视频链接${meta.videoId ? `（视频 ID：${meta.videoId}）` : ''}，希望快速总结视频内容。`,
    '',
    brief ? '1. 当前选择「精简」模式，只保留最核心的要点和脉络。' : '1. 当前选择「详细」模式，需要补充背景、步骤和注意事项。',
    '2. 按「一句话概括 → 核心要点 → 内容脉络 → 总结建议」组织结构。',
    '3. 当前没有配置 AI 服务商 API Key，也未读取真实视频字幕，因此明确标注为演示示例，避免把示例当成真实内容。'
  ].join('\n')

  const lines = [
    '> 以下为**演示模式**生成的视频总结示例，未读取真实视频画面与字幕；在设置中配置任意 AI 服务商 API Key 后，会结合视频链接生成更准确的内容。',
    '',
    '### 一句话概括',
    '',
    conclusion,
    '',
    '### 核心要点',
    '',
    ...keyPoints.map((point) => `- ${point}`),
    '',
    '### 内容脉络',
    '',
    ...chapters.map((chapter) => `- \`${chapter.time}\` ${chapter.title}`),
    '',
    '### 适合谁看',
    '',
    brief ? '想快速判断这条视频是否值得收藏、希望用最短时间抓住重点的人。' : '想系统了解这个话题、需要把视频内容整理成笔记或分享给朋友的人。'
  ]

  return {
    summary,
    reasoning,
    content: lines.join('\n')
  }
}

const normalizeUsage = (raw: unknown): AiUsage | undefined => {
  if (!raw || typeof raw !== 'object') return undefined
  const item = raw as Record<string, unknown>
  const promptTok = Number(item.promptTokens ?? item.prompt_tokens ?? 0)
  const completionTok = Number(item.completionTokens ?? item.completion_tokens ?? 0)
  const totalTok = Number(item.totalTokens ?? item.total_tokens ?? promptTok + completionTok)
  if (![promptTok, completionTok, totalTok].every((value) => Number.isFinite(value) && value >= 0)) {
    return undefined
  }
  const promptTokens = Math.round(promptTok)
  const completionTokens = Math.round(completionTok)
  const totalTokens = Math.round(totalTok || promptTokens + completionTokens)
  if (totalTokens <= 0) return undefined
  return {
    promptTokens,
    completionTokens,
    totalTokens,
    estimated: Boolean(item.estimated)
  }
}

const normalizeSteps = (raw: unknown): AiProcessStep[] | undefined => {
  if (!Array.isArray(raw)) return undefined
  const steps = raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item, index) => ({
      id: typeof item.id === 'string' ? item.id : `step-${index}`,
      label: typeof item.label === 'string' ? item.label : '执行步骤',
      detail: typeof item.detail === 'string' ? item.detail : undefined,
      status: (item.status === 'active' || item.status === 'pending' || item.status === 'error'
        ? item.status
        : 'done') as ProcessStepStatus
    }))
  return steps.length ? steps : undefined
}

const estimateTokens = (text: string) => {
  const value = text || ''
  if (!value.trim()) return 0
  let cjk = 0
  let other = 0
  let spaces = 0
  for (const char of value) {
    if (/[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef\u3000-\u303f]/.test(char)) cjk += 1
    else if (/\s/.test(char)) spaces += 1
    else other += 1
  }
  return Math.max(1, Math.round(cjk * 1.25 + other / 4 + spaces / 6))
}

const buildEstimatedUsage = (promptText: string, completionText: string): AiUsage => {
  const promptTokens = estimateTokens(promptText)
  const completionTokens = estimateTokens(completionText)
  return {
    promptTokens,
    completionTokens,
    totalTokens: promptTokens + completionTokens,
    estimated: true
  }
}

const extractUsageFromResponse = (raw: unknown): AiUsage | undefined => {
  if (!raw || typeof raw !== 'object') return undefined
  const item = raw as Record<string, unknown>
  const promptTokens = Number(item.prompt_tokens ?? item.input_tokens ?? 0)
  const completionTokens = Number(item.completion_tokens ?? item.output_tokens ?? 0)
  const totalTokens = Number(item.total_tokens ?? promptTokens + completionTokens)
  if (![promptTokens, completionTokens, totalTokens].every((value) => Number.isFinite(value) && value >= 0)) {
    return undefined
  }
  const total = Math.round(totalTokens || promptTokens + completionTokens)
  if (total <= 0) return undefined
  return {
    promptTokens: Math.round(promptTokens),
    completionTokens: Math.round(completionTokens),
    totalTokens: total,
    estimated: false
  }
}

const formatTokenCount = (value: number) => {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value >= 10_000_000 ? 1 : 2)}M`
  if (value >= 10_000) return `${(value / 1000).toFixed(1)}k`
  return value.toLocaleString('en-US')
}

const createProcessSteps = (
  msg: AiMessage,
  options: { deepThink: boolean; smartSearch: boolean },
  videoSummary?: SummaryDepthRequest
) => {
  const steps: AiProcessStep[] = [
    {
      id: 'understand',
      label: videoSummary ? '解析视频链接与总结要求' : '理解问题与上下文',
      status: 'active'
    }
  ]
  if (!msg.demo) {
    steps.push({
      id: 'request',
      label: `请求 ${activeProvider.value.shortName} 模型`,
      status: 'pending'
    })
    if (options.smartSearch) {
      steps.push({ id: 'search', label: '附加智能搜索上下文', status: 'pending' })
    }
    if (options.deepThink) {
      steps.push({ id: 'think', label: '深度思考', status: 'pending' })
    }
  } else {
    if (options.deepThink) {
      steps.push({ id: 'think', label: '深度思考', status: 'pending' })
    }
    if (options.smartSearch) {
      steps.push({ id: 'search', label: '检索抖音与全网资料', status: 'pending' })
    }
  }
  steps.push({ id: 'generate', label: '生成回答', status: 'pending' })
  msg.steps = steps
  msg.processOpen = true
}

const updateProcessStep = (
  msg: AiMessage,
  id: string,
  status: ProcessStepStatus,
  detail?: string
) => {
  if (!msg.steps) return
  const step = msg.steps.find((item) => item.id === id)
  if (!step) return
  step.status = status
  if (detail !== undefined) {
    step.detail = detail
  }
}

const completePendingSteps = (msg: AiMessage) => {
  if (!msg.steps) return
  for (const step of msg.steps) {
    if (step.status === 'active' || step.status === 'pending') {
      step.status = 'done'
    }
  }
}

const failActiveSteps = (msg: AiMessage, detail?: string) => {
  if (!msg.steps) return
  for (const step of msg.steps) {
    if (step.status === 'active') {
      step.status = 'error'
      if (detail !== undefined) step.detail = detail
    }
  }
}

const getActiveStepLabel = (msg: AiMessage) => {
  const active = msg.steps?.find((step) => step.status === 'active')
  if (active) return active.label
  const pending = msg.steps?.find((step) => step.status === 'pending')
  return pending?.label || ''
}

const getCompletedStepCount = (msg: AiMessage) =>
  msg.steps?.filter((step) => step.status === 'done').length || 0

const loadConversations = (): AiConversation[] => {
  const stored = safeParse<unknown>(localStorage.getItem(STORAGE_KEYS.conversations), [])
  if (!Array.isArray(stored)) return []

  return stored
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item) => {
      const rawMessages = Array.isArray(item.messages) ? item.messages : []
      const messages: AiMessage[] = rawMessages
        .filter((msg): msg is Record<string, unknown> => Boolean(msg) && typeof msg === 'object')
        .map((msg): AiMessage => ({
          id: typeof msg.id === 'string' ? msg.id : createId('msg'),
          role: msg.role === 'user' ? 'user' : 'assistant',
          content: typeof msg.content === 'string' ? msg.content : '',
          reasoning: typeof msg.reasoning === 'string' ? msg.reasoning : undefined,
          reasoningOpen: false,
          thinkingSeconds: typeof msg.thinkingSeconds === 'number' ? msg.thinkingSeconds : undefined,
          deepThink: Boolean(msg.deepThink),
          smartSearch: Boolean(msg.smartSearch),
          sources: normalizeSources(msg.sources),
          attachments: normalizeAttachments(msg.attachments),
          error: typeof msg.error === 'string' ? msg.error : undefined,
          demo: Boolean(msg.demo),
          model: typeof msg.model === 'string' ? msg.model : undefined,
          steps: normalizeSteps(msg.steps),
          processOpen: false,
          usage: normalizeUsage(msg.usage),
          videoSummary: normalizeVideoSummary(msg.videoSummary),
          videoUrl: typeof msg.videoUrl === 'string' ? msg.videoUrl : undefined,
          videoDepth: msg.videoDepth === 'detailed' ? 'detailed' : msg.videoDepth === 'brief' ? 'brief' : undefined,
          pending: false,
          createdAt: typeof msg.createdAt === 'number' ? msg.createdAt : Date.now()
        }))
        .filter((msg) => msg.role === 'user' || msg.content || msg.reasoning || msg.error)

      const createdAt = typeof item.createdAt === 'number' ? item.createdAt : Date.now()
      return {
        id: typeof item.id === 'string' ? item.id : createId('conv'),
        title: typeof item.title === 'string' && item.title.trim() ? item.title : '新对话',
        messages,
        createdAt,
        updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : createdAt
      }
    })
    .filter((conv) => conv.messages.length > 0)
    .slice(0, 80)
}

const normalizeProfile = (raw: unknown, providerId: string): AiProviderProfile => {
  const fallback = buildDefaultProfile(providerId)
  if (!raw || typeof raw !== 'object') return fallback
  const item = raw as Record<string, unknown>
  const rawApiKey = typeof item.apiKey === 'string' ? item.apiKey : ''
  const rawEncrypted = typeof item.apiKeyEncrypted === 'string' ? item.apiKeyEncrypted : ''
  const encrypted = isEncryptedSecret(rawEncrypted)
    ? rawEncrypted
    : isEncryptedSecret(rawApiKey)
      ? rawApiKey
      : ''
  return {
    apiKey: isEncryptedSecret(rawApiKey) ? '' : rawApiKey,
    apiKeyEncrypted: encrypted,
    baseUrl: typeof item.baseUrl === 'string' && item.baseUrl.trim() ? item.baseUrl.trim() : fallback.baseUrl,
    model: typeof item.model === 'string' && item.model.trim() ? item.model.trim() : fallback.model
  }
}

const loadSettings = (): AiSettings => {
  const stored = safeParse<Partial<AiSettings> & Record<string, unknown>>(
    localStorage.getItem(STORAGE_KEYS.settings),
    {}
  )
  if (!stored || typeof stored !== 'object') {
    return { ...DEFAULT_SETTINGS, profiles: createDefaultProfiles() }
  }

  const legacyBaseUrl = typeof stored.baseUrl === 'string' ? stored.baseUrl.trim() : ''
  const storedProvider =
    typeof stored.provider === 'string' && AI_PROVIDERS.some((provider) => provider.id === stored.provider)
      ? stored.provider
      : inferProviderId(legacyBaseUrl)
  const rawProfiles =
    stored.profiles && typeof stored.profiles === 'object'
      ? (stored.profiles as Record<string, unknown>)
      : {}

  const profiles = createDefaultProfiles()
  for (const provider of AI_PROVIDERS) {
    if (provider.id in rawProfiles) {
      profiles[provider.id] = normalizeProfile(rawProfiles[provider.id], provider.id)
    }
  }

  // 兼容旧版单服务商配置：把旧的 apiKey / baseUrl / model 迁入推断出的服务商 profile
  const hasLegacyFlatConfig =
    typeof stored.apiKey === 'string' ||
    typeof stored.baseUrl === 'string' ||
    typeof stored.model === 'string'
  if (hasLegacyFlatConfig && !(storedProvider in rawProfiles)) {
    const preset = getProviderPreset(storedProvider)
    profiles[storedProvider] = {
      apiKey: typeof stored.apiKey === 'string' && !isEncryptedSecret(stored.apiKey) ? stored.apiKey : '',
      apiKeyEncrypted: isEncryptedSecret(stored.apiKey) ? stored.apiKey : '',
      baseUrl: legacyBaseUrl || preset.baseUrl,
      model: typeof stored.model === 'string' && stored.model.trim() ? stored.model.trim() : preset.model
    }
  }

  const activeProfile = profiles[storedProvider] || buildDefaultProfile(storedProvider)
  return {
    provider: storedProvider,
    apiKey: activeProfile.apiKey,
    baseUrl: activeProfile.baseUrl,
    model: activeProfile.model,
    profiles,
    deepThink: Boolean(stored.deepThink),
    smartSearch: Boolean(stored.smartSearch)
  }
}

const router = useRouter()
const { theme, toggleTheme, switchTheme } = useTheme()

const conversations = ref<AiConversation[]>(loadConversations())
const storedActiveId = localStorage.getItem(STORAGE_KEYS.activeId)
const activeId = ref<string | null>(
  storedActiveId && conversations.value.some((conv) => conv.id === storedActiveId)
    ? storedActiveId
    : null
)
const settings = ref<AiSettings>(loadSettings())
const deepThink = ref(settings.value.deepThink)
const smartSearch = ref(settings.value.smartSearch)

const draft = ref('')
const attachments = ref<AiAttachment[]>([])
const isListening = ref(false)
const isDragging = ref(false)
const scrollRef = ref<HTMLDivElement | null>(null)
const textareaRef = ref<HTMLTextAreaElement | null>(null)
const fileInputRef = ref<HTMLInputElement | null>(null)
const importInputRef = ref<HTMLInputElement | null>(null)
const renameInputRef = ref<HTMLInputElement | null>(null)

const sidebarCollapsed = ref(localStorage.getItem(STORAGE_KEYS.sidebarCollapsed) === '1')
const showFullUi = ref(localStorage.getItem(STORAGE_KEYS.showFullUi) === '1')

watch(showFullUi, (value) => {
  try {
    localStorage.setItem(STORAGE_KEYS.showFullUi, value ? '1' : '0')
  } catch {
    // 忽略存储异常
  }
})
const mobileSidebarOpen = ref(false)
const isMobile = ref(false)

const settingsOpen = ref(false)
const settingsTab = ref<SettingsTab>('general')
const showApiKey = ref(false)
const confirmDeleteAll = ref(false)

const summaryModalOpen = ref(false)
const summaryInput = ref('')
const summaryDepth = ref<SummaryDepth>('brief')
const summaryError = ref('')
const speakingMessageId = ref<string | null>(null)

const renamingId = ref<string | null>(null)
const renamingTitle = ref('')

const autoScroll = ref(true)
const showScrollToBottom = ref(false)
const toastText = ref('')
const secureStorageAvailable = ref(isSecureStorageAvailable())
const keyDecryptFailed = ref(false)

let abortController: AbortController | null = null
let streamingMessage: AiMessage | null = null
let generationSeq = 0
let persistTimer: ReturnType<typeof setTimeout> | null = null
let persistRequestId = 0
let toastTimer: ReturnType<typeof setTimeout> | null = null
let recognition: any = null

const activeConversation = computed(() => {
  return conversations.value.find((conv) => conv.id === activeId.value) || null
})

const activeProvider = computed(() => getProviderPreset(settings.value.provider))
const messages = computed<AiMessage[]>(() => activeConversation.value?.messages ?? [])
const isHome = computed(() => messages.value.length === 0)
const hasConfiguredKey = computed(() => {
  const preset = activeProvider.value
  if (!settings.value.baseUrl.trim() || !settings.value.model.trim()) return false
  return preset.requiresKey ? settings.value.apiKey.trim().length > 0 : true
})
const isGenerating = computed(() => messages.value.some((msg) => msg.pending))
const canSend = computed(() => draft.value.trim().length > 0 || attachments.value.length > 0)
const connectionLabel = computed(() => {
  if (!hasConfiguredKey.value) return '本地演示模式'
  return settings.value.apiKey.trim().length > 0
    ? `${activeProvider.value.shortName} 已配置`
    : `${activeProvider.value.shortName} 直连`
})

const selectProvider = (providerId: string) => {
  if (providerId === settings.value.provider || !AI_PROVIDERS.some((provider) => provider.id === providerId)) return
  const currentId = settings.value.provider
  const currentProfile: AiProviderProfile = {
    apiKey: settings.value.apiKey,
    apiKeyEncrypted: settings.value.profiles[currentId]?.apiKeyEncrypted || '',
    baseUrl: settings.value.baseUrl,
    model: settings.value.model
  }
  const nextPreset = getProviderPreset(providerId)
  const savedNext = settings.value.profiles[providerId]
  const nextProfile = savedNext
    ? {
        apiKey: savedNext.apiKey || '',
        apiKeyEncrypted: savedNext.apiKeyEncrypted || '',
        baseUrl: savedNext.baseUrl || nextPreset.baseUrl,
        model: savedNext.model || nextPreset.model
      }
    : buildDefaultProfile(providerId)

  settings.value.profiles = {
    ...settings.value.profiles,
    [currentId]: currentProfile
  }
  settings.value.provider = providerId
  settings.value.apiKey = nextProfile.apiKey
  settings.value.baseUrl = nextProfile.baseUrl
  settings.value.model = nextProfile.model
  showApiKey.value = false
  keyDecryptFailed.value = Boolean(nextProfile.apiKeyEncrypted && !nextProfile.apiKey)
}

const activeConversationUsage = computed<AiUsage | null>(() => {
  const list = activeConversation.value?.messages ?? []
  let promptTokens = 0
  let completionTokens = 0
  let totalTokens = 0
  let estimated = false
  for (const msg of list) {
    if (!msg.usage) continue
    promptTokens += msg.usage.promptTokens
    completionTokens += msg.usage.completionTokens
    totalTokens += msg.usage.totalTokens
    if (msg.usage.estimated) estimated = true
  }
  return totalTokens > 0 ? { promptTokens, completionTokens, totalTokens, estimated } : null
})
const draftVideoLink = computed(() => extractDouyinLink(draft.value))
const composerPlaceholder = computed(() =>
  isHome.value ? '问AI，找答案' : '继续追问，或输入新的问题'
)

const groupedConversations = computed(() => {
  const startOfToday = new Date()
  startOfToday.setHours(0, 0, 0, 0)
  const todayStart = startOfToday.getTime()
  const day = 24 * 60 * 60 * 1000
  const groups: { label: string; items: AiConversation[] }[] = [
    { label: '今天', items: [] },
    { label: '昨天', items: [] },
    { label: '最近 7 天', items: [] },
    { label: '更早', items: [] }
  ]

  const sorted = [...conversations.value].sort((a, b) => b.updatedAt - a.updatedAt)
  for (const conv of sorted) {
    if (conv.updatedAt >= todayStart) {
      groups[0].items.push(conv)
    } else if (conv.updatedAt >= todayStart - day) {
      groups[1].items.push(conv)
    } else if (conv.updatedAt >= todayStart - 7 * day) {
      groups[2].items.push(conv)
    } else {
      groups[3].items.push(conv)
    }
  }
  return groups.filter((group) => group.items.length > 0)
})

const formatFileSize = (size: number) => {
  if (!size) return ''
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / 1024 / 1024).toFixed(1)} MB`
}

const buildSettingsSnapshot = async () => {
  const profiles: Record<string, AiProviderProfile> = {}

  for (const provider of AI_PROVIDERS) {
    const base = settings.value.profiles[provider.id] || buildDefaultProfile(provider.id)
    const profile =
      provider.id === settings.value.provider
        ? {
            ...base,
            apiKey: settings.value.apiKey,
            baseUrl: settings.value.baseUrl,
            model: settings.value.model
          }
        : base

    const encryptedProfile: AiProviderProfile = {
      apiKey: '',
      apiKeyEncrypted: profile.apiKeyEncrypted || '',
      baseUrl: profile.baseUrl,
      model: profile.model
    }

    if (profile.apiKey.trim()) {
      const cipher = await encryptSecret(profile.apiKey)
      if (cipher !== null) {
        encryptedProfile.apiKeyEncrypted = cipher
      } else {
        // 无法加密时绝不回退写入明文，只保留内存中的 Key
        encryptedProfile.apiKeyEncrypted = profile.apiKeyEncrypted || ''
        secureStorageAvailable.value = false
      }
    }

    profiles[provider.id] = encryptedProfile
  }

  return {
    provider: settings.value.provider,
    baseUrl: settings.value.baseUrl,
    model: settings.value.model,
    profiles,
    deepThink: settings.value.deepThink,
    smartSearch: settings.value.smartSearch
  }
}

const persistState = async () => {
  const requestId = ++persistRequestId
  try {
    const settingsSnapshot = await buildSettingsSnapshot()
    if (requestId !== persistRequestId) return
    localStorage.setItem(STORAGE_KEYS.conversations, JSON.stringify(conversations.value))
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settingsSnapshot))
    localStorage.setItem(STORAGE_KEYS.activeId, activeId.value || '')
    localStorage.setItem(STORAGE_KEYS.sidebarCollapsed, sidebarCollapsed.value ? '1' : '0')
    localStorage.setItem(STORAGE_KEYS.showFullUi, showFullUi.value ? '1' : '0')
  } catch {
    // 存储空间不足时保持当前会话在内存中可用
  }
}

const schedulePersist = () => {
  if (persistTimer) clearTimeout(persistTimer)
  persistTimer = setTimeout(() => {
    persistTimer = null
    void persistState()
  }, 260)
}

const handleApiKeyInput = (event: Event) => {
  const value = (event.target as HTMLInputElement).value.trim()
  settings.value.apiKey = value
  const currentProfile = settings.value.profiles[settings.value.provider]
  if (currentProfile) {
    currentProfile.apiKey = value
    currentProfile.apiKeyEncrypted = ''
  }
  keyDecryptFailed.value = false
  if (value && !secureStorageAvailable.value) {
    showToast('当前环境不支持加密存储，Key 仅在本次会话使用')
  }
}

watch([conversations, activeId], schedulePersist, { deep: true })
watch([settings, sidebarCollapsed], schedulePersist, { deep: true })

watch(
  () => settings.value.deepThink,
  (value) => {
    if (isHome.value) deepThink.value = value
  }
)
watch(
  () => settings.value.smartSearch,
  (value) => {
    if (isHome.value) smartSearch.value = value
  }
)

const showToast = (text: string) => {
  toastText.value = text
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toastText.value = ''
    toastTimer = null
  }, 1900)
}

const hydrateSecureSettings = async () => {
  let changed = false
  let decryptFailed = false

  for (const provider of AI_PROVIDERS) {
    const profile = settings.value.profiles[provider.id]
    if (!profile) continue

    if (profile.apiKey.trim()) {
      if (!profile.apiKeyEncrypted) {
        const cipher = await encryptSecret(profile.apiKey)
        if (cipher) {
          profile.apiKeyEncrypted = cipher
        } else {
          secureStorageAvailable.value = false
        }
        // 即使是旧明文配置也触发一次写入，确保 localStorage 中不再残留明文
        changed = true
      }
    } else if (profile.apiKeyEncrypted) {
      const plain = await decryptSecret(profile.apiKeyEncrypted)
      if (plain !== null) {
        profile.apiKey = plain
        changed = true
      } else if (provider.id === settings.value.provider) {
        decryptFailed = true
      }
    }
  }

  const activeProfile = settings.value.profiles[settings.value.provider]
  if (activeProfile) {
    settings.value.apiKey = activeProfile.apiKey || ''
    if (!settings.value.baseUrl.trim()) settings.value.baseUrl = activeProfile.baseUrl
    if (!settings.value.model.trim()) settings.value.model = activeProfile.model
  }
  keyDecryptFailed.value = decryptFailed
  if (changed) schedulePersist()
}

void hydrateSecureSettings()

const focusComposer = () => {
  textareaRef.value?.focus()
}

const resizeTextarea = () => {
  const el = textareaRef.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${Math.min(el.scrollHeight, 188)}px`
}

const scrollToBottom = (smooth = false) => {
  const el = scrollRef.value
  if (!el) return
  if (smooth && typeof el.scrollTo === 'function') {
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  } else {
    el.scrollTop = el.scrollHeight
  }
  autoScroll.value = true
  showScrollToBottom.value = false
}

const maybeAutoScroll = () => {
  if (!autoScroll.value) return
  nextTick(() => scrollToBottom(false))
}

const handleMessageScroll = () => {
  const el = scrollRef.value
  if (!el) return
  const distance = el.scrollHeight - el.scrollTop - el.clientHeight
  autoScroll.value = distance < 96
  showScrollToBottom.value = distance > 180
}

const stopGeneration = () => {
  generationSeq++
  abortController?.abort()
  abortController = null
  if (streamingMessage) {
    streamingMessage.pending = false
    if (streamingMessage.steps) {
      for (const step of streamingMessage.steps) {
        if (step.status === 'active') {
          step.status = 'done'
          step.detail = '已停止生成'
        }
      }
      streamingMessage.processOpen = false
    }
    if (!streamingMessage.content && !streamingMessage.reasoning) {
      streamingMessage.content = '已停止生成。'
    }
    streamingMessage.reasoningOpen = false
    streamingMessage = null
  }
}

const newChat = () => {
  stopGeneration()
  stopSpeaking()
  activeId.value = null
  draft.value = ''
  attachments.value = []
  deepThink.value = settings.value.deepThink
  smartSearch.value = settings.value.smartSearch
  mobileSidebarOpen.value = false
  autoScroll.value = true
  nextTick(() => {
    resizeTextarea()
    focusComposer()
  })
}

const selectConversation = (id: string) => {
  if (id === activeId.value) {
    mobileSidebarOpen.value = false
    return
  }
  stopGeneration()
  stopSpeaking()
  activeId.value = id
  draft.value = ''
  attachments.value = []
  mobileSidebarOpen.value = false
  autoScroll.value = true
  nextTick(() => {
    resizeTextarea()
    scrollToBottom(false)
  })
}

const startRename = async (conv: AiConversation) => {
  renamingId.value = conv.id
  renamingTitle.value = conv.title
  await nextTick()
  renameInputRef.value?.focus()
  renameInputRef.value?.select()
}

const commitRename = () => {
  if (!renamingId.value) return
  const conv = conversations.value.find((item) => item.id === renamingId.value)
  if (conv) {
    const nextTitle = renamingTitle.value.trim().slice(0, 60)
    if (nextTitle) conv.title = nextTitle
  }
  renamingId.value = null
  renamingTitle.value = ''
}

const cancelRename = () => {
  renamingId.value = null
  renamingTitle.value = ''
}

const deleteConversation = (id: string) => {
  if (activeId.value === id) stopGeneration()
  const index = conversations.value.findIndex((conv) => conv.id === id)
  if (index < 0) return
  conversations.value.splice(index, 1)
  if (activeId.value === id) {
    activeId.value = conversations.value[0]?.id ?? null
    draft.value = ''
    attachments.value = []
  }
  showToast('已删除对话')
}

const deleteAllConversations = () => {
  stopGeneration()
  stopSpeaking()
  conversations.value = []
  activeId.value = null
  draft.value = ''
  attachments.value = []
  confirmDeleteAll.value = false
  settingsOpen.value = false
  showToast('已清空所有对话')
}

const toggleSidebar = () => {
  if (isMobile.value) {
    mobileSidebarOpen.value = !mobileSidebarOpen.value
  } else {
    sidebarCollapsed.value = !sidebarCollapsed.value
  }
}

const openSettings = (tab: SettingsTab = 'general') => {
  settingsTab.value = tab
  confirmDeleteAll.value = false
  settingsOpen.value = true
  mobileSidebarOpen.value = false
}

const closeSettings = () => {
  settingsOpen.value = false
  confirmDeleteAll.value = false
}

const openFilePicker = () => {
  fileInputRef.value?.click()
}

const addFiles = async (fileList: FileList | File[]) => {
  const files = Array.from(fileList)
  if (!files.length) return
  const remain = 5 - attachments.value.length
  if (remain <= 0) {
    showToast('最多添加 5 个附件')
    return
  }
  for (const file of files.slice(0, remain)) {
    if (file.size > 20 * 1024 * 1024) {
      showToast(`「${file.name}」超过 20MB，已跳过`)
      continue
    }
    const preview = await readImagePreview(file)
    attachments.value.push({
      id: createId('att'),
      name: file.name,
      type: file.type || 'application/octet-stream',
      size: file.size,
      preview
    })
  }
  if (files.length > remain) showToast('最多添加 5 个附件')
}

const onFileChange = (event: Event) => {
  const input = event.target as HTMLInputElement
  if (input.files) addFiles(input.files)
  input.value = ''
}

const removeAttachment = (id: string) => {
  attachments.value = attachments.value.filter((item) => item.id !== id)
}

const handleDrop = (event: DragEvent) => {
  isDragging.value = false
  if (event.dataTransfer?.files?.length) {
    addFiles(event.dataTransfer.files)
  }
}

const toggleVoice = () => {
  const speechWindow = window as unknown as {
    SpeechRecognition?: new () => any
    webkitSpeechRecognition?: new () => any
  }
  const SpeechRecognitionCtor = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition
  if (!SpeechRecognitionCtor) {
    showToast('当前浏览器暂不支持语音输入')
    return
  }
  if (isListening.value) {
    recognition?.stop()
    isListening.value = false
    return
  }
  try {
    const baseDraft = draft.value
    recognition = new SpeechRecognitionCtor()
    recognition.lang = 'zh-CN'
    recognition.continuous = false
    recognition.interimResults = true
    recognition.onresult = (event: any) => {
      let text = ''
      for (let i = 0; i < event.results.length; i++) {
        text += event.results[i][0].transcript
      }
      draft.value = baseDraft ? `${baseDraft}${text}` : text
      nextTick(resizeTextarea)
    }
    recognition.onerror = () => {
      isListening.value = false
      showToast('语音识别失败，请检查麦克风权限')
    }
    recognition.onend = () => {
      isListening.value = false
    }
    recognition.start()
    isListening.value = true
    showToast('正在聆听，请开始说话')
  } catch {
    isListening.value = false
    showToast('语音输入启动失败')
  }
}

const handleKeydown = (event: KeyboardEvent) => {
  if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return
  event.preventDefault()
  sendMessage()
}

const makeTitle = (text: string) => {
  const normalized = text.replace(/\s+/g, ' ').trim()
  if (!normalized) return '新对话'
  return normalized.length > 22 ? `${normalized.slice(0, 22)}…` : normalized
}

const chunkText = (text: string, size = 3) => {
  const chars = Array.from(text)
  const chunks: string[] = []
  for (let i = 0; i < chars.length; i += size) {
    chunks.push(chars.slice(i, i + size).join(''))
  }
  return chunks
}

const detectTopic = (query: string) => {
  if (/海岛|旅行|旅游|周末|攻略|景点|去哪/.test(query)) return 'travel'
  if (/短剧|追剧|放映厅|电视剧|剧集/.test(query)) return 'drama'
  if (/健身|减脂|运动|瑜伽|锻炼|训练/.test(query)) return 'fitness'
  if (/热点|热搜|抖音.*聊|今天.*聊|趋势|新闻/.test(query)) return 'trend'
  if (/美食|做饭|菜谱|好吃|餐厅/.test(query)) return 'food'
  return 'general'
}

const buildSources = (topic: string, query: string): AiSource[] => {
  const topicLabels: Record<string, string> = {
    travel: '旅行攻略',
    drama: '短剧推荐',
    fitness: '居家健身',
    trend: '抖音热点',
    food: '美食教程',
    general: '热门解读'
  }
  const label = topicLabels[topic] || topicLabels.general
  const shortQuery = query.replace(/\s+/g, ' ').trim().slice(0, 26) || '这个问题'

  return [
    {
      id: 1,
      title: `${label}｜3 分钟看懂「${shortQuery}」`,
      site: '抖音视频',
      kind: 'video',
      duration: '02:18',
      excerpt: '高赞视频把重点拆成了几步，适合先建立整体印象。',
      query: shortQuery,
      gradient: 'linear-gradient(135deg, #25f4ee 0%, #3b82f6 100%)',
      emoji: '🎬'
    },
    {
      id: 2,
      title: `${shortQuery} 的 5 个实用建议`,
      site: '抖音图文',
      kind: 'note',
      excerpt: '把常见误区和可执行的小技巧整理成了一份清单。',
      query: shortQuery,
      gradient: 'linear-gradient(135deg, #fe2c55 0%, #ff8a5b 100%)',
      emoji: '📌'
    },
    {
      id: 3,
      title: `${shortQuery}：方法与注意事项`,
      site: '全网资料',
      kind: 'article',
      excerpt: '补充背景信息和不同观点，方便交叉验证。',
      query: shortQuery,
      gradient: 'linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)',
      emoji: '🌐'
    }
  ]
}

const buildDemoAnswer = (prompt: string, options: { deepThink: boolean; smartSearch: boolean }) => {
  const query = prompt.replace(/\s+/g, ' ').trim().slice(0, 60) || '这个问题'
  const topic = detectTopic(prompt)
  const reasoning = [
    `用户想了解「${query}」。`,
    '',
    '1. 先判断问题类型，明确对方真正想要的是结论、步骤还是参考方向。',
    options.smartSearch
      ? '2. 结合抖音上的相关视频、图文与全网资料，挑出更有代表性的信息。'
      : '2. 当前未开启智能搜索，先基于通用知识把思路整理清楚，并提示可以继续补充条件。',
    '3. 回答按「先结论、再要点、最后行动建议」组织，避免堆砌空话。'
  ].join('\n')

  let content = ''
  if (topic === 'travel') {
    content = `### 周末海岛 2 天 1 夜可以这样安排

**核心思路：** 少换酒店，把时间留给海边、日落和一顿舒服的海鲜。

- **Day 1 上午：** 抵达后先放行李，在码头附近吃午饭，顺便确认返程车船时间。
- **Day 1 下午：** 走东线环岛，去灯塔或观景台看海，日落前 1 小时到沙滩占位。
- **Day 2 上午：** 早起赶海或浮潜，避开中午最晒的时段。
- **Day 2 下午：** 找一家海边咖啡馆收尾，返程前留足 1.5 小时。

**预算建议：** 住宿占大头，交通和餐饮提前在抖音搜「${query}」看近期实拍。

**避坑提醒：** 海鲜先问清单价和加工费；岛上打车不方便，提前约好返程车。`
  } else if (topic === 'drama') {
    content = `### 最近值得留意的短剧方向

如果不想盲追，可以按题材来挑：

1. **都市情感：** 节奏快、反转密，适合通勤时看，优先选完结或更新稳定的。
2. **古装轻喜：** 画面和服化道更出彩，先看前 3 集口碑再决定要不要追。
3. **悬疑短剧：** 单集信息量大，建议关掉倍速，留意细节铺垫。

**追剧小技巧：** 先看评论区置顶和合集顺序，避免被切片剧透；看到「去观看」可以先收藏，再按更新进度补。

想找具体某类短剧，可以告诉我你喜欢的题材或时长，我再帮你缩小范围。`
  } else if (topic === 'fitness') {
    content = `### 新手居家一周训练计划

不买器械也能开始，重点是**动作标准 + 循序渐进**。

- **周一 / 周四：** 深蹲 3 组 × 10 次、跪姿俯卧撑 3 组 × 8 次、臀桥 3 组 × 12 次。
- **周二 / 周五：** 快走或原地踏步 20 分钟，配合肩颈和髋部拉伸。
- **周三 / 周末：** 主动恢复，散步、拉伸或泡沫轴放松。

**注意：** 每组之间休息 60–90 秒；动作过程中保持呼吸，不要憋气。如果关节出现刺痛，先停下来，别硬撑。

开始前拍一张侧面站姿记录，两周后再对比，比每天称体重更能看出变化。`
  } else if (topic === 'trend') {
    content = `### 今天抖音上的三个内容方向

1. **生活记录类：** 真实场景 + 情绪共鸣更容易被看完，评论区互动通常更高。
2. **知识拆解类：** 一个视频只讲清一个点，开头 3 秒直接给结论。
3. **AI 创作类：** 用 AI 做图文、短片和实用工具的尝试明显增多，适合结合自己的专业领域。

**怎么快速跟进：** 在抖音搜索关键词后切换「视频 / 图文」，优先看近 24 小时且评论增长快的作品，再决定要不要跟拍。

以上是演示模式的整理结果，具体实时热榜可以在抖音搜索页查看。`
  } else if (topic === 'food') {
    content = `### 在家也能稳定复刻的做法

**先定口味：** 想清爽就少油快炒，想下饭就先把酱汁调好。

1. **备料：** 主料切均匀，配菜提前焯水，避免下锅后手忙脚乱。
2. **调汁：** 生抽 2 勺、蚝油 1 勺、少许糖和清水，先搅匀再下锅。
3. **火候：** 热锅冷油，主料先煎出香味，再倒酱汁收浓。

**小提示：** 第一次做先按原比例来，第二次再按自己的口味减盐或加辣。想看具体菜谱视频，可以在抖音搜索「${query}」。`
  } else {
    content = `### 先说结论

关于「${query}」，可以分成三步来看：

1. **明确目标：** 你更想要一个直接结论，还是能马上执行的步骤？
2. **抓住重点：** 先看最新、可验证的信息，再对照不同来源，避免只凭单一说法下判断。
3. **落到行动：** 把答案收敛成 2–3 件今天就能做的事，比收集更多信息更重要。

**可以继续这样问我：**

- “帮我列一个更具体的执行清单”
- “对比一下不同方案的优缺点”
- “用更短的话总结上面的内容”

${options.smartSearch ? '已结合抖音内容和全网资料整理出参考来源，点击下方卡片可以继续看相关视频与图文。' : '当前是演示模式，配置任意 AI 服务商 API Key 后可以获得更完整的实时回答。'}`
  }

  return {
    reasoning,
    content,
    sources: options.smartSearch ? buildSources(topic, query) : undefined
  }
}

const markGenerationFinished = (msg: AiMessage, controller: AbortController) => {
  msg.pending = false
  completePendingSteps(msg)
  if (msg.steps?.length) msg.processOpen = false
  if (msg.deepThink && msg.content) msg.reasoningOpen = false
  if (streamingMessage === msg) streamingMessage = null
  if (abortController === controller) abortController = null
}

const runDemoGeneration = async (
  msg: AiMessage,
  prompt: string,
  options: { deepThink: boolean; smartSearch: boolean },
  controller: AbortController,
  seq: number,
  videoSummary?: SummaryDepthRequest
) => {
  const startedAt = Date.now()
  const isStale = () => controller.signal.aborted || seq !== generationSeq
  let answer: { reasoning: string; content: string; sources?: AiSource[] }
  let summaryCard: AiVideoSummary | undefined

  if (videoSummary) {
    const video = buildDemoVideoSummary(videoSummary.url, videoSummary.depth)
    summaryCard = video.summary
    answer = {
      reasoning: video.reasoning,
      content: video.content,
      sources: options.smartSearch ? buildSources('general', '视频总结') : undefined
    }
  } else {
    answer = buildDemoAnswer(prompt, options)
  }

  await sleep(180)
  if (isStale()) return
  updateProcessStep(msg, 'understand', 'done')

  if (options.deepThink) {
    msg.reasoning = ''
    msg.reasoningOpen = true
    updateProcessStep(msg, 'think', 'active')
    await sleep(320)
    if (isStale()) return
    for (const chunk of chunkText(answer.reasoning, 4)) {
      if (isStale()) return
      msg.reasoning = (msg.reasoning || '') + chunk
      maybeAutoScroll()
      await sleep(10)
    }
    updateProcessStep(msg, 'think', 'done', '已完成思考整理')
  }

  if (options.smartSearch) {
    msg.searching = true
    updateProcessStep(msg, 'search', 'active')
    maybeAutoScroll()
    await sleep(520)
    if (isStale()) return
    msg.searching = false
    msg.sources = answer.sources
    updateProcessStep(
      msg,
      'search',
      'done',
      answer.sources?.length ? `找到 ${answer.sources.length} 条参考来源` : '未找到可用来源'
    )
    maybeAutoScroll()
    await sleep(180)
  }

  updateProcessStep(msg, 'generate', 'active')
  msg.demo = true
  msg.searching = false
  if (summaryCard) msg.videoSummary = summaryCard
  for (const chunk of chunkText(answer.content, 3)) {
    if (isStale()) return
    msg.content += chunk
    maybeAutoScroll()
    await sleep(10)
  }

  msg.usage = buildEstimatedUsage(prompt, `${msg.reasoning || ''}\n${msg.content || ''}`)
  updateProcessStep(msg, 'generate', 'done', `输出约 ${formatTokenCount(msg.usage.completionTokens)} tokens`)
  msg.thinkingSeconds = Math.max(1, Math.round((Date.now() - startedAt) / 1000))
  markGenerationFinished(msg, controller)
}

const getRequestModel = (useDeepThink: boolean) => {
  const preset = activeProvider.value
  const model = settings.value.model.trim() || preset.model
  if (useDeepThink && model.includes('deepseek-chat')) {
    return model.replace('deepseek-chat', 'deepseek-reasoner')
  }
  return model
}

const runApiGeneration = async (
  conv: AiConversation,
  msg: AiMessage,
  prompt: string,
  options: { deepThink: boolean; smartSearch: boolean },
  controller: AbortController,
  seq: number,
  videoSummary?: SummaryDepthRequest
) => {
  const startedAt = Date.now()
  const model = getRequestModel(options.deepThink)
  msg.model = model
  if (videoSummary) {
    const meta = parseVideoMeta(videoSummary.url)
    msg.videoSummary = {
      url: meta.url,
      videoId: meta.videoId,
      title: meta.videoId ? `抖音视频 #${meta.videoId.slice(-6)}` : '抖音视频总结',
      author: '已识别视频链接',
      duration: '',
      coverGradient: 'linear-gradient(135deg, #fe2c55 0%, #ff8a5b 48%, #25f4ee 100%)',
      coverEmoji: '🎞️',
      keyPoints: [],
      chapters: [],
      conclusion: '',
      demo: false
    }
  }
  const baseUrl = (settings.value.baseUrl.trim() || activeProvider.value.baseUrl).replace(/\/+$/, '')
  const apiKey = settings.value.apiKey.trim()
  const history = conv.messages
    .filter((item) => item.id !== msg.id && !item.error && (item.content || '').trim())
    .slice(-12)
    .map((item) => {
      let content = item.content
      if (item.role === 'user' && item.attachments?.length) {
        content += `\n[附件：${item.attachments.map((att) => att.name).join('、')}]`
      }
      return { role: item.role, content }
    })

  const systemPrompt = [
    '你是 AI 抖音，一个融合抖音视频内容与全网信息的 AI 助手。',
    '回答要简洁、准确、结构清晰，优先使用中文；用户需要步骤时给出可执行清单。',
    '不要编造事实或不存在的来源。',
    options.smartSearch
      ? '当前开启了智能搜索：回答时优先从要点总结、实用建议和参考来源三个角度组织内容。'
      : '',
    videoSummary
      ? `用户希望你总结这个抖音视频链接：${videoSummary.url}。请按「一句话概括、核心要点、内容脉络、适合谁看」输出。无法读取真实视频画面或字幕时要明确说明，禁止编造视频细节。`
      : '',
    `当前日期：${new Date().toLocaleDateString('zh-CN')}。`
  ]
    .filter(Boolean)
    .join('\n')

  const requestHeaders: Record<string, string> = {
    'Content-Type': 'application/json'
  }
  if (apiKey) {
    requestHeaders.Authorization = `Bearer ${apiKey}`
  }

  let hasRealUsage = false
  updateProcessStep(msg, 'understand', 'done')
  updateProcessStep(msg, 'request', 'active', `正在连接 ${activeProvider.value.shortName}`)

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: requestHeaders,
      body: JSON.stringify({
        model,
        messages: [{ role: 'system', content: systemPrompt }, ...history],
        stream: true
      }),
      signal: controller.signal
    })

    if (!response.ok) {
      let detail = ''
      try {
        const data = await response.json()
        detail = data?.error?.message || ''
      } catch {
        // 响应体不是 JSON 时只使用状态码提示
      }
      throw new Error(detail || `请求失败（HTTP ${response.status}）`)
    }

    updateProcessStep(msg, 'request', 'done', `已连接 ${activeProvider.value.shortName}`)
    if (options.smartSearch) {
      updateProcessStep(msg, 'search', 'done', '已附加搜索上下文提示')
    }
    if (options.deepThink) {
      updateProcessStep(msg, 'think', 'active')
    } else {
      updateProcessStep(msg, 'generate', 'active')
    }

    if (!response.body) {
      const data = await response.json()
      const choice = data?.choices?.[0]?.message
      msg.reasoning = choice?.reasoning_content || ''
      msg.content = choice?.content || '没有收到有效回复，请稍后重试。'
      const responseUsage = extractUsageFromResponse(data?.usage)
      if (responseUsage) {
        msg.usage = responseUsage
        hasRealUsage = true
      }
      if (options.deepThink) {
        updateProcessStep(
          msg,
          'think',
          'done',
          msg.reasoning ? '已返回思考过程' : '模型未返回可见思考过程'
        )
      }
      updateProcessStep(msg, 'generate', 'active')
    } else {
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        if (seq !== generationSeq || controller.signal.aborted) return
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''
        for (const rawLine of lines) {
          const line = rawLine.trim()
          if (!line.startsWith('data:')) continue
          const payload = line.slice(5).trim()
          if (!payload || payload === '[DONE]') continue
          try {
            const json = JSON.parse(payload)
            const responseUsage = extractUsageFromResponse(json?.usage)
            if (responseUsage) {
              msg.usage = responseUsage
              hasRealUsage = true
            }
            const delta = json?.choices?.[0]?.delta
            if (!delta) continue
            if (delta.reasoning_content) {
              msg.reasoning = (msg.reasoning || '') + delta.reasoning_content
              maybeAutoScroll()
            }
            if (delta.content) {
              if (options.deepThink) {
                const thinkStep = msg.steps?.find((step) => step.id === 'think')
                if (thinkStep?.status === 'active') {
                  updateProcessStep(
                    msg,
                    'think',
                    'done',
                    msg.reasoning ? '已返回思考过程' : '模型未返回可见思考过程'
                  )
                }
              }
              const generateStep = msg.steps?.find((step) => step.id === 'generate')
              if (generateStep && generateStep.status !== 'active') {
                updateProcessStep(msg, 'generate', 'active')
              }
              msg.content += delta.content
              maybeAutoScroll()
            }
          } catch {
            // 忽略单个损坏的 SSE 片段
          }
        }
      }

      if (!msg.content && !msg.reasoning) {
        msg.content = '没有收到有效回复，请稍后重试。'
      }
    }

    if (options.deepThink) {
      const thinkStep = msg.steps?.find((step) => step.id === 'think')
      if (thinkStep && (thinkStep.status === 'active' || thinkStep.status === 'pending')) {
        updateProcessStep(
          msg,
          'think',
          'done',
          msg.reasoning ? '已返回思考过程' : '模型未返回可见思考过程'
        )
      }
    }
    const generateStep = msg.steps?.find((step) => step.id === 'generate')
    if (generateStep && generateStep.status === 'pending') {
      updateProcessStep(msg, 'generate', 'active')
    }
    if (!hasRealUsage) {
      const promptText = [systemPrompt, ...history.map((item) => item.content)].join('\n')
      msg.usage = buildEstimatedUsage(promptText, `${msg.reasoning || ''}\n${msg.content || ''}`)
    }
    updateProcessStep(
      msg,
      'generate',
      'done',
      `输出${hasRealUsage ? '' : '约 '}${formatTokenCount(msg.usage?.completionTokens || 0)} tokens`
    )

    msg.thinkingSeconds = Math.max(1, Math.round((Date.now() - startedAt) / 1000))
    msg.demo = false
    markGenerationFinished(msg, controller)
  } catch (error) {
    if (controller.signal.aborted || seq !== generationSeq || (error instanceof Error && error.name === 'AbortError')) {
      if (msg.pending) {
        msg.pending = false
        if (!msg.content && !msg.reasoning) msg.content = '已停止生成。'
      }
      if (msg.steps) {
        for (const step of msg.steps) {
          if (step.status === 'active') {
            step.status = 'done'
            step.detail = '已停止生成'
          }
        }
        msg.processOpen = false
      }
      msg.reasoningOpen = false
      return
    }
    const message = error instanceof Error ? error.message : '网络异常'
    failActiveSteps(msg, message.length > 36 ? `${message.slice(0, 36)}…` : message)
    msg.error = `请求失败：${message}。可以在设置中检查 API Key、Base URL，或清空 API Key 改用本地演示模式。`
    msg.pending = false
    msg.reasoningOpen = false
  } finally {
    if (seq === generationSeq) {
      if (streamingMessage === msg) streamingMessage = null
      if (abortController === controller) abortController = null
      nextTick(() => scrollToBottom(true))
    }
  }
}

const startGeneration = (
  conv: AiConversation,
  msg: AiMessage,
  prompt: string,
  options: { deepThink: boolean; smartSearch: boolean },
  controller: AbortController,
  seq: number,
  videoSummary?: SummaryDepthRequest
) => {
  streamingMessage = msg
  createProcessSteps(msg, options, videoSummary)
  const run = hasConfiguredKey.value
    ? runApiGeneration(conv, msg, prompt, options, controller, seq, videoSummary)
    : runDemoGeneration(msg, prompt, options, controller, seq, videoSummary)
  run
    .catch(() => {
      if (seq === generationSeq) {
        failActiveSteps(msg, '生成异常')
        msg.error = '生成过程出现异常，请稍后重试。'
        msg.pending = false
        msg.reasoningOpen = false
      }
    })
    .finally(() => {
      if (seq === generationSeq) {
        if (streamingMessage === msg && msg.pending) {
          msg.pending = false
          completePendingSteps(msg)
        }
        if (streamingMessage === msg) streamingMessage = null
        if (abortController === controller) abortController = null
        nextTick(() => scrollToBottom(true))
      }
    })
}

const sendMessage = async (
  preset?: string,
  meta?: { videoUrl?: string; depth?: SummaryDepth; title?: string }
) => {
  if (isGenerating.value) return
  const text = (preset ?? draft.value).trim()
  const videoUrl = meta?.videoUrl?.trim()
  if (!text && attachments.value.length === 0 && !videoUrl) return
  const messageContent = text || (videoUrl ? `请总结这个视频：\n${videoUrl}` : '请帮我看看这些附件。')

  let conv = activeConversation.value
  if (!conv) {
    conv = {
      id: createId('conv'),
      title: meta?.title || makeTitle(messageContent),
      messages: [],
      createdAt: Date.now(),
      updatedAt: Date.now()
    }
    conversations.value.unshift(conv)
    activeId.value = conv.id
  }

  const now = Date.now()
  const userMessage: AiMessage = {
    id: createId('msg'),
    role: 'user',
    content: messageContent,
    attachments: attachments.value.map((att) => ({ ...att })),
    videoUrl: videoUrl || undefined,
    videoDepth: videoUrl ? meta?.depth || 'brief' : undefined,
    createdAt: now
  }
  conv.messages.push(userMessage)
  if (conv.messages.length === 1) conv.title = meta?.title || makeTitle(userMessage.content)
  conv.updatedAt = now

  const options = {
    deepThink: deepThink.value,
    smartSearch: true
  }
  const assistantMessage = reactive<AiMessage>({
    id: createId('msg'),
    role: 'assistant',
    content: '',
    reasoning: '',
    reasoningOpen: true,
    deepThink: options.deepThink,
    smartSearch: options.smartSearch,
    pending: true,
    demo: !hasConfiguredKey.value,
    createdAt: now
  })
  conv.messages.push(assistantMessage)

  const promptForGeneration = userMessage.content
  const videoRequest = videoUrl ? { url: videoUrl, depth: meta?.depth || 'brief' } : undefined
  draft.value = ''
  attachments.value = []
  nextTick(resizeTextarea)
  autoScroll.value = true
  nextTick(() => scrollToBottom(false))

  const controller = new AbortController()
  abortController = controller
  const seq = ++generationSeq
  startGeneration(conv, assistantMessage, promptForGeneration, options, controller, seq, videoRequest)
}

const regenerateMessage = async (target: AiMessage) => {
  if (isGenerating.value) return
  const conv = activeConversation.value
  if (!conv) return
  const lastMessage = conv.messages[conv.messages.length - 1]
  if (lastMessage?.id !== target.id) return

  let userMessage: AiMessage | undefined
  for (let i = conv.messages.length - 2; i >= 0; i--) {
    if (conv.messages[i].role === 'user') {
      userMessage = conv.messages[i]
      break
    }
  }
  if (!userMessage) return

  conv.messages.splice(conv.messages.length - 1, 1)
  conv.updatedAt = Date.now()
  const options = {
    deepThink: Boolean(target.deepThink),
    smartSearch: Boolean(target.smartSearch)
  }
  const assistantMessage = reactive<AiMessage>({
    id: createId('msg'),
    role: 'assistant',
    content: '',
    reasoning: '',
    reasoningOpen: true,
    deepThink: options.deepThink,
    smartSearch: options.smartSearch,
    pending: true,
    demo: !hasConfiguredKey.value,
    createdAt: Date.now()
  })
  conv.messages.push(assistantMessage)
  autoScroll.value = true
  await nextTick()
  scrollToBottom(false)

  const controller = new AbortController()
  abortController = controller
  const seq = ++generationSeq
  const videoRequest = userMessage.videoUrl
    ? { url: userMessage.videoUrl, depth: userMessage.videoDepth || 'brief' }
    : undefined
  startGeneration(conv, assistantMessage, userMessage.content, options, controller, seq, videoRequest)
}

const openSummaryModal = (prefill?: string) => {
  summaryInput.value = prefill ?? (draftVideoLink.value ? draft.value : '')
  summaryError.value = ''
  summaryDepth.value = 'brief'
  summaryModalOpen.value = true
}

const closeSummaryModal = () => {
  summaryModalOpen.value = false
  summaryError.value = ''
}

const handleSuggestionClick = (suggestion: SuggestionItem) => {
  if (suggestion.action === 'video-summary') {
    openSummaryModal()
    return
  }
  sendMessage(suggestion.prompt)
}

const submitVideoSummary = () => {
  const raw = summaryInput.value.trim()
  const url = extractFirstUrl(raw) || (() => {
    const bare = raw.match(/(?:www\.)?(?:v\.)?douyin\.com\/[^\s]+/i)
    return bare ? (bare[0].startsWith('http') ? bare[0] : `https://${bare[0]}`) : ''
  })()
  if (!url) {
    summaryError.value = '请输入包含视频链接的内容，例如 https://v.douyin.com/xxxx/'
    return
  }
  const meta = parseVideoMeta(url)
  const depth = summaryDepth.value
  const title = `视频总结 · ${meta.videoId ? `#${meta.videoId.slice(-6)}` : '抖音视频'}`
  summaryModalOpen.value = false
  summaryError.value = ''
  summaryInput.value = ''
  sendMessage(`请总结这个视频：\n${url}`, { videoUrl: url, depth, title })
}

const searchVideoSummary = (summary: AiVideoSummary) => {
  const keyword = summary.videoId ? `抖音视频 ${summary.videoId}` : '抖音热门视频'
  const resolved = router.resolve({ name: 'search', params: { keyword } })
  window.open(resolved.href, '_blank', 'noopener')
}

const stopSpeaking = () => {
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
  } catch {
    // 忽略浏览器语音合成异常
  }
  speakingMessageId.value = null
}

const toggleSpeak = (msg: AiMessage) => {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    showToast('当前浏览器暂不支持语音朗读')
    return
  }
  if (speakingMessageId.value === msg.id) {
    stopSpeaking()
    return
  }
  stopSpeaking()
  const plain = msg.content
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#>*`_~|\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!plain) return
  try {
    const utterance = new SpeechSynthesisUtterance(plain.slice(0, 4000))
    utterance.lang = 'zh-CN'
    utterance.rate = 1.05
    utterance.onend = () => {
      if (speakingMessageId.value === msg.id) speakingMessageId.value = null
    }
    utterance.onerror = () => {
      if (speakingMessageId.value === msg.id) speakingMessageId.value = null
    }
    speakingMessageId.value = msg.id
    window.speechSynthesis.speak(utterance)
  } catch {
    speakingMessageId.value = null
    showToast('语音朗读启动失败')
  }
}

const exportCurrentConversation = () => {
  const conv = activeConversation.value
  if (!conv) return
  try {
    const lines: string[] = [`# ${conv.title}`, '', `导出时间：${new Date().toLocaleString('zh-CN')}`, '']
    for (const msg of conv.messages) {
      if (msg.role === 'user') {
        lines.push('## 我', '', msg.content, '')
      } else {
        lines.push('## AI抖音', '')
        if (msg.reasoning && msg.deepThink) {
          lines.push('> 思考过程：', '', msg.reasoning, '')
        }
        lines.push(msg.content || '（暂无内容）', '')
        if (msg.sources?.length) {
          lines.push('### 参考来源')
          for (const source of msg.sources) {
            lines.push(`- ${source.title}（${source.site}）`)
          }
          lines.push('')
        }
      }
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    const safeName = conv.title.replace(/[\\/:*?"<>|]/g, '_').slice(0, 30) || 'ai-douyin-chat'
    link.download = `${safeName}.md`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    showToast('当前对话已导出为 Markdown')
  } catch {
    showToast('导出失败，请稍后重试')
  }
}

const copyMessage = async (msg: AiMessage) => {
  try {
    await navigator.clipboard.writeText(msg.content)
    showToast('已复制回答')
  } catch {
    showToast('复制失败，请手动选择文本')
  }
}

const copyUserMessage = async (msg: AiMessage) => {
  try {
    await navigator.clipboard.writeText(msg.content)
    showToast('已复制提问')
  } catch {
    showToast('复制失败，请手动选择文本')
  }
}

const openSource = (source: AiSource) => {
  const keyword = source.query || source.title
  const resolved = router.resolve({ name: 'search', params: { keyword } })
  window.open(resolved.href, '_blank', 'noopener')
}

const canRegenerate = (msg: AiMessage) => {
  return !isGenerating.value && messages.value[messages.value.length - 1]?.id === msg.id
}

const exportConversations = () => {
  try {
    const payload = {
      app: 'AI抖音',
      version: 1,
      exportedAt: new Date().toISOString(),
      conversations: conversations.value
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    const date = new Date()
    const stamp = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(
      date.getDate()
    ).padStart(2, '0')}`
    link.href = url
    link.download = `ai-douyin-chats-${stamp}.json`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    showToast('历史对话已导出')
  } catch {
    showToast('导出失败，请稍后重试')
  }
}

const triggerImport = () => {
  importInputRef.value?.click()
}

const handleImportFile = async (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  try {
    const text = await file.text()
    const parsed = JSON.parse(text)
    const rawConversations = Array.isArray(parsed) ? parsed : parsed?.conversations
    if (!Array.isArray(rawConversations)) throw new Error('invalid')
    const imported = rawConversations
      .filter((item: unknown): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
      .map((item: Record<string, unknown>) => {
        const rawMessages = Array.isArray(item.messages) ? item.messages : []
        const msgs: AiMessage[] = rawMessages
          .filter((msg: unknown): msg is Record<string, unknown> => Boolean(msg) && typeof msg === 'object')
          .map((msg: Record<string, unknown>): AiMessage => ({
            id: typeof msg.id === 'string' ? msg.id : createId('msg'),
            role: msg.role === 'user' ? 'user' : 'assistant',
            content: typeof msg.content === 'string' ? msg.content : '',
            reasoning: typeof msg.reasoning === 'string' ? msg.reasoning : undefined,
            reasoningOpen: false,
            thinkingSeconds: typeof msg.thinkingSeconds === 'number' ? msg.thinkingSeconds : undefined,
            deepThink: Boolean(msg.deepThink),
            smartSearch: Boolean(msg.smartSearch),
            sources: normalizeSources(msg.sources),
            attachments: normalizeAttachments(msg.attachments),
            demo: Boolean(msg.demo),
            model: typeof msg.model === 'string' ? msg.model : undefined,
            videoSummary: normalizeVideoSummary(msg.videoSummary),
            videoUrl: typeof msg.videoUrl === 'string' ? msg.videoUrl : undefined,
            videoDepth: msg.videoDepth === 'detailed' ? 'detailed' : msg.videoDepth === 'brief' ? 'brief' : undefined,
            createdAt: typeof msg.createdAt === 'number' ? msg.createdAt : Date.now()
          }))
        const createdAt = typeof item.createdAt === 'number' ? item.createdAt : Date.now()
        return {
          id: typeof item.id === 'string' ? item.id : createId('conv'),
          title: typeof item.title === 'string' && item.title.trim() ? item.title : '新对话',
          messages: msgs,
          createdAt,
          updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : createdAt
        }
      })
      .filter((conv: AiConversation) => conv.messages.length > 0)
      .slice(0, 80)

    if (!imported.length) throw new Error('empty')
    stopGeneration()
    conversations.value = imported
    activeId.value = imported[0].id
    confirmDeleteAll.value = false
    showToast(`已导入 ${imported.length} 个对话`)
  } catch {
    showToast('导入失败，请选择本应用导出的 JSON 文件')
  }
}

const handleGlobalKeydown = (event: KeyboardEvent) => {
  if (event.key !== 'Escape') return
  if (settingsOpen.value) {
    closeSettings()
  } else if (summaryModalOpen.value) {
    closeSummaryModal()
  } else if (mobileSidebarOpen.value) {
    mobileSidebarOpen.value = false
  } else if (renamingId.value) {
    cancelRename()
  }
}

const handleResize = () => {
  isMobile.value = window.innerWidth <= 900
  if (!isMobile.value) mobileSidebarOpen.value = false
}

const formatMessageTime = (timestamp: number) => {
  const date = new Date(timestamp)
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}

onMounted(() => {
  handleResize()
  window.addEventListener('resize', handleResize)
  window.addEventListener('keydown', handleGlobalKeydown)
  window.addEventListener('beforeunload', persistState)
  if (!isHome.value) {
    nextTick(() => scrollToBottom(false))
  }
})

onBeforeUnmount(() => {
  if (persistTimer) clearTimeout(persistTimer)
  if (toastTimer) clearTimeout(toastTimer)
  persistState()
  stopGeneration()
  stopSpeaking()
  recognition?.abort?.()
  window.removeEventListener('resize', handleResize)
  window.removeEventListener('keydown', handleGlobalKeydown)
  window.removeEventListener('beforeunload', persistState)
})
</script>

<template>
  <div class="ai-page" :class="{ 'show-full-ui': showFullUi }">
    <aside
      class="ai-sidebar"
      :class="{
        collapsed: sidebarCollapsed && !isMobile,
        'mobile-open': mobileSidebarOpen
      }"
    >
      <div class="sidebar-top">
        <button class="sidebar-brand" type="button" title="AI抖音 · 会思考的抖音" @click="newChat">
          <AiBrandMark :size="24" />
          <span class="sidebar-app-name">AI抖音</span>
        </button>
        <button class="icon-btn sidebar-collapse" type="button" aria-label="收起边栏" @click="toggleSidebar">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <path d="M9 4v16" />
          </svg>
        </button>
      </div>

      <button class="new-chat-btn" type="button" @click="newChat">
        <span class="new-chat-icon">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 8v8M8 12h8" />
          </svg>
        </span>
        <span>开启新对话</span>
      </button>

      <div class="sidebar-list-wrap">
        <div v-if="!conversations.length" class="sidebar-empty">
          <p>还没有对话</p>
          <span>问点什么，开始第一次对话</span>
        </div>
        <div v-else class="sidebar-list">
          <section v-for="group in groupedConversations" :key="group.label" class="sidebar-section">
            <div class="section-label">{{ group.label }}</div>
            <div
              v-for="conv in group.items"
              :key="conv.id"
              class="session-item"
              :class="{ active: conv.id === activeId }"
              @click="selectConversation(conv.id)"
            >
              <template v-if="renamingId === conv.id">
                <input
                  id="ai-rename-input"
                  ref="renameInputRef"
                  v-model="renamingTitle"
                  class="rename-input"
                  maxlength="60"
                  @click.stop
                  @keydown.enter.prevent="commitRename"
                  @keydown.esc.prevent="cancelRename"
                  @blur="commitRename"
                />
              </template>
              <template v-else>
                <span class="session-title" :title="conv.title" @dblclick.stop="startRename(conv)">
                  {{ conv.title }}
                </span>
                <div class="session-actions" @click.stop>
                  <button class="mini-icon-btn" type="button" title="重命名" aria-label="重命名" @click.stop="startRename(conv)">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M12 20h9" />
                      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                    </svg>
                  </button>
                  <button class="mini-icon-btn danger" type="button" title="删除对话" aria-label="删除对话" @click.stop="deleteConversation(conv.id)">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M3 6h18" />
                      <path d="M8 6V4h8v2" />
                      <path d="M19 6l-1 14H6L5 6" />
                      <path d="M10 11v5M14 11v5" />
                    </svg>
                  </button>
                </div>
              </template>
            </div>
          </section>
        </div>
      </div>

      <div class="sidebar-bottom">
        <button class="settings-btn" type="button" @click="openSettings('general')">
          <span class="settings-icon">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
            </svg>
          </span>
          <span class="settings-text">设置</span>
          <span class="sidebar-mode-dot" :class="{ online: hasConfiguredKey }"></span>
        </button>
      </div>
    </aside>

    <div v-if="mobileSidebarOpen" class="sidebar-mask" @click="mobileSidebarOpen = false"></div>

    <main class="ai-main" :class="{ 'is-home': isHome }">
      <div class="main-decor" aria-hidden="true"></div>

      <button v-if="!isHome" class="ai-float-new" type="button" title="新对话" @click="newChat">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 5v14M5 12h14" />
        </svg>
        <span>新对话</span>
      </button>
      <button class="ai-float-settings" type="button" title="设置" aria-label="设置" @click="openSettings('general')">
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
        </svg>
      </button>

      <header class="ai-topbar">
        <div class="topbar-left">
          <button
            v-if="sidebarCollapsed || isMobile"
            class="icon-btn topbar-sidebar-btn"
            type="button"
            :aria-label="mobileSidebarOpen ? '关闭边栏' : '展开边栏'"
            @click="toggleSidebar"
          >
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <path d="M9 4v16" />
            </svg>
          </button>
          <div v-if="sidebarCollapsed || isMobile" class="topbar-brand">
            <AiBrandMark :size="20" />
            <span>AI抖音</span>
          </div>
          <div v-if="!isHome" class="conversation-title" :title="activeConversation?.title">
            {{ activeConversation?.title }}
          </div>
        </div>

        <div class="topbar-right">
          <button
            v-if="!isHome"
            class="icon-btn topbar-action-btn"
            type="button"
            title="导出当前对话为 Markdown"
            aria-label="导出当前对话"
            @click="exportCurrentConversation"
          >
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 3v12" />
              <path d="m7 10 5 5 5-5" />
              <path d="M5 21h14" />
            </svg>
          </button>
          <button
            class="icon-btn topbar-action-btn"
            type="button"
            :title="theme === 'dark' ? '切换到浅色模式' : '切换到深色模式'"
            :aria-label="theme === 'dark' ? '切换到浅色模式' : '切换到深色模式'"
            @click="toggleTheme"
          >
            <svg v-if="theme === 'dark'" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.66 6.34l1.41-1.41" />
            </svg>
            <svg v-else viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
            </svg>
          </button>
          <div
            v-if="activeConversationUsage"
            class="topbar-usage"
            :title="`输入 ${activeConversationUsage.promptTokens} tokens · 输出 ${activeConversationUsage.completionTokens} tokens`"
          >
            <span class="topbar-usage-dot"></span>
            <span>本会话 {{ formatTokenCount(activeConversationUsage.totalTokens) }} tokens</span>
            <span v-if="activeConversationUsage.estimated" class="usage-tag">估算</span>
          </div>
          <button class="mode-chip" type="button" title="打开设置" @click="openSettings('general')">
            <span class="status-dot" :class="{ online: hasConfiguredKey }"></span>
            <span>{{ connectionLabel }}</span>
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
        </div>
      </header>

      <div class="ai-workspace" :class="{ home: isHome }">
        <template v-if="isHome">
          <div class="ai-home-head">
            <h1 class="ai-home-title">你好，欢迎使用AI抖音</h1>
          </div>
        </template>

        <template v-else>
          <div ref="scrollRef" class="message-scroll" @scroll.passive="handleMessageScroll">
            <div class="message-column">
              <template v-for="msg in messages" :key="msg.id">
                <div v-if="msg.role === 'user'" class="user-message">
                  <div v-if="msg.attachments?.length" class="message-attachments">
                    <div v-for="att in msg.attachments" :key="att.id" class="message-attachment-chip">
                      <span class="attachment-chip-icon">{{ att.preview ? '🖼️' : '📄' }}</span>
                      <span class="attachment-chip-name">{{ att.name }}</span>
                    </div>
                  </div>
                  <div class="user-bubble">{{ msg.content }}</div>
                  <div class="user-message-bottom">
                    <div
                      v-if="msg.content"
                      class="user-message-actions"
                      :class="{ alwaysShow: msg.id === messages[messages.length - 1]?.id }"
                    >
                      <button class="message-action-btn" type="button" title="复制提问" aria-label="复制提问" @click="copyUserMessage(msg)">
                        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                          <rect x="9" y="9" width="11" height="11" rx="2" />
                          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                        </svg>
                      </button>
                    </div>
                    <div class="message-time">{{ formatMessageTime(msg.createdAt) }}</div>
                  </div>
                </div>

                <div v-else class="assistant-message">
                  <div class="assistant-main">
                    <div v-if="msg.videoSummary" class="video-summary-card">
                      <div class="video-cover" :style="{ background: msg.videoSummary.coverGradient }">
                        <span class="video-cover-emoji">{{ msg.videoSummary.coverEmoji }}</span>
                        <span class="video-cover-play">
                          <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor">
                            <path d="M8 5v14l11-7Z" />
                          </svg>
                        </span>
                        <span v-if="msg.videoSummary.duration" class="video-cover-duration">{{ msg.videoSummary.duration }}</span>
                        <span class="video-cover-badge">{{ msg.videoSummary.demo ? '演示预览' : '视频链接' }}</span>
                      </div>
                      <div class="video-summary-body">
                        <div class="video-summary-head">
                          <div class="video-summary-title">{{ msg.videoSummary.title }}</div>
                          <span v-if="msg.videoSummary.demo" class="meta-badge demo">演示模式</span>
                        </div>
                        <div class="video-summary-meta">
                          <span>{{ msg.videoSummary.author }}</span>
                          <span v-if="msg.videoSummary.videoId">视频 ID {{ msg.videoSummary.videoId }}</span>
                        </div>
                        <div v-if="msg.videoSummary.keyPoints.length" class="video-summary-section">
                          <div class="video-summary-label">核心要点</div>
                          <ul class="video-summary-points">
                            <li v-for="(point, pointIndex) in msg.videoSummary.keyPoints" :key="pointIndex">{{ point }}</li>
                          </ul>
                        </div>
                        <div v-if="msg.videoSummary.chapters.length" class="video-summary-section">
                          <div class="video-summary-label">内容脉络</div>
                          <div class="video-chapters">
                            <div v-for="(chapter, chapterIndex) in msg.videoSummary.chapters" :key="chapterIndex" class="video-chapter">
                              <span class="chapter-time">{{ chapter.time }}</span>
                              <span class="chapter-title">{{ chapter.title }}</span>
                            </div>
                          </div>
                        </div>
                        <div class="video-summary-actions">
                          <a class="video-summary-link" :href="msg.videoSummary.url" target="_blank" rel="noopener">打开视频链接</a>
                          <button class="video-summary-btn" type="button" @click="searchVideoSummary(msg.videoSummary)">搜相关视频</button>
                        </div>
                      </div>
                    </div>

                    <template v-if="showFullUi">
                      <div v-if="msg.steps?.length" class="process-panel">
                        <button
                          class="process-header"
                          type="button"
                          :aria-expanded="Boolean(msg.processOpen)"
                          @click="msg.processOpen = !msg.processOpen"
                        >
                          <span class="process-header-icon" :class="{ error: msg.error, running: msg.pending }">
                            <span v-if="msg.pending" class="process-spinner"></span>
                            <svg v-else-if="msg.error" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                              <circle cx="12" cy="12" r="9" />
                              <path d="M12 8v5M12 16h.01" />
                            </svg>
                            <svg v-else viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                              <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />
                            </svg>
                          </span>
                          <span class="process-header-main">
                            <span class="process-title" :class="{ running: msg.pending }">
                              {{ msg.pending ? getActiveStepLabel(msg) || '正在执行' : msg.error ? '执行过程（已中断）' : '执行过程' }}
                            </span>
                            <span class="process-subtitle">
                              <template v-if="msg.pending">正在执行 · 已完成 {{ getCompletedStepCount(msg) }} / {{ msg.steps.length }} 步</template>
                              <template v-else-if="msg.error">展开查看中断前的步骤</template>
                              <template v-else>已完成 {{ getCompletedStepCount(msg) }} 步<template v-if="msg.thinkingSeconds"> · 用时 {{ msg.thinkingSeconds }} 秒</template></template>
                            </span>
                          </span>
                          <svg class="process-chevron" :class="{ open: msg.processOpen }" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                            <path d="m6 9 6 6 6-6" />
                          </svg>
                        </button>
                        <div v-show="msg.processOpen" class="process-body">
                          <div v-for="step in msg.steps" :key="step.id" class="process-step" :class="step.status">
                            <span class="process-step-icon">
                              <span v-if="step.status === 'active'" class="process-spinner small"></span>
                              <svg v-else-if="step.status === 'done'" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                                <path d="m5 12.5 4.3 4.3L19 7" />
                              </svg>
                              <svg v-else-if="step.status === 'error'" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M18 6 6 18M6 6l12 12" />
                              </svg>
                              <span v-else class="process-step-dot"></span>
                            </span>
                            <div class="process-step-content">
                              <div class="process-step-label">{{ step.label }}</div>
                              <div v-if="step.detail" class="process-step-detail">{{ step.detail }}</div>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div v-if="msg.deepThink && (msg.reasoning || msg.pending)" class="reasoning-block">
                        <button
                          class="reasoning-toggle"
                          type="button"
                          :aria-expanded="Boolean(msg.reasoningOpen)"
                          @click="msg.reasoningOpen = !msg.reasoningOpen"
                        >
                          <span class="reasoning-icon" :class="{ spinning: msg.pending && !msg.content }">
                            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                              <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />
                            </svg>
                          </span>
                          <span v-if="msg.pending && !msg.reasoning">正在深度思考…</span>
                          <span v-else-if="msg.pending">深度思考中…</span>
                          <span v-else>已深度思考（用时 {{ msg.thinkingSeconds || 1 }} 秒）</span>
                          <svg class="reasoning-chevron" :class="{ open: msg.reasoningOpen }" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                            <path d="m6 9 6 6 6-6" />
                          </svg>
                        </button>
                        <div v-show="msg.reasoningOpen" class="reasoning-body markdown-body reasoning-markdown" v-html="renderAiMarkdown(msg.reasoning || '正在整理思考过程…')"></div>
                      </div>
                    </template>

                    <div v-if="msg.content" class="answer-body">
                      <div class="markdown-body" v-html="renderAiMarkdown(msg.content)"></div>
                      <span v-if="msg.pending" class="streaming-caret"></span>
                    </div>

                    <div v-else-if="msg.pending" class="waiting-dots" aria-label="正在生成">
                      <span></span><span></span><span></span>
                    </div>

                    <div v-if="msg.error" class="assistant-error">
                      <span>{{ msg.error }}</span>
                      <button v-if="canRegenerate(msg)" class="inline-action-btn" type="button" @click="regenerateMessage(msg)">重试</button>
                    </div>

                    <div v-if="msg.sources?.length" class="sources-section">
                      <div class="sources-heading">相关视频</div>
                      <div class="source-grid">
                        <button v-for="source in msg.sources" :key="source.id" class="source-card" type="button" @click="openSource(source)">
                          <div class="source-thumb" :style="{ background: source.gradient }">
                            <span class="source-emoji">{{ source.emoji }}</span>
                            <span v-if="source.kind === 'video'" class="source-play">
                              <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor">
                                <path d="M8 5v14l11-7Z" />
                              </svg>
                            </span>
                            <span v-if="source.duration" class="source-duration">{{ source.duration }}</span>
                            <span v-else class="source-kind">{{ source.kind === 'note' ? '图文' : '文章' }}</span>
                          </div>
                          <div class="source-info">
                            <div class="source-title">{{ source.title }}</div>
                            <div class="source-meta">
                              <span class="source-site">{{ source.site }}</span>
                              <span class="source-excerpt">{{ source.excerpt }}</span>
                            </div>
                          </div>
                        </button>
                      </div>
                    </div>

                    <div v-if="!msg.pending || showFullUi" class="message-bottom">
                      <div
                        v-if="!msg.pending"
                        class="message-actions"
                        :class="{ alwaysShow: msg.id === messages[messages.length - 1]?.id }"
                      >
                        <button v-if="msg.content" class="message-action-btn" type="button" title="复制回答" aria-label="复制回答" @click="copyMessage(msg)">
                          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                            <rect x="9" y="9" width="11" height="11" rx="2" />
                            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                          </svg>
                        </button>
                        <button
                          v-if="msg.content"
                          class="message-action-btn"
                          :class="{ speaking: speakingMessageId === msg.id }"
                          type="button"
                          :title="speakingMessageId === msg.id ? '停止朗读' : '朗读回答'"
                          :aria-label="speakingMessageId === msg.id ? '停止朗读' : '朗读回答'"
                          @click="toggleSpeak(msg)"
                        >
                          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M11 5 6 9H3v6h3l5 4V5Z" />
                            <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
                          </svg>
                        </button>
                        <button v-if="canRegenerate(msg)" class="message-action-btn" type="button" title="重新生成" aria-label="重新生成" @click="regenerateMessage(msg)">
                          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                            <path d="M21 3v6h-6" />
                          </svg>
                        </button>
                      </div>

                      <div v-if="showFullUi && (msg.pending || msg.usage || msg.thinkingSeconds || msg.demo || msg.model)" class="message-usage">
                        <template v-if="msg.pending">
                          <span class="usage-live"><span class="usage-live-dot"></span>生成中</span>
                          <span>已输出约 {{ formatTokenCount(estimateTokens((msg.reasoning || '') + (msg.content || ''))) }} tokens</span>
                        </template>
                        <template v-else-if="msg.usage">
                          <span>输入 {{ formatTokenCount(msg.usage.promptTokens) }} tokens</span>
                          <span>输出 {{ formatTokenCount(msg.usage.completionTokens) }} tokens</span>
                          <span class="usage-total">总计 {{ formatTokenCount(msg.usage.totalTokens) }} tokens</span>
                          <span v-if="msg.usage.estimated" class="usage-tag">估算</span>
                        </template>
                        <span v-if="!msg.pending && msg.thinkingSeconds">用时 {{ msg.thinkingSeconds }} 秒</span>
                        <span v-if="msg.demo" class="usage-badge demo">演示模式</span>
                        <span v-else-if="msg.model" class="usage-badge">{{ msg.model }}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </template>
              <div class="message-bottom-anchor"></div>
            </div>
          </div>

          <button
            v-if="showScrollToBottom"
            class="scroll-bottom-btn"
            type="button"
            aria-label="滚动到底部"
            @click="scrollToBottom(true)"
          >
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 5v14M19 12l-7 7-7-7" />
            </svg>
          </button>
        </template>

        <div class="composer-dock" :class="{ home: isHome }">
          <div
            class="composer-wrap"
            :class="{ home: isHome, dragging: isDragging }"
            @click="focusComposer"
            @dragover.prevent="isDragging = true"
            @dragleave.prevent="isDragging = false"
            @drop.prevent="handleDrop"
          >
            <div v-if="draftVideoLink" class="link-detected" @click.stop>
              <span class="link-detected-icon">🔗</span>
              <span class="link-detected-text">检测到抖音视频链接，可一键生成视频总结</span>
              <button class="link-detected-btn" type="button" @click.stop="openSummaryModal(draft)">立即总结</button>
            </div>

            <div v-if="attachments.length" class="composer-attachments" @click.stop>
              <div v-for="att in attachments" :key="att.id" class="composer-attachment" :title="att.name">
                <img v-if="att.preview" :src="att.preview" :alt="att.name" />
                <div v-else class="attachment-fallback">
                  <span>📄</span>
                  <small>{{ formatFileSize(att.size) }}</small>
                </div>
                <button class="attachment-remove" type="button" aria-label="移除附件" @click.stop="removeAttachment(att.id)">
                  <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
                    <path d="M18 6 6 18M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            <div class="composer-textarea-wrap">
              <textarea
                ref="textareaRef"
                v-model="draft"
                class="composer-textarea"
                :placeholder="composerPlaceholder"
                rows="2"
                @keydown="handleKeydown"
                @input="resizeTextarea"
              ></textarea>
            </div>

            <div class="composer-toolbar">
              <div class="composer-tools-left">
                <button
                  class="toggle-btn summary-tool-btn"
                  type="button"
                  title="视频总结：粘贴抖音链接，提炼核心要点"
                  @click.stop="openSummaryModal()"
                >
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="3" y="5" width="18" height="14" rx="3" />
                    <path d="m10 9 5 3-5 3V9Z" />
                  </svg>
                  <span>视频总结</span>
                </button>
                <button
                  class="toggle-btn deep-think-btn"
                  :class="{ active: deepThink }"
                  type="button"
                  :aria-pressed="deepThink"
                  title="深度思考"
                  @click.stop="deepThink = !deepThink"
                >
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />
                  </svg>
                  <span>深度思考</span>
                </button>
                <button
                  class="toggle-btn smart-search-btn"
                  :class="{ active: smartSearch }"
                  type="button"
                  :aria-pressed="smartSearch"
                  title="智能搜索"
                  @click.stop="smartSearch = !smartSearch"
                >
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" />
                  </svg>
                  <span>智能搜索</span>
                </button>
              </div>

              <div class="composer-tools-right">
                <button
                  class="composer-icon-btn voice-tool-btn"
                  :class="{ listening: isListening }"
                  type="button"
                  title="语音输入"
                  aria-label="语音输入"
                  @click.stop="toggleVoice"
                >
                  <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="9" y="3" width="6" height="11" rx="3" />
                    <path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8" />
                  </svg>
                </button>
                <button class="composer-icon-btn image-upload-btn" type="button" title="上传图片" aria-label="上传图片" @click.stop="openFilePicker">
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="3" y="4" width="18" height="16" rx="3" />
                    <circle cx="8.5" cy="9.5" r="1.5" />
                    <path d="m21 15-4.5-4.5L7 20" />
                  </svg>
                </button>
                <button
                  v-if="!isGenerating"
                  class="send-btn"
                  type="button"
                  :disabled="!canSend"
                  aria-label="发送"
                  @click.stop="sendMessage()"
                >
                  <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M12 19V5M5 12l7-7 7 7" />
                  </svg>
                </button>
                <button v-else class="send-btn stop" type="button" aria-label="停止生成" @click.stop="stopGeneration">
                  <span class="stop-square"></span>
                </button>
              </div>
            </div>

            <input ref="fileInputRef" type="file" multiple hidden @change="onFileChange" />

            <div v-if="isDragging" class="drag-mask">松开即可添加图片或文件</div>
          </div>
          <p class="caveat">AI 生成内容仅供参考，请核实重要信息 · 提问内容会发送给你配置的 AI 服务</p>
        </div>

        <div v-if="isHome" class="suggestions">
          <button
            v-for="suggestion in suggestions"
            :key="suggestion.title"
            class="suggestion-card"
            type="button"
            @click="handleSuggestionClick(suggestion)"
          >
            <span class="suggestion-label">{{ suggestion.label }}</span>
            <span class="suggestion-title">
              <span class="suggestion-emoji">{{ suggestion.icon }}</span>
              <span>{{ suggestion.title }}</span>
            </span>
          </button>
        </div>
      </div>
    </main>

    <Modal :open="settingsOpen" @close="closeSettings">
      <div class="ai-settings-card" @click.stop>
        <div class="settings-header">
          <div class="settings-title">设置</div>
          <button class="icon-btn settings-close" type="button" aria-label="关闭设置" @click="closeSettings">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div class="settings-body">
          <nav class="settings-nav">
            <button
              class="settings-nav-item"
              :class="{ active: settingsTab === 'general' }"
              type="button"
              @click="settingsTab = 'general'"
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
              </svg>
              <span>通用设置</span>
            </button>
            <button
              class="settings-nav-item"
              :class="{ active: settingsTab === 'data' }"
              type="button"
              @click="settingsTab = 'data'"
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <ellipse cx="12" cy="5" rx="8" ry="3" />
                <path d="M4 5v6c0 1.66 3.58 3 8 3s8-1.34 8-3V5" />
                <path d="M4 11v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6" />
              </svg>
              <span>数据管理</span>
            </button>
          </nav>

          <div class="settings-content">
            <template v-if="settingsTab === 'general'">
              <div class="settings-row appearance-row">
                <div>
                  <div class="row-title">外观</div>
                  <div class="row-desc">深浅模式会跟随当前主题自动适配</div>
                </div>
                <div class="theme-segment" role="group" aria-label="主题模式">
                  <button
                    class="theme-segment-btn"
                    :class="{ active: theme === 'light' }"
                    type="button"
                    @click="switchTheme('light')"
                  >
                    浅色
                  </button>
                  <button
                    class="theme-segment-btn"
                    :class="{ active: theme === 'dark' }"
                    type="button"
                    @click="switchTheme('dark')"
                  >
                    深色
                  </button>
                </div>
              </div>

              <div class="settings-row">
                <div>
                  <div class="row-title">完整模式</div>
                  <div class="row-desc">打开后恢复会话侧栏、顶部栏、执行过程、深度思考和用量显示；关闭时保持抖音网页版 AI 页面</div>
                </div>
                <button
                  class="switch-btn"
                  :class="{ on: showFullUi }"
                  type="button"
                  role="switch"
                  :aria-checked="showFullUi"
                  aria-label="完整模式"
                  @click="showFullUi = !showFullUi"
                >
                  <span></span>
                </button>
              </div>

              <div class="settings-cell provider-cell">
                <div class="cell-heading">
                  <span>AI 服务商</span>
                  <span class="cell-badge">多服务商</span>
                </div>
                <p class="cell-desc">
                  所有服务商都走 OpenAI 兼容接口，可自由切换；每个服务商的 API Key、Base URL 和模型会分开保存。
                </p>
                <div class="provider-grid" role="radiogroup" aria-label="AI 服务商">
                  <button
                    v-for="provider in AI_PROVIDERS"
                    :key="provider.id"
                    class="provider-card"
                    :class="{ active: settings.provider === provider.id }"
                    type="button"
                    role="radio"
                    :aria-checked="settings.provider === provider.id"
                    @click="selectProvider(provider.id)"
                  >
                    <span class="provider-card-top">
                      <span class="provider-name">{{ provider.name }}</span>
                      <span class="provider-badge" :class="provider.badgeTone">{{ provider.badge }}</span>
                    </span>
                    <span class="provider-sub">{{ provider.subtitle }}</span>
                  </button>
                </div>
                <div class="provider-note">
                  <span class="provider-note-dot"></span>
                  <span>{{ activeProvider.freeNote }}</span>
                </div>
              </div>

              <div class="settings-cell">
                <div class="cell-heading">
                  <span>连接 {{ activeProvider.name }}</span>
                  <span class="cell-badge">{{ activeProvider.requiresKey ? '可选' : '免 Key' }}</span>
                </div>
                <p class="cell-desc">
                  填写后浏览器会直接请求 {{ activeProvider.name }} 的接口；未配置 API Key 时仍使用本地演示回复。API Key 会加密后保存在当前浏览器，不会上传到本项目服务器。
                </p>

                <div class="field-label-row">
                  <label class="field-label" for="ai-api-key">API Key</label>
                  <a
                    v-if="activeProvider.keyUrl"
                    class="provider-key-link"
                    :href="activeProvider.keyUrl"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {{ activeProvider.id === 'ollama' ? '下载 Ollama' : '获取 Key' }} ↗
                  </a>
                </div>
                <div class="input-with-action">
                  <input
                    id="ai-api-key"
                    :value="settings.apiKey"
                    :type="showApiKey ? 'text' : 'password'"
                    :placeholder="activeProvider.keyPlaceholder"
                    autocomplete="off"
                    spellcheck="false"
                    @input="handleApiKeyInput"
                  />
                  <button class="input-action-btn" type="button" :aria-label="showApiKey ? '隐藏 API Key' : '显示 API Key'" @click="showApiKey = !showApiKey">
                    <svg v-if="!showApiKey" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                    <svg v-else viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M3 3l18 18" />
                      <path d="M10.6 5.2A10.9 10.9 0 0 1 12 5c6.4 0 10 7 10 7a17.8 17.8 0 0 1-3.1 4.2" />
                      <path d="M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7c1.4 0 2.7-.3 3.9-.8" />
                      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
                    </svg>
                  </button>
                </div>

                <div class="field-grid">
                  <div>
                    <label class="field-label" for="ai-base-url">Base URL</label>
                    <input
                      id="ai-base-url"
                      v-model.trim="settings.baseUrl"
                      type="text"
                      :placeholder="activeProvider.baseUrl || 'https://your-api.example.com/v1'"
                      spellcheck="false"
                    />
                  </div>
                  <div>
                    <label class="field-label" for="ai-model">对话模型</label>
                    <input
                      id="ai-model"
                      v-model.trim="settings.model"
                      type="text"
                      :placeholder="activeProvider.model || 'model-id'"
                      spellcheck="false"
                    />
                  </div>
                </div>
                <p class="cell-hint">
                  {{ activeProvider.id === 'custom' ? 'Base URL 填到 /v1 这一层，不要带 /chat/completions；模型名按服务商文档填写。' : 'Base URL 与模型名已按服务商预填，通常只需粘贴 API Key。' }}
                  开启「深度思考」时，DeepSeek 的 deepseek-chat 会自动切换为 deepseek-reasoner；其他服务商是否返回思考过程取决于所选模型。
                </p>
                <div class="key-storage-note" :class="{ warn: !secureStorageAvailable || keyDecryptFailed }">
                  <template v-if="keyDecryptFailed">
                    <strong>无法解密已保存的 Key：</strong>浏览器站点密钥可能已更换或被清理，请重新粘贴 API Key；旧密文不会以明文回退保存。
                  </template>
                  <template v-else-if="!secureStorageAvailable">
                    <strong>当前环境不支持加密存储：</strong>API Key 只在本次会话内存中使用，不会写入 localStorage 明文。
                  </template>
                  <template v-else>
                    <strong>加密保存：</strong>API Key 使用 AES-GCM 256 加密后存入 localStorage 的 <code>ai-douyin-settings-v1</code>（<code>profiles.&lt;服务商&gt;.apiKeyEncrypted</code>）；不可导出的浏览器密钥保存在 IndexedDB，localStorage 中不再保存明文。
                  </template>
                </div>
              </div>

              <div class="settings-row">
                <div>
                  <div class="row-title">默认开启深度思考</div>
                  <div class="row-desc">新对话默认展示思考过程</div>
                </div>
                <button
                  class="switch-btn"
                  :class="{ on: settings.deepThink }"
                  type="button"
                  role="switch"
                  :aria-checked="settings.deepThink"
                  aria-label="默认开启深度思考"
                  @click="settings.deepThink = !settings.deepThink"
                >
                  <span></span>
                </button>
              </div>

              <div class="settings-row">
                <div>
                  <div class="row-title">默认开启智能搜索</div>
                  <div class="row-desc">回答时展示抖音与全网参考来源</div>
                </div>
                <button
                  class="switch-btn"
                  :class="{ on: settings.smartSearch }"
                  type="button"
                  role="switch"
                  :aria-checked="settings.smartSearch"
                  aria-label="默认开启智能搜索"
                  @click="settings.smartSearch = !settings.smartSearch"
                >
                  <span></span>
                </button>
              </div>

              <div class="settings-status">
                <span class="status-dot" :class="{ online: hasConfiguredKey }"></span>
                <span>{{ connectionLabel }} · 设置会自动保存</span>
              </div>
            </template>

            <template v-else>
              <div class="settings-cell">
                <div class="cell-heading"><span>导出所有历史对话</span></div>
                <div class="data-row">
                  <p class="cell-desc">导出为 JSON 文件，包含全部会话与消息，不包含 API Key。</p>
                  <button class="outline-btn" type="button" @click="exportConversations">下载</button>
                </div>
              </div>

              <div class="settings-cell">
                <div class="cell-heading"><span>导入历史对话</span></div>
                <div class="data-row">
                  <p class="cell-desc">导入会覆盖本地全部对话，请先导出备份。支持本应用导出的 JSON 文件。</p>
                  <button class="outline-btn" type="button" @click="triggerImport">上传</button>
                </div>
                <input ref="importInputRef" type="file" accept="application/json,.json" hidden @change="handleImportFile" />
              </div>

              <div class="settings-cell">
                <div class="cell-heading"><span>删除所有对话</span></div>
                <template v-if="!confirmDeleteAll">
                  <div class="data-row">
                    <p class="cell-desc">{{ conversations.length }} 个本地会话，删除后不可恢复。</p>
                    <button class="danger-outline-btn" type="button" :disabled="!conversations.length" @click="confirmDeleteAll = true">删除</button>
                  </div>
                </template>
                <template v-else>
                  <p class="confirm-text">确认删除所有对话？本地会话和未发送的草稿都会被清空，且无法找回。</p>
                  <div class="confirm-actions">
                    <button class="outline-btn" type="button" @click="confirmDeleteAll = false">取消</button>
                    <button class="danger-btn" type="button" @click="deleteAllConversations">删除所有对话</button>
                  </div>
                </template>
              </div>
            </template>
          </div>
        </div>
      </div>
    </Modal>

    <Modal :open="summaryModalOpen" @close="closeSummaryModal">
      <div class="ai-summary-card" @click.stop>
        <div class="summary-header">
          <div class="summary-heading">
            <span class="summary-heading-icon">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="5" width="18" height="14" rx="3" />
                <path d="m10 9 5 3-5 3V9Z" />
              </svg>
            </span>
            <div>
              <div class="summary-title">视频总结</div>
              <div class="summary-subtitle">粘贴抖音视频链接或分享文案，快速提炼核心要点</div>
            </div>
          </div>
          <button class="icon-btn summary-close" type="button" aria-label="关闭视频总结" @click="closeSummaryModal">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div class="summary-body">
          <label class="field-label summary-field-label" for="ai-summary-input">视频链接或分享文案</label>
          <textarea
            id="ai-summary-input"
            v-model="summaryInput"
            class="summary-textarea"
            rows="4"
            placeholder="粘贴抖音视频链接或分享文案，例如：https://v.douyin.com/xxxx/"
            @keydown.ctrl.enter.prevent="submitVideoSummary"
            @keydown.meta.enter.prevent="submitVideoSummary"
          ></textarea>
          <p v-if="summaryError" class="summary-error">{{ summaryError }}</p>
          <div class="summary-help-row">
            <span>支持 v.douyin.com 短链、douyin.com/video/... 或含 modal_id 的链接</span>
            <button
              class="summary-sample-btn"
              type="button"
              @click="summaryInput = 'https://www.douyin.com/video/7301234567890123456'; summaryError = ''"
            >
              填入示例
            </button>
          </div>

          <div class="summary-depth-label">总结详略</div>
          <div class="summary-depth-options">
            <button
              class="depth-option"
              :class="{ active: summaryDepth === 'brief' }"
              type="button"
              @click="summaryDepth = 'brief'"
            >
              <strong>精简</strong>
              <small>1 分钟看完，保留核心要点与脉络</small>
            </button>
            <button
              class="depth-option"
              :class="{ active: summaryDepth === 'detailed' }"
              type="button"
              @click="summaryDepth = 'detailed'"
            >
              <strong>详细</strong>
              <small>补充背景、步骤与注意事项，适合整理笔记</small>
            </button>
          </div>

          <div class="summary-footnote">
            <span class="status-dot" :class="{ online: hasConfiguredKey }"></span>
            <span v-if="hasConfiguredKey">将由你配置的 {{ activeProvider.shortName }} 模型生成总结</span>
            <span v-else>当前为本地演示模式，未读取真实视频字幕；配置任一 AI 服务商的 API Key 后可生成更准确的内容</span>
          </div>
        </div>

        <div class="summary-footer">
          <button class="outline-btn" type="button" @click="closeSummaryModal">取消</button>
          <button class="summary-submit-btn" type="button" :disabled="!summaryInput.trim()" @click="submitVideoSummary">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />
            </svg>
            <span>开始总结</span>
          </button>
        </div>
      </div>
    </Modal>

    <Teleport to="body">
      <Transition name="ai-toast">
        <div v-if="toastText" class="ai-toast">{{ toastText }}</div>
      </Transition>
    </Teleport>
  </div>
</template>

<style lang="scss" scoped>
.ai-page,
.ai-settings-card,
.ai-summary-card {
  --ai-bg-base: #ffffff;
  --ai-bg-sidebar: #f9fafb;
  --ai-bg-soft: #f5f6f7;
  --ai-bg-elevated: #ffffff;
  --ai-border-l1: rgba(15, 17, 21, 0.06);
  --ai-border-l2: rgba(15, 17, 21, 0.1);
  --ai-text-primary: #0f1115;
  --ai-text-secondary: #61666b;
  --ai-text-tertiary: #81858c;
  --ai-brand: #fe2c55;
  --ai-brand-hover: #e9224a;
  --ai-brand-soft: rgba(254, 44, 85, 0.08);
  --ai-brand-border: rgba(254, 44, 85, 0.28);
  --ai-cyan: #25f4ee;
  --ai-blue: #3964fe;
  --ai-blue-soft: rgba(57, 100, 254, 0.08);
  --ai-bubble: #4c6ef5;
  --ai-hover: rgba(38, 49, 72, 0.06);
  --ai-active: rgba(254, 44, 85, 0.085);
  --ai-shadow-input: 0 4px 12px 0 rgba(0, 0, 0, 0.02), 0 2px 2px 0 rgba(72, 104, 178, 0.01),
    0 30px 60px 0 rgba(72, 104, 178, 0.03);
  --ai-shadow-session: 0 4px 10px rgba(0, 0, 0, 0.02), 0 2px 4px rgba(0, 0, 0, 0.04);
  --ai-shadow-card: 0 24px 80px rgba(15, 17, 21, 0.22);
}

html[dark] .ai-page,
html[dark] .ai-settings-card,
html[dark] .ai-summary-card {
  --ai-bg-base: #161823;
  --ai-bg-sidebar: #161823;
  --ai-bg-soft: #242632;
  --ai-bg-elevated: #20222c;
  --ai-border-l1: rgba(255, 255, 255, 0.07);
  --ai-border-l2: rgba(255, 255, 255, 0.12);
  --ai-text-primary: rgba(255, 255, 255, 0.92);
  --ai-text-secondary: rgba(255, 255, 255, 0.62);
  --ai-text-tertiary: rgba(255, 255, 255, 0.42);
  --ai-brand: #fe2c55;
  --ai-brand-hover: #ff4568;
  --ai-brand-soft: rgba(254, 44, 85, 0.14);
  --ai-brand-border: rgba(254, 44, 85, 0.4);
  --ai-blue: #7ea0ff;
  --ai-blue-soft: rgba(126, 160, 255, 0.12);
  --ai-bubble: #4264e8;
  --ai-hover: rgba(255, 255, 255, 0.07);
  --ai-active: rgba(254, 44, 85, 0.18);
  --ai-shadow-input: none;
  --ai-shadow-session: none;
  --ai-shadow-card: 0 24px 80px rgba(0, 0, 0, 0.55);
}

.ai-page {
  position: relative;
  display: flex;
  width: 100%;
  height: calc(100vh - var(--header-height));
  min-height: 0;
  background: var(--ai-bg-base);
  color: var(--ai-text-primary);
  font-family: 'PingFang SC', 'DFPKingGothicGB-Regular', system-ui, -apple-system, sans-serif;
  overflow: hidden;
}

button,
input,
textarea {
  font-family: inherit;
}

button {
  cursor: pointer;
}

.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  padding: 0;
  border: none;
  border-radius: 10px;
  background: transparent;
  color: var(--ai-text-secondary);
  transition: background-color 0.18s ease, color 0.18s ease;

  &:hover {
    background: var(--ai-hover);
    color: var(--ai-text-primary);
  }
}

/* 侧边栏：参考 DeepSeek chat-demo 的会话侧栏结构，并融入抖音品牌色 */
.ai-sidebar {
  position: relative;
  z-index: 20;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  width: 260px;
  height: 100%;
  padding: 6px 12px 0;
  border-right: 1px solid var(--ai-border-l1);
  background: var(--ai-bg-sidebar);
  transition: width 0.22s ease, transform 0.22s ease, padding 0.22s ease;

  &.collapsed {
    width: 0;
    padding-left: 0;
    padding-right: 0;
    border-right-color: transparent;
    overflow: hidden;
    pointer-events: none;
  }
}

.sidebar-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
  gap: 8px;
  height: 48px;
  padding: 15px 0 10px 4px;
}

.sidebar-brand {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 0 4px;
  border: none;
  background: transparent;
  color: var(--ai-text-primary);
}

.sidebar-app-name {
  font-size: 20px;
  line-height: 24px;
  font-weight: 600;
  letter-spacing: -0.2px;
  white-space: nowrap;
}

.sidebar-collapse {
  width: 28px;
  height: 28px;
}

.new-chat-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  flex-shrink: 0;
  width: 100%;
  height: 40px;
  margin-top: 12px;
  padding: 0 16px;
  border: 1px solid rgba(103, 158, 254, 0);
  border-radius: 100px;
  background: var(--ai-bg-elevated);
  color: var(--ai-text-primary);
  font-size: 14px;
  line-height: 20px;
  font-weight: 500;
  box-shadow: 0 -2px 2px rgba(72, 104, 178, 0.04), 0 2px 2px rgba(106, 111, 117, 0.09),
    0 1px 2px rgba(72, 104, 178, 0.08);
  transition: box-shadow 0.25s ease, transform 0.18s ease, border-color 0.18s ease;

  &:hover {
    border-color: var(--ai-brand-border);
    box-shadow: 0 4px 10px rgba(254, 44, 85, 0.1);
  }

  &:active {
    transform: scale(0.985);
  }
}

.new-chat-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--ai-text-primary);
}

.sidebar-list-wrap {
  position: relative;
  flex: 1;
  min-height: 0;
  margin-top: 20px;
}

.sidebar-list {
  height: 100%;
  margin: 0 -2px;
  padding: 0 2px 12px;
  overflow-y: auto;
}

.sidebar-section + .sidebar-section {
  margin-top: 14px;
}

.section-label {
  position: sticky;
  top: 0;
  z-index: 2;
  padding: 3px 10px 4px;
  background: var(--ai-bg-sidebar);
  color: var(--ai-text-tertiary);
  font-size: 12px;
  line-height: 18px;
  font-weight: 500;
  user-select: none;
}

.session-item {
  position: relative;
  display: flex;
  align-items: center;
  box-sizing: border-box;
  height: 40px;
  margin-top: 2px;
  padding: 9px 6px 9px 10px;
  border-radius: 12px;
  color: var(--ai-text-primary);
  font-size: 14px;
  line-height: 22px;
  cursor: pointer;
  transition: background-color 0.16s ease, color 0.16s ease;

  &.active {
    background: var(--ai-active);
    color: var(--ai-brand);
    font-weight: 500;
  }

  &:not(.active):hover {
    background: var(--ai-hover);
  }

  &:hover .session-actions,
  &.active .session-actions,
  &:focus-within .session-actions {
    display: flex;
  }
}

.session-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  line-height: 18px;
}

.session-actions {
  display: none;
  align-items: center;
  flex-shrink: 0;
  gap: 2px;
  margin-left: 4px;
}

.mini-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: var(--ai-text-tertiary);
  transition: background-color 0.16s ease, color 0.16s ease;

  &:hover {
    background: var(--ai-hover);
    color: var(--ai-text-primary);
  }

  &.danger:hover {
    background: rgba(254, 44, 85, 0.12);
    color: var(--ai-brand);
  }
}

.rename-input {
  box-sizing: border-box;
  width: 100%;
  height: 34px;
  padding: 0 10px;
  border: 1px solid var(--ai-brand);
  border-radius: 10px;
  outline: none;
  background: var(--ai-bg-elevated);
  color: var(--ai-text-primary);
  font-size: 14px;
}

.sidebar-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 52px 12px 0;
  text-align: center;
  color: var(--ai-text-tertiary);

  p {
    font-size: 13px;
    line-height: 20px;
    font-weight: 500;
    color: var(--ai-text-secondary);
  }

  span {
    font-size: 12px;
    line-height: 18px;
  }
}

.sidebar-bottom {
  display: flex;
  flex-shrink: 0;
  height: 64px;
}

.settings-btn {
  display: flex;
  align-items: center;
  box-sizing: border-box;
  width: 100%;
  margin: auto 0;
  padding: 6px 8px 6px 6px;
  border: none;
  border-radius: 12px;
  background: transparent;
  color: var(--ai-text-primary);
  text-align: left;
  transition: background-color 0.16s ease;

  &:hover {
    background: var(--ai-hover);
  }
}

.settings-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  color: var(--ai-text-primary);
}

.settings-text {
  flex: 1;
  font-size: 14px;
  line-height: 22px;
}

.sidebar-mode-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--ai-text-tertiary);
  opacity: 0.55;

  &.online {
    background: #22c55e;
    opacity: 1;
    box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.14);
  }
}

.sidebar-mask {
  display: none;
}

/* 对齐抖音网页版 AI 页面：关闭完整模式时隐藏自建会话侧栏和顶栏 */
.ai-page:not(.show-full-ui) .ai-sidebar,
.ai-page:not(.show-full-ui) .sidebar-mask,
.ai-page:not(.show-full-ui) .ai-topbar {
  display: none !important;
}

/* 主区域 */
.ai-main {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  height: 100%;
  background: var(--ai-bg-base);

  &.is-home {
    align-items: center;
    padding: 92px 24px 48px;
    overflow-y: auto;
  }
}

.main-decor {
  display: none;
}

.ai-float-new,
.ai-float-settings {
  position: absolute;
  top: 18px;
  z-index: 10;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 34px;
  padding: 0 12px;
  border: 1px solid var(--ai-border-l2);
  border-radius: 10px;
  background: var(--ai-bg-elevated);
  color: var(--ai-text-secondary);
  font-size: 13px;
  line-height: 20px;
  transition: background-color 0.18s ease, color 0.18s ease, border-color 0.18s ease;

  &:hover {
    border-color: var(--ai-border-l2);
    background: var(--ai-hover);
    color: var(--ai-text-primary);
  }
}

.ai-float-new {
  left: 24px;
}

.ai-float-settings {
  right: 24px;
  width: 34px;
  padding: 0;
}

.ai-float-new + .ai-float-settings {
  margin-top: 0;
}

html[dark] .suggestion-icon {
  filter: saturate(0.82) brightness(0.85);
}

.topbar-action-btn {
  width: 32px;
  height: 32px;
}

.ai-topbar {
  position: relative;
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
  gap: 12px;
  height: 58px;
  padding: 10px 20px 0;
}

.topbar-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.topbar-brand {
  display: flex;
  align-items: center;
  gap: 7px;
  color: var(--ai-text-primary);
  font-size: 16px;
  line-height: 22px;
  font-weight: 600;
  white-space: nowrap;
}

.conversation-title {
  max-width: 480px;
  padding: 7px 10px;
  overflow: hidden;
  color: var(--ai-text-primary);
  font-size: 14px;
  line-height: 20px;
  font-weight: 500;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.topbar-right {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  gap: 8px;
}

.topbar-usage {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 10px;
  border: 1px solid var(--ai-border-l2);
  border-radius: 100px;
  background: color-mix(in srgb, var(--ai-bg-elevated) 72%, transparent);
  color: var(--ai-text-secondary);
  font-size: 12px;
  line-height: 18px;
  white-space: nowrap;
}

.topbar-usage-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #22c55e;
}

.usage-tag {
  display: inline-flex;
  align-items: center;
  height: 17px;
  padding: 0 5px;
  border-radius: 4px;
  background: var(--ai-brand-soft);
  color: var(--ai-brand);
  font-size: 10px;
  line-height: 17px;
  font-weight: 500;
}

.mode-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 10px;
  border: 1px solid var(--ai-border-l2);
  border-radius: 100px;
  background: color-mix(in srgb, var(--ai-bg-elevated) 72%, transparent);
  color: var(--ai-text-secondary);
  font-size: 12px;
  line-height: 18px;
  transition: background-color 0.18s ease, border-color 0.18s ease, color 0.18s ease;

  &:hover {
    background: var(--ai-hover);
    color: var(--ai-text-primary);
  }
}

.status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--ai-text-tertiary);
  opacity: 0.65;

  &.online {
    background: #22c55e;
    opacity: 1;
    box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.14);
  }
}

.ai-workspace {
  position: relative;
  z-index: 2;
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  width: 100%;

  &.home {
    flex: none;
    align-items: center;
    justify-content: flex-start;
    width: 100%;
    max-width: 760px;
    padding: 0;
    overflow: visible;
  }
}

/* 首页：对齐 AI 抖音网页版 */
.ai-home-head {
  width: 100%;
  text-align: center;
}

.ai-home-title {
  margin: 0;
  color: var(--ai-text-primary);
  font-size: 26px;
  line-height: 36px;
  font-weight: 600;
  letter-spacing: 0;
}

/* 输入框：对齐 AI 抖音网页版的大输入框 */
.composer-dock {
  flex-shrink: 0;
  width: 100%;
  max-width: 800px;
  margin: 0 auto;
  padding: 0 24px 8px;
  background: linear-gradient(to bottom, transparent 0, transparent 24%, var(--ai-bg-base) 24%, var(--ai-bg-base) 100%);

  &.home {
    width: 100%;
    max-width: 760px;
    margin-top: 28px;
    padding: 0;
    background: transparent;
  }
}

.composer-wrap {
  position: relative;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: 100%;
  overflow: hidden;
  border: 1px solid var(--ai-border-l2);
  border-radius: 20px;
  background: var(--ai-bg-elevated);
  box-shadow: var(--ai-shadow-session);
  cursor: text;
  font-size: 16px;
  line-height: 24px;
  transition: border-color 0.18s ease, box-shadow 0.18s ease;

  &.home {
    min-height: 112px;
    box-shadow: var(--ai-shadow-input);
  }

  &:focus-within {
    border-color: rgba(78, 110, 242, 0.65);
    box-shadow: 0 0 0 3px rgba(78, 110, 242, 0.12);
  }

  &.dragging {
    border-color: var(--ai-blue);
    box-shadow: 0 0 0 3px var(--ai-blue-soft);
  }
}

.link-detected {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 10px 12px 0;
  padding: 7px 8px 7px 10px;
  border: 1px solid var(--ai-brand-border);
  border-radius: 12px;
  background: var(--ai-brand-soft);
  color: var(--ai-text-primary);
  font-size: 12px;
  line-height: 18px;
  cursor: default;
}

.link-detected-icon {
  flex-shrink: 0;
  font-size: 13px;
  line-height: 1;
}

.link-detected-text {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.link-detected-btn {
  flex-shrink: 0;
  height: 26px;
  padding: 0 10px;
  border: none;
  border-radius: 100px;
  background: var(--ai-brand);
  color: #fff;
  font-size: 12px;
  line-height: 18px;
  font-weight: 500;
  transition: background-color 0.16s ease, transform 0.16s ease;

  &:hover {
    background: var(--ai-brand-hover);
  }

  &:active {
    transform: scale(0.96);
  }
}

.composer-attachments {
  display: flex;
  align-items: flex-end;
  gap: 10px;
  padding: 12px 12px 0;
  overflow-x: auto;
  cursor: default;
}

.composer-attachment {
  position: relative;
  flex-shrink: 0;
  box-sizing: border-box;
  width: 64px;
  height: 64px;
  overflow: hidden;
  border: 1px solid var(--ai-border-l2);
  border-radius: 16px;
  background: var(--ai-bg-soft);

  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}

.attachment-fallback {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  width: 100%;
  height: 100%;
  color: var(--ai-text-secondary);
  font-size: 18px;

  small {
    max-width: 54px;
    overflow: hidden;
    font-size: 10px;
    line-height: 14px;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
}

.attachment-remove {
  position: absolute;
  top: 4px;
  right: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: rgba(15, 17, 21, 0.68);
  color: #fff;
  opacity: 0;
  transition: opacity 0.16s ease;

  .composer-attachment:hover &,
  &:focus-visible {
    opacity: 1;
  }

  @media (hover: none) {
    opacity: 1;
  }
}

.composer-textarea-wrap {
  padding: 12px 12px 0 16px;

  .composer-wrap.home & {
    padding: 18px 20px 0;
  }
}

.composer-textarea {
  display: block;
  box-sizing: border-box;
  width: 100%;
  min-height: 48px;
  max-height: 188px;
  padding: 0;
  border: none;
  outline: none;
  resize: none;
  background: transparent;
  color: var(--ai-text-primary);
  font-size: 16px;
  line-height: 24px;
  overflow-y: auto;

  &::placeholder {
    color: var(--ai-text-tertiary);
  }
}

.composer-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 12px 12px;

  .composer-wrap.home & {
    padding: 10px 16px 14px;
  }
}

.composer-tools-left,
.composer-tools-right {
  display: flex;
  align-items: center;
  gap: 6px;
}

.composer-tools-right {
  gap: 4px;
}

.toggle-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 32px;
  padding: 0 11px;
  border: 1px solid transparent;
  border-radius: 10px;
  background: var(--ai-bg-soft);
  color: var(--ai-text-secondary);
  font-size: 13px;
  line-height: 20px;
  font-weight: 500;
  white-space: nowrap;
  transition: background-color 0.18s ease, border-color 0.18s ease, color 0.18s ease;

  svg {
    flex-shrink: 0;
  }

  &:hover {
    background: var(--ai-hover);
    color: var(--ai-text-primary);
  }

  &.active {
    border-color: var(--ai-brand-border);
    background: var(--ai-brand-soft);
    color: var(--ai-brand);
  }
}

.deep-think-btn.active {
  border-color: rgba(78, 110, 242, 0.45);
  background: rgba(78, 110, 242, 0.16);
  color: #93a9ff;
}

html:not([dark]) .deep-think-btn.active {
  color: #3456d6;
}

.ai-page:not(.show-full-ui) .summary-tool-btn,
.ai-page:not(.show-full-ui) .smart-search-btn,
.ai-page:not(.show-full-ui) .voice-tool-btn,
.ai-page:not(.show-full-ui) .caveat {
  display: none !important;
}

.composer-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--ai-text-primary);
  transition: background-color 0.18s ease, color 0.18s ease;

  &:hover {
    background: var(--ai-hover);
  }

  &.listening {
    background: var(--ai-brand-soft);
    color: var(--ai-brand);
    animation: ai-pulse 1.4s ease-in-out infinite;
  }
}

.send-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  margin-left: 2px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: #4c6ef5;
  color: #fff;
  box-shadow: none;
  transition: opacity 0.18s ease, transform 0.16s ease, background-color 0.18s ease;

  &:hover:not(:disabled) {
    background: #3f5fe0;
  }

  &:active:not(:disabled) {
    transform: scale(0.94);
  }

  &:disabled {
    cursor: not-allowed;
    background: #333644;
    color: rgba(255, 255, 255, 0.55);
    opacity: 1;
  }

  &.stop {
    background: #4c6ef5;
    color: #fff;
  }
}

.stop-square {
  width: 10px;
  height: 10px;
  border-radius: 2px;
  background: currentColor;
}

.drag-mask {
  position: absolute;
  inset: 0;
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 24px;
  background: color-mix(in srgb, var(--ai-bg-elevated) 82%, var(--ai-brand) 18%);
  color: var(--ai-brand);
  font-size: 14px;
  font-weight: 500;
  pointer-events: none;
}

.caveat {
  width: 100%;
  margin: 6px 0 0;
  padding: 0;
  color: var(--ai-text-tertiary);
  font-size: 11px;
  line-height: 16px;
  text-align: center;
  user-select: none;
}

.suggestions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  width: 100%;
  max-width: 760px;
  margin-top: 20px;
  padding: 0;
}

.suggestion-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  gap: 8px;
  min-width: 0;
  min-height: 84px;
  padding: 14px 16px;
  border: 1px solid var(--ai-border-l1);
  border-radius: 12px;
  background: var(--ai-bg-elevated);
  color: var(--ai-text-primary);
  text-align: left;
  transition: background-color 0.18s ease, border-color 0.18s ease;

  &:hover {
    border-color: var(--ai-border-l2);
    background: var(--ai-bg-soft);
  }
}

.suggestion-label {
  color: var(--ai-text-tertiary);
  font-size: 12px;
  line-height: 16px;
  font-weight: 400;
}

.suggestion-title {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  color: var(--ai-text-primary);
  font-size: 15px;
  line-height: 22px;
  font-weight: 600;
}

.suggestion-emoji {
  flex-shrink: 0;
  font-size: 14px;
  line-height: 22px;
}

html[dark] .suggestion-emoji {
  filter: saturate(0.9) brightness(0.95);
}

/* 对话区域 */
.message-scroll {
  flex: 1;
  min-height: 0;
  padding-top: 8px;
  overflow-y: auto;
  scrollbar-gutter: stable both-edges;
  scroll-behavior: smooth;
}

.message-column {
  width: calc(840px - 88px);
  max-width: calc(100% - 40px);
  margin: 0 auto;
  padding-bottom: 16px;
}

.user-message {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  padding-bottom: 16px;

  &:first-child {
    padding-top: 34px;
  }

  &:hover .message-time,
  &:hover .user-message-actions,
  &:focus-within .user-message-actions {
    opacity: 1;
  }
}

.message-attachments {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 10px;
  max-width: 100%;
  margin-bottom: 8px;
}

.message-attachment-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 240px;
  padding: 5px 10px;
  border: 1px solid var(--ai-border-l1);
  border-radius: 12px;
  background: var(--ai-bg-soft);
  color: var(--ai-text-secondary);
  font-size: 12px;
  line-height: 18px;
}

.attachment-chip-name {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.user-bubble {
  max-width: calc(100% - 88px);
  box-sizing: border-box;
  padding: 10px 16px;
  border-radius: 16px;
  background: var(--ai-bubble);
  color: #fff;
  font-size: 16px;
  line-height: 24px;
  white-space: pre-wrap;
  word-break: break-word;
}

.user-message-bottom {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  height: 28px;
  margin-top: 6px;
}

.ai-page:not(.show-full-ui) .user-message-bottom {
  display: none;
}

.user-message-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  opacity: 0;
  transition: opacity 0.2s cubic-bezier(0.4, 0, 0.2, 1);

  &.alwaysShow {
    opacity: 1;
  }

  @media (hover: none) {
    opacity: 1;
  }
}

.message-time {
  color: var(--ai-text-tertiary);
  font-size: 11px;
  line-height: 16px;
  opacity: 0;
  transition: opacity 0.2s cubic-bezier(0.4, 0, 0.2, 1);

  @media (hover: none) {
    opacity: 1;
  }
}

.assistant-message {
  position: relative;
  padding-bottom: 16px;
}

.assistant-main {
  min-width: 0;
}

.meta-badge {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 7px;
  border-radius: 6px;
  background: var(--ai-bg-soft);
  color: var(--ai-text-tertiary);
  font-size: 11px;
  line-height: 20px;
  font-weight: 500;

  &.demo {
    background: var(--ai-brand-soft);
    color: var(--ai-brand);
  }
}

.video-summary-card {
  display: flex;
  gap: 12px;
  margin: 6px 0 14px;
  padding: 10px;
  border: 1px solid var(--ai-border-l1);
  border-radius: 16px;
  background: var(--ai-bg-soft);
}

.video-cover {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 144px;
  height: 96px;
  overflow: hidden;
  border-radius: 12px;
  color: #fff;
}

.video-cover-emoji {
  font-size: 30px;
  line-height: 1;
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.18));
}

.video-cover-play {
  position: absolute;
  left: 50%;
  top: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: rgba(15, 17, 21, 0.38);
  transform: translate(-50%, -50%);
  backdrop-filter: blur(4px);
}

.video-cover-duration {
  position: absolute;
  right: 6px;
  bottom: 5px;
  padding: 1px 5px;
  border-radius: 5px;
  background: rgba(15, 17, 21, 0.5);
  color: #fff;
  font-size: 10px;
  line-height: 15px;
  font-weight: 500;
}

.video-cover-badge {
  position: absolute;
  top: 6px;
  left: 6px;
  padding: 1px 6px;
  border-radius: 5px;
  background: rgba(15, 17, 21, 0.5);
  color: #fff;
  font-size: 10px;
  line-height: 16px;
  font-weight: 500;
  backdrop-filter: blur(4px);
}

.video-summary-body {
  flex: 1;
  min-width: 0;
}

.video-summary-head {
  display: flex;
  align-items: center;
  gap: 6px;
}

.video-summary-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--ai-text-primary);
  font-size: 14px;
  line-height: 20px;
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.video-summary-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  margin-top: 2px;
  color: var(--ai-text-tertiary);
  font-size: 11px;
  line-height: 16px;
}

.video-summary-section {
  margin-top: 8px;
}

.video-summary-label {
  margin-bottom: 4px;
  color: var(--ai-text-secondary);
  font-size: 11px;
  line-height: 16px;
  font-weight: 500;
}

.video-summary-points {
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    position: relative;
    padding-left: 12px;
    color: var(--ai-text-secondary);
    font-size: 12px;
    line-height: 19px;

    &::before {
      content: '';
      position: absolute;
      left: 1px;
      top: 8px;
      width: 4px;
      height: 4px;
      border-radius: 50%;
      background: var(--ai-brand);
    }
  }
}

.video-chapters {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.video-chapter {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  color: var(--ai-text-secondary);
  font-size: 12px;
  line-height: 18px;
}

.chapter-time {
  flex-shrink: 0;
  padding: 0 4px;
  border-radius: 4px;
  background: var(--ai-brand-soft);
  color: var(--ai-brand);
  font-size: 10px;
  line-height: 18px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

.chapter-title {
  flex: 1;
  min-width: 0;
}

.video-summary-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 9px;
}

.video-summary-link,
.video-summary-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 27px;
  padding: 0 10px;
  border: 1px solid var(--ai-border-l2);
  border-radius: 8px;
  background: var(--ai-bg-elevated);
  color: var(--ai-text-primary);
  font-size: 12px;
  line-height: 18px;
  font-weight: 500;
  text-decoration: none;
  transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease;

  &:hover {
    border-color: var(--ai-brand-border);
    color: var(--ai-brand);
  }
}

.video-summary-link {
  border-color: var(--ai-brand-border);
  background: var(--ai-brand-soft);
  color: var(--ai-brand);
}

/* 执行过程与深度思考：对齐 DeepSeek chat-demo 的 ReplyArea 时间线样式 */
.process-panel {
  margin: 0 0 10px;
}

.process-header {
  display: flex;
  align-items: center;
  gap: 6px;
  width: fit-content;
  max-width: 100%;
  height: 34px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--ai-text-secondary);
  text-align: left;
  transition: color 0.2s;

  &:hover {
    color: var(--ai-text-primary);
  }
}

.process-header-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 16px;
  height: 16px;
  color: var(--ai-brand);

  &.error {
    color: #e5484d;
  }
}

.process-header-main {
  display: inline-flex;
  flex: 1;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
}

.process-title {
  overflow: hidden;
  color: var(--ai-text-secondary);
  font-size: 14px;
  line-height: 24px;
  font-weight: 400;
  text-overflow: ellipsis;
  white-space: nowrap;

  &.running {
    color: transparent;
    background-image: linear-gradient(
      90deg,
      var(--ai-text-secondary) 0%,
      var(--ai-text-secondary) 40%,
      var(--ai-text-tertiary) 50%,
      var(--ai-text-secondary) 60%,
      var(--ai-text-secondary) 100%
    );
    background-position: 0 0;
    background-size: 300% 100%;
    background-clip: text;
    -webkit-background-clip: text;
    animation: ai-text-shimmer 2s ease-out infinite;
  }
}

@keyframes ai-text-shimmer {
  from {
    background-position: 100% 0;
  }

  to {
    background-position: 0 0;
  }
}

.process-subtitle {
  overflow: hidden;
  color: var(--ai-text-tertiary);
  font-size: 13px;
  line-height: 20px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.process-chevron {
  flex-shrink: 0;
  color: var(--ai-text-tertiary);
  transition: transform 0.2s cubic-bezier(0.4, 0, 0.2, 1);

  &.open {
    transform: rotate(180deg);
  }
}

.process-spinner {
  display: inline-block;
  width: 13px;
  height: 13px;
  border: 2px solid var(--ai-border-l2);
  border-top-color: var(--ai-brand);
  border-radius: 50%;
  animation: ai-spin 0.8s linear infinite;

  &.small {
    width: 12px;
    height: 12px;
  }
}

.process-body {
  display: flex;
  flex-direction: column;
  gap: 0;
  padding: 2px 0 8px;
}

.process-step {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 5px 0 5px 22px;
  color: var(--ai-text-secondary);
  font-size: 14px;
  line-height: 24px;

  &::after {
    content: '';
    position: absolute;
    left: 7.5px;
    top: 27px;
    bottom: -8px;
    width: 1px;
    background: var(--ai-text-tertiary);
    opacity: 0.28;
  }

  &:last-child::after {
    display: none;
  }

  &.pending {
    color: var(--ai-text-tertiary);
  }

  &.active {
    .process-step-icon {
      color: var(--ai-brand);
    }

    .process-step-label {
      color: var(--ai-text-primary);
    }
  }

  &.done {
    .process-step-icon {
      color: var(--ai-text-tertiary);
    }
  }

  &.error {
    .process-step-icon,
    .process-step-label,
    .process-step-detail {
      color: #e5484d;
    }
  }
}

.process-step-icon {
  position: absolute;
  left: 0;
  top: 9px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
}

.process-step-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: currentColor;
}

.process-step-content {
  flex: 1;
  min-width: 0;
}

.process-step-label {
  color: var(--ai-text-secondary);
  font-size: 14px;
  line-height: 24px;
}

.process-step-detail {
  margin-top: 1px;
  color: var(--ai-text-tertiary);
  font-size: 13px;
  line-height: 20px;
  overflow-wrap: anywhere;
}

.reasoning-block {
  margin: 0 0 10px;
}

.reasoning-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--ai-text-secondary);
  font-size: 14px;
  line-height: 24px;
  font-weight: 400;
  transition: color 0.2s;

  &:hover {
    color: var(--ai-text-primary);
  }
}

.reasoning-icon {
  display: inline-flex;
  color: var(--ai-brand);
}

.reasoning-icon.spinning {
  animation: ai-spin 2.4s linear infinite;
}

.reasoning-chevron {
  color: var(--ai-text-tertiary);
  transition: transform 0.2s cubic-bezier(0.4, 0, 0.2, 1);

  &.open {
    transform: rotate(180deg);
  }
}

.reasoning-body {
  position: relative;
  padding: 5px 0 5px 22px;
  color: var(--ai-text-secondary);

  &::before {
    content: '';
    position: absolute;
    left: 5.5px;
    top: 13px;
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: var(--ai-text-tertiary);
  }

  &::after {
    content: '';
    position: absolute;
    left: 7.5px;
    top: 26px;
    bottom: 0;
    width: 1px;
    background: var(--ai-text-tertiary);
    opacity: 0.28;
  }
}

.reasoning-markdown.markdown-body {
  color: var(--ai-text-secondary);
  font-size: 14px;
  line-height: 24px;
}

.reasoning-markdown {
  font-size: 14px;
  line-height: 24px;
}

.search-progress {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 12px;
  margin: 4px 0 10px;
  border-radius: 100px;
  background: var(--ai-bg-soft);
  color: var(--ai-text-secondary);
  font-size: 13px;
  line-height: 20px;
}

.search-spinner {
  width: 13px;
  height: 13px;
  border: 2px solid var(--ai-border-l2);
  border-top-color: var(--ai-brand);
  border-radius: 50%;
  animation: ai-spin 0.8s linear infinite;
}

.answer-body {
  color: var(--ai-text-primary);
  font-size: 16px;
  line-height: 28px;
}

.streaming-caret {
  display: inline-block;
  width: 6px;
  height: 16px;
  margin-left: 3px;
  border-radius: 2px;
  background: var(--ai-brand);
  vertical-align: -2px;
  animation: ai-blink 0.9s steps(2, start) infinite;
}

.waiting-dots {
  display: flex;
  align-items: center;
  gap: 5px;
  height: 34px;

  span {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--ai-text-tertiary);
    animation: ai-fade 0.9s linear infinite;

    &:nth-child(2) {
      animation-delay: 0.12s;
    }

    &:nth-child(3) {
      animation-delay: 0.24s;
    }
  }
}

.markdown-body {
  color: var(--ai-text-primary);
  word-break: break-word;

  :deep(p) {
    margin: 0 0 12px;
  }

  :deep(p:last-child) {
    margin-bottom: 0;
  }

  :deep(h2),
  :deep(h3),
  :deep(h4) {
    margin: 22px 0 10px;
    color: var(--ai-text-primary);
    font-weight: 700;
    line-height: 1.45;
  }

  :deep(h2) {
    font-size: 22px;
    line-height: 32px;
  }

  :deep(h3) {
    font-size: 20px;
    line-height: 30px;
  }

  :deep(h4) {
    margin-top: 16px;
    font-size: 16px;
    line-height: 28px;
    font-weight: 600;
  }

  :deep(strong) {
    font-weight: 600;
  }

  :deep(em) {
    font-style: italic;
  }

  :deep(ul),
  :deep(ol) {
    margin: 10px 0 14px;
    padding-left: 24px;
  }

  :deep(li) {
    margin: 4px 0;
    padding-left: 2px;
  }

  :deep(li::marker) {
    color: var(--ai-text-tertiary);
  }

  :deep(code) {
    padding: 2px 6px;
    border-radius: 6px;
    background: var(--ai-bg-soft);
    color: var(--ai-text-primary);
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 14px;
    line-height: 22px;
  }

  :deep(pre) {
    margin: 12px 0 16px;
    padding: 12px 14px;
    overflow-x: auto;
    border: 1px solid var(--ai-border-l1);
    border-radius: 12px;
    background: var(--ai-bg-soft);
    font-size: 13px;
    line-height: 22px;
  }

  :deep(pre code) {
    padding: 0;
    background: transparent;
    font-size: 13px;
    line-height: 22px;
  }

  :deep(blockquote) {
    margin: 8px 0 12px;
    padding: 4px 0 4px 12px;
    border-left: 2px solid var(--ai-border-l2);
    color: var(--ai-text-secondary);
  }

  :deep(hr) {
    margin: 16px 0;
    border: none;
    border-top: 1px solid var(--ai-border-l1);
  }

  :deep(a) {
    color: var(--ai-brand);
    text-decoration: underline;
    text-underline-offset: 2px;
  }
}

.reasoning-markdown {
  :deep(p) {
    margin-bottom: 8px;
  }

  :deep(h2),
  :deep(h3),
  :deep(h4) {
    margin: 12px 0 6px;
    color: var(--ai-text-secondary);
    font-size: 16px;
    line-height: 24px;
    font-weight: 600;
  }

  :deep(ul),
  :deep(ol) {
    margin: 6px 0 10px;
  }

  :deep(li) {
    margin: 2px 0;
  }
}

.assistant-error {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-top: 10px;
  color: #e5484d;
  font-size: 13px;
  line-height: 22px;
}

.inline-action-btn {
  flex-shrink: 0;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--ai-brand);
  font-size: 13px;
  line-height: 22px;
  font-weight: 500;

  &:hover {
    text-decoration: underline;
  }
}

.sources-section {
  margin-top: 18px;
}

.sources-heading {
  margin-bottom: 10px;
  color: var(--ai-text-secondary);
  font-size: 13px;
  line-height: 20px;
  font-weight: 500;
}

.source-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.source-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 0;
  border: none;
  border-radius: 10px;
  background: transparent;
  color: var(--ai-text-primary);
  text-align: left;
  transition: transform 0.18s ease;

  &:hover {
    transform: translateY(-2px);

    .source-title {
      color: var(--ai-brand);
    }
  }
}

.source-thumb {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  aspect-ratio: 16 / 10;
  overflow: hidden;
  border-radius: 10px;
  color: #fff;
}

.source-emoji {
  font-size: 30px;
  line-height: 1;
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.16));
}

.source-play {
  position: absolute;
  left: 50%;
  top: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: rgba(15, 17, 21, 0.36);
  color: #fff;
  transform: translate(-50%, -50%);
  backdrop-filter: blur(4px);
}

.source-duration,
.source-kind {
  position: absolute;
  right: 7px;
  bottom: 6px;
  padding: 1px 5px;
  border-radius: 5px;
  background: rgba(15, 17, 21, 0.48);
  color: #fff;
  font-size: 10px;
  line-height: 15px;
  font-weight: 500;
  backdrop-filter: blur(4px);
}

.source-info {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 8px 2px 0;
}

.source-title {
  display: -webkit-box;
  overflow: hidden;
  color: var(--ai-text-primary);
  font-size: 14px;
  line-height: 20px;
  font-weight: 500;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  transition: color 0.18s ease;
}

.source-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  color: var(--ai-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.source-site {
  flex-shrink: 0;
  color: var(--ai-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.source-excerpt {
  min-width: 0;
  overflow: hidden;
  color: var(--ai-text-tertiary);
  font-size: 12px;
  line-height: 18px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.message-bottom {
  position: relative;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 8px 0 0;
}

.message-usage {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 10px;
  color: var(--ai-text-tertiary);
  font-size: 12px;
  line-height: 24px;
}

.ai-page:not(.show-full-ui) .message-usage {
  display: none !important;
}

.usage-total {
  color: var(--ai-text-secondary);
}

.usage-live {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--ai-brand);
}

.usage-live-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--ai-brand);
  animation: ai-pulse 1.4s ease-in-out infinite;
}

.usage-tag {
  padding: 0 5px;
  border-radius: 5px;
  background: var(--ai-bg-soft);
  color: var(--ai-text-tertiary);
  font-size: 11px;
  line-height: 18px;
}

.usage-badge {
  display: inline-flex;
  align-items: center;
  max-width: 180px;
  height: 20px;
  padding: 0 7px;
  overflow: hidden;
  border-radius: 6px;
  background: var(--ai-bg-soft);
  color: var(--ai-text-tertiary);
  font-size: 11px;
  line-height: 20px;
  white-space: nowrap;
  text-overflow: ellipsis;

  &.demo {
    background: var(--ai-brand-soft);
    color: var(--ai-brand);
  }
}

.message-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  opacity: 0;
  transition: opacity 0.2s cubic-bezier(0.4, 0, 0.2, 1);

  .assistant-message:hover &,
  .assistant-message:focus-within & {
    opacity: 1;
  }

  @media (hover: none) {
    opacity: 1;
  }
}

.message-action-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--ai-text-secondary);
  transition: background-color 0.2s, color 0.2s;

  &:hover {
    background: var(--ai-hover);
    color: var(--ai-text-primary);
  }

  &.speaking {
    background: var(--ai-brand-soft);
    color: var(--ai-brand);
  }
}

.user-message-actions .message-action-btn {
  width: 28px;
  height: 28px;
}

.message-bottom-anchor {
  height: 4px;
}

.scroll-bottom-btn {
  position: absolute;
  left: 50%;
  bottom: 136px;
  z-index: 6;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  padding: 0;
  border: 1px solid var(--ai-border-l2);
  border-radius: 50%;
  background: var(--ai-bg-elevated);
  color: var(--ai-text-primary);
  box-shadow: 0 4px 16px rgba(15, 17, 21, 0.1);
  transform: translateX(-50%);

  &:hover {
    border-color: var(--ai-brand-border);
    color: var(--ai-brand);
  }
}

/* 设置弹框：参考 DeepSeek chat-demo 的 760×500 设置面板 */
.ai-summary-card {
  display: flex;
  flex-direction: column;
  width: 620px;
  max-width: calc(100vw - 32px);
  max-height: calc(100vh - 32px);
  overflow: hidden;
  border: 1px solid var(--ai-border-l1);
  border-radius: 24px;
  background: var(--ai-bg-elevated);
  color: var(--ai-text-primary);
  box-shadow: var(--ai-shadow-card);
}

.summary-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-shrink: 0;
  gap: 12px;
  padding: 20px 24px 14px;
}

.summary-heading {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.summary-heading-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: var(--ai-brand-soft);
  color: var(--ai-brand);
}

.summary-title {
  color: var(--ai-text-primary);
  font-size: 17px;
  line-height: 24px;
  font-weight: 600;
}

.summary-subtitle {
  margin-top: 2px;
  color: var(--ai-text-secondary);
  font-size: 12px;
  line-height: 18px;
}

.summary-close {
  width: 30px;
  height: 30px;
}

.summary-body {
  flex: 1;
  min-height: 0;
  padding: 0 24px 6px;
  overflow-y: auto;
}

.summary-field-label {
  margin-top: 4px;
}

.summary-textarea {
  display: block;
  box-sizing: border-box;
  width: 100%;
  min-height: 96px;
  padding: 11px 12px;
  border: 1px solid var(--ai-border-l2);
  border-radius: 14px;
  outline: none;
  resize: vertical;
  background: var(--ai-bg-base);
  color: var(--ai-text-primary);
  font-family: inherit;
  font-size: 13px;
  line-height: 20px;
  transition: border-color 0.18s ease, box-shadow 0.18s ease;

  &::placeholder {
    color: var(--ai-text-tertiary);
  }

  &:focus {
    border-color: var(--ai-brand-border);
    box-shadow: 0 0 0 3px var(--ai-brand-soft);
  }
}

.summary-error {
  margin: 6px 0 0;
  color: #e5484d;
  font-size: 12px;
  line-height: 18px;
}

.summary-help-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-top: 6px;
  color: var(--ai-text-tertiary);
  font-size: 11px;
  line-height: 17px;

  > span {
    flex: 1;
    min-width: 0;
  }
}

.summary-sample-btn {
  flex-shrink: 0;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--ai-brand);
  font-size: 11px;
  line-height: 17px;
  font-weight: 500;

  &:hover {
    text-decoration: underline;
  }
}

.summary-depth-label {
  margin: 15px 0 8px;
  color: var(--ai-text-secondary);
  font-size: 12px;
  line-height: 18px;
  font-weight: 500;
}

.summary-depth-options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.depth-option {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 0;
  padding: 11px 12px;
  border: 1px solid var(--ai-border-l2);
  border-radius: 14px;
  background: transparent;
  color: var(--ai-text-primary);
  text-align: left;
  transition: background-color 0.16s ease, border-color 0.16s ease;

  strong {
    font-size: 13px;
    line-height: 19px;
    font-weight: 600;
  }

  small {
    color: var(--ai-text-secondary);
    font-size: 11px;
    line-height: 17px;
  }

  &:hover {
    background: var(--ai-hover);
  }

  &.active {
    border-color: var(--ai-brand-border);
    background: var(--ai-brand-soft);

    strong {
      color: var(--ai-brand);
    }
  }
}

.summary-footnote {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  margin-top: 14px;
  color: var(--ai-text-tertiary);
  font-size: 11px;
  line-height: 17px;

  .status-dot {
    margin-top: 5px;
    flex-shrink: 0;
  }
}

.summary-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-shrink: 0;
  gap: 8px;
  padding: 14px 24px 20px;
  border-top: 1px solid var(--ai-border-l1);
}

.summary-submit-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 34px;
  padding: 0 16px;
  border: none;
  border-radius: 10px;
  background: linear-gradient(135deg, #fe2c55 0%, #ff5a44 100%);
  color: #fff;
  font-size: 13px;
  line-height: 20px;
  font-weight: 500;
  box-shadow: 0 4px 12px rgba(254, 44, 85, 0.22);
  transition: transform 0.16s ease, opacity 0.16s ease, box-shadow 0.16s ease;

  &:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 6px 16px rgba(254, 44, 85, 0.3);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.4;
    box-shadow: none;
  }
}

.ai-settings-card {
  display: flex;
  flex-direction: column;
  width: 760px;
  max-width: calc(100vw - 32px);
  height: 500px;
  max-height: calc(100vh - 32px);
  padding: 19px 24px 22px;
  overflow: hidden;
  border: 1px solid var(--ai-border-l1);
  border-radius: 24px;
  background: var(--ai-bg-elevated);
  color: var(--ai-text-primary);
  box-shadow: var(--ai-shadow-card);
}

.settings-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
  height: 30px;
  margin-bottom: 15px;
}

.settings-title {
  color: var(--ai-text-primary);
  font-size: 16px;
  line-height: 24px;
  font-weight: 600;
}

.settings-close {
  width: 28px;
  height: 28px;
}

.settings-body {
  display: flex;
  flex: 1;
  min-height: 0;
}

.settings-nav {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  gap: 4px;
  width: 172px;
  margin: 6px 12px 0 -12px;
  padding-top: 4px;
}

.settings-nav-item {
  display: flex;
  align-items: center;
  gap: 8px;
  box-sizing: border-box;
  width: calc(100% - 8px);
  min-height: 40px;
  margin: 0 4px;
  padding: 9px 10px 9px 8px;
  border: none;
  border-radius: 12px;
  background: transparent;
  color: var(--ai-text-primary);
  font-size: 14px;
  line-height: 22px;
  text-align: left;
  transition: background-color 0.16s ease;

  svg {
    flex-shrink: 0;
  }

  &:hover,
  &.active {
    background: var(--ai-hover);
  }

  &.active {
    font-weight: 500;
  }
}

.settings-content {
  flex: 1;
  min-width: 0;
  min-height: 0;
  margin-right: -24px;
  padding: 0 24px 8px;
  overflow-y: auto;
}

.settings-cell {
  box-sizing: border-box;
  padding: 12px 0 16px;
  border-bottom: 1px solid var(--ai-border-l1);
  font-size: 14px;
  line-height: 22px;
}

.cell-heading {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
  color: var(--ai-text-primary);
  font-size: 14px;
  line-height: 22px;
  font-weight: 500;
}

.cell-badge {
  display: inline-flex;
  align-items: center;
  height: 18px;
  padding: 0 6px;
  border-radius: 5px;
  background: var(--ai-brand-soft);
  color: var(--ai-brand);
  font-size: 10px;
  line-height: 18px;
  font-weight: 500;
}

.cell-desc {
  margin: 0;
  color: var(--ai-text-secondary);
  font-size: 12px;
  line-height: 18px;
}

.cell-hint {
  margin: 10px 0 0;
  color: var(--ai-text-tertiary);
  font-size: 11px;
  line-height: 17px;
}

.provider-cell {
  padding-bottom: 14px;
}

.provider-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-top: 10px;
}

.provider-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
  min-width: 0;
  padding: 9px 10px;
  border: 1px solid var(--ai-border-l2);
  border-radius: 11px;
  background: var(--ai-bg-base);
  color: var(--ai-text-primary);
  text-align: left;
  transition: border-color 0.16s ease, background-color 0.16s ease, box-shadow 0.16s ease;

  &:hover {
    border-color: var(--ai-brand-border);
    background: var(--ai-hover);
  }

  &.active {
    border-color: var(--ai-brand);
    background: var(--ai-brand-soft);
    box-shadow: 0 0 0 2px var(--ai-brand-soft);
  }
}

.provider-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  width: 100%;
}

.provider-name {
  overflow: hidden;
  color: var(--ai-text-primary);
  font-size: 12px;
  line-height: 18px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.provider-badge {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  height: 17px;
  padding: 0 5px;
  border-radius: 4px;
  background: var(--ai-hover);
  color: var(--ai-text-secondary);
  font-size: 10px;
  line-height: 17px;
  font-weight: 500;

  &.brand {
    background: var(--ai-brand-soft);
    color: var(--ai-brand);
  }

  &.free {
    background: rgba(16, 185, 129, 0.12);
    color: #0f9f72;
  }

  &.local {
    background: rgba(37, 99, 235, 0.12);
    color: #2563eb;
  }
}

.provider-sub {
  overflow: hidden;
  max-width: 100%;
  color: var(--ai-text-tertiary);
  font-size: 11px;
  line-height: 16px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.provider-note {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-top: 10px;
  padding: 8px 10px;
  border-radius: 9px;
  background: var(--ai-bg-soft);
  color: var(--ai-text-secondary);
  font-size: 11px;
  line-height: 17px;
}

.provider-note-dot {
  flex-shrink: 0;
  width: 6px;
  height: 6px;
  margin-top: 5px;
  border-radius: 50%;
  background: var(--ai-brand);
}

.field-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 12px;

  .field-label {
    margin: 0 0 6px;
  }
}

.provider-key-link {
  margin-bottom: 6px;
  color: var(--ai-brand);
  font-size: 11px;
  line-height: 16px;
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}

.key-storage-note {
  margin-top: 10px;
  padding: 8px 10px;
  border: 1px dashed var(--ai-border-l2);
  border-radius: 9px;
  color: var(--ai-text-tertiary);
  font-size: 11px;
  line-height: 17px;

  strong {
    color: var(--ai-text-secondary);
    font-weight: 500;
  }

  code {
    padding: 1px 4px;
    border-radius: 4px;
    background: var(--ai-hover);
    color: var(--ai-text-secondary);
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 10px;
  }

  &.warn {
    border-color: rgba(229, 72, 77, 0.45);
    background: rgba(229, 72, 77, 0.06);
    color: #e5484d;

    strong {
      color: #e5484d;
    }
  }
}

.field-label {
  display: block;
  margin: 12px 0 6px;
  color: var(--ai-text-secondary);
  font-size: 12px;
  line-height: 18px;
  font-weight: 500;
}

.ai-settings-card input[type='text'],
.ai-settings-card input[type='password'] {
  box-sizing: border-box;
  width: 100%;
  height: 40px;
  padding: 0 12px;
  border: 1px solid var(--ai-border-l2);
  border-radius: 10px;
  outline: none;
  background: var(--ai-bg-base);
  color: var(--ai-text-primary);
  font-size: 13px;
  line-height: 20px;
  transition: border-color 0.18s ease, box-shadow 0.18s ease;

  &::placeholder {
    color: var(--ai-text-tertiary);
  }

  &:focus {
    border-color: var(--ai-brand-border);
    box-shadow: 0 0 0 3px var(--ai-brand-soft);
  }
}

.input-with-action {
  position: relative;

  input {
    padding-right: 42px;
  }
}

.input-action-btn {
  position: absolute;
  top: 50%;
  right: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--ai-text-tertiary);
  transform: translateY(-50%);

  &:hover {
    background: var(--ai-hover);
    color: var(--ai-text-primary);
  }
}

.field-grid {
  display: grid;
  grid-template-columns: 1.35fr 1fr;
  gap: 10px;
  margin-top: 10px;

  .field-label {
    margin-top: 0;
  }
}

.settings-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 13px 0;
  border-bottom: 1px solid var(--ai-border-l1);
}

.appearance-row {
  padding-top: 4px;
}

.theme-segment {
  display: inline-flex;
  flex-shrink: 0;
  gap: 2px;
  padding: 3px;
  border: 1px solid var(--ai-border-l2);
  border-radius: 12px;
  background: var(--ai-bg-soft);
}

.theme-segment-btn {
  height: 28px;
  padding: 0 12px;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: var(--ai-text-secondary);
  font-size: 12px;
  line-height: 18px;
  font-weight: 500;
  transition: background-color 0.16s ease, color 0.16s ease, box-shadow 0.16s ease;

  &:hover {
    color: var(--ai-text-primary);
  }

  &.active {
    background: var(--ai-bg-elevated);
    color: var(--ai-text-primary);
    box-shadow: 0 1px 4px rgba(15, 17, 21, 0.1);
  }
}

.row-title {
  color: var(--ai-text-primary);
  font-size: 14px;
  line-height: 22px;
  font-weight: 500;
}

.row-desc {
  margin-top: 2px;
  color: var(--ai-text-secondary);
  font-size: 12px;
  line-height: 18px;
}

.switch-btn {
  position: relative;
  flex-shrink: 0;
  width: 38px;
  height: 22px;
  padding: 0;
  border: none;
  border-radius: 100px;
  background: var(--ai-border-l2);
  transition: background-color 0.18s ease;

  span {
    position: absolute;
    top: 3px;
    left: 3px;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 1px 3px rgba(15, 17, 21, 0.2);
    transition: transform 0.18s ease;
  }

  &.on {
    background: var(--ai-brand);

    span {
      transform: translateX(16px);
    }
  }
}

.settings-status {
  display: flex;
  align-items: center;
  gap: 7px;
  padding-top: 14px;
  color: var(--ai-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.data-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;

  .cell-desc {
    flex: 1;
    min-width: 0;
  }
}

.outline-btn,
.danger-outline-btn,
.danger-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  min-width: 64px;
  height: 34px;
  padding: 0 12px;
  border: 1px solid var(--ai-border-l2);
  border-radius: 10px;
  background: var(--ai-bg-elevated);
  color: var(--ai-text-primary);
  font-size: 13px;
  line-height: 20px;
  font-weight: 500;
  transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease;

  &:hover {
    background: var(--ai-hover);
  }
}

.danger-outline-btn {
  border-color: rgba(236, 19, 19, 0.4);
  color: #e5484d;

  &:hover {
    background: rgba(236, 19, 19, 0.07);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.4;
  }
}

.danger-btn {
  border-color: transparent;
  background: #e5484d;
  color: #fff;

  &:hover {
    background: #d33f44;
  }
}

.confirm-text {
  margin: 8px 0 10px;
  color: var(--ai-text-secondary);
  font-size: 12px;
  line-height: 18px;
}

.confirm-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.ai-toast {
  position: fixed;
  top: 80px;
  left: 50%;
  z-index: 1300;
  padding: 8px 16px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 100px;
  background: rgba(24, 26, 35, 0.94);
  color: #fff;
  font-size: 13px;
  line-height: 20px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.2);
  transform: translateX(-50%);
  backdrop-filter: blur(10px);
}

.ai-toast-enter-active,
.ai-toast-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.ai-toast-enter-from,
.ai-toast-leave-to {
  opacity: 0;
  transform: translate(-50%, -6px);
}

@keyframes ai-spin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes ai-blink {
  0%,
  50% {
    opacity: 1;
  }
  51%,
  100% {
    opacity: 0;
  }
}

@keyframes ai-fade {
  0%,
  100% {
    opacity: 0.3;
  }
  33%,
  66% {
    opacity: 1;
  }
}

@keyframes ai-pulse {
  0%,
  100% {
    box-shadow: 0 0 0 0 rgba(254, 44, 85, 0.24);
  }
  50% {
    box-shadow: 0 0 0 5px rgba(254, 44, 85, 0);
  }
}

@media (max-width: 1100px) {
  .source-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .source-card:last-child:nth-child(odd) {
    grid-column: span 2;
  }
}

@media (max-width: 900px) {
  .ai-sidebar {
    position: fixed;
    top: var(--header-height);
    bottom: 0;
    left: 0;
    z-index: 40;
    width: 280px;
    height: auto;
    transform: translateX(-100%);
    box-shadow: 0 18px 50px rgba(15, 17, 21, 0.18);

    &.collapsed {
      width: 280px;
      padding: 6px 12px 0;
      border-right: 1px solid var(--ai-border-l1);
      overflow: visible;
      pointer-events: auto;
      transform: translateX(-100%);
    }

    &.mobile-open {
      transform: translateX(0);
    }
  }

  .sidebar-mask {
    position: fixed;
    top: var(--header-height);
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 30;
    display: block;
    background: rgba(0, 0, 0, 0.35);
  }

  .ai-topbar {
    padding-left: 14px;
    padding-right: 14px;
  }

  .topbar-sidebar-btn {
    display: inline-flex;
  }

  .topbar-usage {
    display: none;
  }

  .ai-main.is-home {
    padding: 64px 16px 32px;
  }

  .ai-workspace.home {
    padding: 0;
  }

  .ai-home-title {
    font-size: 22px;
    line-height: 30px;
  }

  .composer-dock {
    padding-left: 16px;
    padding-right: 16px;
  }

  .composer-dock.home {
    margin-top: 20px;
    padding: 0;
  }

  .suggestions {
    grid-template-columns: 1fr;
    gap: 10px;
    margin-top: 16px;
  }

  .suggestion-card {
    min-height: 72px;
    padding: 12px 14px;
  }

  .message-column {
    width: calc(100% - 32px);
    max-width: none;
  }

  .message-scroll {
    scrollbar-gutter: auto;
  }

  .composer-toolbar {
    flex-wrap: wrap;
  }

  .composer-tools-left {
    flex-wrap: wrap;
  }

  .user-bubble {
    max-width: calc(100% - 68px);
  }

  .source-grid {
    grid-template-columns: 1fr;
  }

  .source-card:last-child:nth-child(odd) {
    grid-column: auto;
  }

  .video-summary-card {
    flex-direction: column;
  }

  .video-cover {
    width: 100%;
    height: 148px;
  }

  .summary-header {
    padding: 16px 16px 12px;
  }

  .summary-body {
    padding: 0 16px 6px;
  }

  .summary-depth-options {
    grid-template-columns: 1fr;
  }

  .summary-footer {
    padding: 12px 16px 16px;
  }

  .ai-settings-card {
    height: min(620px, calc(100vh - 24px));
    padding: 16px 16px 18px;
  }

  .settings-body {
    flex-direction: column;
  }

  .settings-nav {
    flex-direction: row;
    width: 100%;
    margin: 0 0 10px;
    padding: 0;
  }

  .settings-nav-item {
    flex: 1;
    justify-content: center;
    margin: 0;
  }

  .settings-content {
    margin-right: -16px;
    padding-right: 16px;
  }

  .field-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 560px) {
  .mode-chip span:not(.status-dot) {
    display: none;
  }

  .summary-subtitle {
    display: none;
  }

  .summary-heading-icon {
    width: 34px;
    height: 34px;
  }

  .link-detected-text {
    font-size: 11px;
  }

  .toggle-btn {
    height: 32px;
    padding: 0 9px;
    font-size: 12px;
  }

  .suggestion-card {
    padding: 10px;
  }

  .user-message {
    padding-bottom: 14px;
  }

  .assistant-message {
    padding-bottom: 14px;
  }

  .provider-grid {
    grid-template-columns: 1fr;
  }
}
</style>
