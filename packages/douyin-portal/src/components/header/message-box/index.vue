<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import apis from '@/api/apis'
import type {
  IImConversation,
  IImMessage
} from '@/api/tyeps/request_response/imMessageRes'
import { userStore } from '@/stores/user'
import { pushStore } from '@/stores/push'
import EmojiBox from '@/components/common/dy-input/message-emoji-box.vue'
import StartGroupChat from './start-group-chat.vue'

const props = defineProps<{
  visible?: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'need-login'): void
}>()

const store = userStore()
const push = pushStore()

const loading = ref(false)
const loaded = ref(false)
const errorMsg = ref('')
const needLogin = ref(false)
const conversations = ref<IImConversation[]>([])
const keyword = ref('')
const expanded = ref(false)
const showGroupChat = ref(false)
const showEmoji = ref(false)

const activeConversation = ref<IImConversation | null>(null)
const messages = ref<IImMessage[]>([])
const messagesLoading = ref(false)
const messagesError = ref('')
const messagesHasMore = ref(false)
const messagesCursor = ref('0')
const loadingOlder = ref(false)
const composerText = ref('')
const sending = ref(false)
const sendError = ref('')
const messageListRef = ref<HTMLElement | null>(null)
const composerInputRef = ref<HTMLInputElement | null>(null)
const stickToBottom = ref(true)

let requestSeq = 0
let messageRequestSeq = 0

const selfAvatar = computed(() => {
  const user = store.userInfo?.user as any
  return (
    user?.avatar_thumb?.url_list?.[0] ||
    user?.avatar_300x300?.url_list?.[0] ||
    user?.avatar_larger?.url_list?.[0] ||
    ''
  )
})

const filteredConversations = computed(() => {
  const q = keyword.value.trim().toLowerCase()
  if (!q) return conversations.value
  return conversations.value.filter((item) => {
    const text = `${item.nickname} ${item.last_message} ${item.unique_id}`.toLowerCase()
    return text.includes(q)
  })
})

const canSend = computed(() => !!composerText.value.trim() && !sending.value)

const formatTime = (ts: number) => {
  if (!ts) return ''
  const date = new Date(ts * 1000)
  if (Number.isNaN(date.getTime())) return ''
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  if (sameDay) {
    return `${pad(date.getHours())}:${pad(date.getMinutes())}`
  }
  const md = `${pad(date.getMonth() + 1)}/${pad(date.getDate())}`
  if (date.getFullYear() === now.getFullYear()) return md
  return `${date.getFullYear()}/${md}`
}

const formatDateLabel = (ts: number) => {
  if (!ts) return ''
  const date = new Date(ts * 1000)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(date.getMonth() + 1)}/${pad(date.getDate())}`
}

const showDateSeparator = (index: number) => {
  const cur = messages.value[index]
  const prev = messages.value[index - 1]
  if (!cur) return false
  if (!prev) return true
  const curDate = new Date(cur.create_time * 1000)
  const prevDate = new Date(prev.create_time * 1000)
  return (
    curDate.getFullYear() !== prevDate.getFullYear() ||
    curDate.getMonth() !== prevDate.getMonth() ||
    curDate.getDate() !== prevDate.getDate()
  )
}

const isVideoMessage = (msg: IImMessage) => !!(msg.card && (msg.card.cover || msg.card.title || msg.card.item_id))

const scrollToBottom = async (smooth = false) => {
  await nextTick()
  const el = messageListRef.value
  if (!el) return
  if (smooth && typeof el.scrollTo === 'function') {
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  } else {
    el.scrollTop = el.scrollHeight
  }
}

const refresh = async () => {
  const seq = ++requestSeq
  loading.value = true
  errorMsg.value = ''
  needLogin.value = false
  try {
    const res = await apis.getImConversations({ count: 50 })
    if (seq !== requestSeq) return
    if (res?.status_code === 8) {
      needLogin.value = true
      conversations.value = []
      return
    }
    if (res?.status_code !== 0) {
      throw new Error(res?.status_msg || '消息加载失败')
    }
    conversations.value = res.conversations || []
    loaded.value = true
  } catch (error) {
    if (seq !== requestSeq) return
    console.error('获取私信会话列表失败:', error)
    errorMsg.value = '消息加载失败，点击重试'
  } finally {
    if (seq === requestSeq) loading.value = false
  }
}

const loadMessages = async (conversation: IImConversation) => {
  const seq = ++messageRequestSeq
  messagesLoading.value = true
  messagesError.value = ''
  messages.value = []
  messagesHasMore.value = false
  messagesCursor.value = '0'
  stickToBottom.value = true
  let loadedOk = false
  try {
    const res = await apis.getImMessages({
      conversation_id: conversation.conversation_id,
      conversation_short_id: String(conversation.conversation_short_id),
      conversation_type: conversation.conversation_type ?? 1,
      cursor: 0,
      count: 50
    })
    if (seq !== messageRequestSeq) return
    if (res?.status_code === 8) {
      emit('need-login')
      messagesError.value = '登录后查看聊天记录'
      return
    }
    if (res?.status_code !== 0) {
      throw new Error(res?.status_msg || '聊天记录加载失败')
    }
    messages.value = res.messages || []
    messagesHasMore.value = !!res.has_more
    messagesCursor.value = res.next_cursor || '0'
    if (res.self_uid && typeof res.self_uid === 'string') {
      // 以服务端 self_uid 校准本地消息方向（接口已按该值计算 is_self）
      messages.value = messages.value.map((item) => ({
        ...item,
        is_self: item.is_self ?? item.sender_uid === res.self_uid
      }))
    }
    loadedOk = true
  } catch (error) {
    if (seq !== messageRequestSeq) return
    console.error('获取聊天记录失败:', error)
    messagesError.value = '聊天记录加载失败，点击重试'
  } finally {
    if (seq === messageRequestSeq) messagesLoading.value = false
  }
  if (loadedOk && seq === messageRequestSeq) {
    await scrollToBottom()
  }
}

const loadOlderMessages = async () => {
  const conversation = activeConversation.value
  if (!conversation || !messagesHasMore.value || loadingOlder.value || messagesLoading.value) return
  loadingOlder.value = true
  const seq = messageRequestSeq
  const el = messageListRef.value
  const prevHeight = el?.scrollHeight || 0
  const prevTop = el?.scrollTop || 0
  try {
    const res = await apis.getImMessages({
      conversation_id: conversation.conversation_id,
      conversation_short_id: String(conversation.conversation_short_id),
      conversation_type: conversation.conversation_type ?? 1,
      cursor: messagesCursor.value,
      count: 50
    })
    if (seq !== messageRequestSeq) return
    if (res?.status_code !== 0) return
    const older = res.messages || []
    if (older.length) {
      messages.value = [...older, ...messages.value]
      await nextTick()
      if (el) {
        el.scrollTop = el.scrollHeight - prevHeight + prevTop
      }
    }
    messagesCursor.value = res.next_cursor || '0'
    messagesHasMore.value = !!res.has_more
  } catch (error) {
    console.error('加载更早消息失败:', error)
  } finally {
    loadingOlder.value = false
  }
}

const handleMessageScroll = () => {
  const el = messageListRef.value
  if (!el) return
  stickToBottom.value = el.scrollHeight - el.scrollTop - el.clientHeight <= 80
  if (el.scrollTop <= 8 && messagesHasMore.value && !loadingOlder.value) {
    loadOlderMessages()
  }
}

const handleMediaLoad = () => {
  if (!stickToBottom.value) return
  const el = messageListRef.value
  if (el) el.scrollTop = el.scrollHeight
}

const isActiveConversation = (item: IImConversation) =>
  activeConversation.value?.conversation_id === item.conversation_id

const handleSelectConversation = (item: IImConversation) => {
  activeConversation.value = item
  composerText.value = ''
  sendError.value = ''
  showEmoji.value = false
  loadMessages(item)
  nextTick(() => {
    composerInputRef.value?.focus()
  })
}

const backToList = () => {
  messageRequestSeq++
  activeConversation.value = null
  messages.value = []
  messagesError.value = ''
  sendError.value = ''
  showEmoji.value = false
  refresh()
}

const toggleEmoji = () => {
  showEmoji.value = !showEmoji.value
  if (!showEmoji.value) composerInputRef.value?.focus()
}

const handleSelectMessageEmoji = (emoji: {
  display_name: string
}) => {
  composerText.value += emoji.display_name
  showEmoji.value = false
  nextTick(() => {
    const input = composerInputRef.value
    if (!input) return
    input.focus()
    const end = input.value.length
    input.setSelectionRange(end, end)
  })
}

const retryMessages = () => {
  if (activeConversation.value) loadMessages(activeConversation.value)
}

const handleSend = async () => {
  const conversation = activeConversation.value
  const text = composerText.value.trim()
  if (!conversation || !text || sending.value) return
  sending.value = true
  sendError.value = ''
  try {
    const res = await apis.sendImMessage({
      conversation_id: conversation.conversation_id,
      conversation_short_id: String(conversation.conversation_short_id),
      conversation_type: conversation.conversation_type ?? 1,
      ticket: conversation.ticket || '',
      text
    })
    if (res?.status_code === 8) {
      emit('need-login')
      return
    }
    if (res?.status_code !== 0) {
      throw new Error(res?.status_msg || '发送失败')
    }
    composerText.value = ''
    stickToBottom.value = true
    if (res.message) {
      messages.value = [...messages.value, res.message]
    } else if (activeConversation.value) {
      await loadMessages(activeConversation.value)
    }
    await scrollToBottom(true)
    refresh()
  } catch (error: any) {
    console.error('发送消息失败:', error)
    sendError.value = error?.message || '发送失败，请重试'
  } finally {
    sending.value = false
  }
}

const handleCreated = () => {
  showGroupChat.value = false
  refresh()
}

const handleOpenLogin = () => {
  emit('need-login')
}

onMounted(() => {
  refresh()
})

// WebSocket 收到对方新私信时，刷新会话列表；若当前正打开该会话则同步刷新聊天记录
watch(
  () => push.messageVersion,
  async () => {
    if (!props.visible) return
    push.clearMessageUpdate()
    if (!loaded.value) return
    const activeId = activeConversation.value?.conversation_id
    const pushedId = push.lastMessage?.conversation_id
    await refresh()
    if (activeId && activeId === pushedId) {
      const updated = conversations.value.find(
        (item) => item.conversation_id === activeId
      )
      if (updated) await loadMessages(updated)
    }
  }
)

defineExpose({
  refresh
})
</script>

<template>
  <div class="im-panel" :class="{ expanded, 'is-chat': !!activeConversation }" role="dialog" aria-label="消息">
    <template v-if="activeConversation">
      <div class="im-chat-header">
        <div class="im-chat-title">
          <button class="im-back-btn" type="button" aria-label="返回消息列表" @click="backToList">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <path
                d="M12.5 4.5L7 10l5.5 5.5"
                stroke="currentColor"
                stroke-width="1.7"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </button>
          <div class="im-chat-avatar">
            <img v-if="activeConversation.avatar" :src="activeConversation.avatar" alt="" />
            <span v-else>{{ (activeConversation.nickname || '抖').slice(0, 1) }}</span>
          </div>
          <span class="im-chat-name">{{ activeConversation.nickname || '' }}</span>
        </div>
        <div class="im-header-actions im-chat-actions">
          <button class="im-icon-btn" type="button" aria-label="更多">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <circle cx="4" cy="10" r="1.4" fill="currentColor" />
              <circle cx="10" cy="10" r="1.4" fill="currentColor" />
              <circle cx="16" cy="10" r="1.4" fill="currentColor" />
            </svg>
          </button>
          <button
            class="im-icon-btn"
            type="button"
            aria-label="展开聊天窗口"
            @click="expanded = !expanded"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <path
                d="M11.5 2.25H17.75V8.5M17.75 2.25L10 10M8.5 3.25H4.25A1.75 1.75 0 002.5 5v10.75A1.75 1.75 0 004.25 17.5H15a1.75 1.75 0 001.75-1.75V11.5"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </button>
          <button class="im-icon-btn" type="button" aria-label="关闭消息" @click="emit('close')">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <path
                d="M3.75 3.75L16.25 16.25M16.25 3.75L3.75 16.25"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
              />
            </svg>
          </button>
        </div>
      </div>

      <div
        ref="messageListRef"
        class="im-chat-messages"
        role="log"
        aria-live="polite"
        @scroll.passive="handleMessageScroll"
      >
        <div v-if="messagesLoading" class="im-chat-state">正在加载聊天记录…</div>
        <div v-else-if="messagesError" class="im-chat-state">
          <p>{{ messagesError }}</p>
          <button class="im-state-btn" type="button" @click="retryMessages">重新加载</button>
        </div>
        <template v-else>
          <div v-if="messagesHasMore" class="im-load-more">
            <button type="button" :disabled="loadingOlder" @click="loadOlderMessages">
              {{ loadingOlder ? '加载中…' : '加载更早消息' }}
            </button>
          </div>
          <template v-for="(msg, index) in messages" :key="msg.message_id || msg.index || index">
            <div v-if="showDateSeparator(index)" class="im-date-divider">
              {{ formatDateLabel(msg.create_time) }}
            </div>
            <div class="im-message-row" :class="{ 'is-self': msg.is_self }">
              <div v-if="!msg.is_self" class="im-msg-avatar">
                <img v-if="activeConversation.avatar" :src="activeConversation.avatar" alt="" />
                <span v-else>{{ (activeConversation.nickname || '抖').slice(0, 1) }}</span>
              </div>
              <div class="im-message-content">
                <div v-if="isVideoMessage(msg)" class="im-video-card">
                  <img
                    v-if="msg.card?.cover"
                    :src="msg.card.cover"
                    alt=""
                    loading="lazy"
                    @load="handleMediaLoad"
                  />
                  <div v-else class="im-video-card-empty">
                    <span>视频无法查看</span>
                    <small>视频无法查看，请浏览其他精彩内容吧</small>
                  </div>
                  <div v-if="msg.card?.cover" class="im-video-play">
                    <svg width="30" height="30" viewBox="0 0 24 24" fill="none">
                      <path d="M8 5.5l11 6.5-11 6.5v-13z" fill="currentColor" />
                    </svg>
                  </div>
                  <div v-if="msg.card?.author || msg.card?.avatar" class="im-video-meta">
                    <img v-if="msg.card?.avatar" :src="msg.card.avatar" alt="" />
                    <span>{{ msg.card?.author || '' }}</span>
                  </div>
                </div>
                <div v-else-if="msg.image" class="im-bubble im-image-bubble">
                  <img :src="msg.image" alt="" loading="lazy" @load="handleMediaLoad" />
                </div>
                <div v-else class="im-bubble">{{ msg.text }}</div>
                <div v-if="index === messages.length - 1 && msg.is_self" class="im-read-receipt">
                  <img v-if="activeConversation.avatar" :src="activeConversation.avatar" alt="" />
                  <span>已读</span>
                </div>
              </div>
              <div v-if="msg.is_self" class="im-msg-avatar">
                <img v-if="selfAvatar" :src="selfAvatar" alt="" />
                <span v-else>我</span>
              </div>
            </div>
          </template>
          <div v-if="!messages.length" class="im-chat-state">暂无消息，打个招呼吧</div>
        </template>
      </div>

      <div class="im-composer">
        <div v-if="sendError" class="im-send-error">{{ sendError }}</div>
        <div class="im-composer-box">
          <input
            ref="composerInputRef"
            v-model="composerText"
            class="im-composer-input"
            type="text"
            placeholder="发送消息"
            autocomplete="off"
            :disabled="sending"
            @keydown.enter.exact.prevent="handleSend"
          />
          <button class="im-composer-icon" type="button" aria-label="发送文件">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path
                d="M3.5 7.5A2 2 0 015.5 5.5h4.1a2 2 0 011.5.7l1.1 1.3h6.3a2 2 0 012 2v6a2 2 0 01-2 2h-13a2 2 0 01-2-2v-8z"
                stroke="currentColor"
                stroke-width="1.6"
                stroke-linejoin="round"
              />
            </svg>
          </button>
          <button
            class="im-composer-icon emoji-icon"
            :class="{ active: showEmoji }"
            type="button"
            aria-label="表情"
            data-emoji-trigger
            @click="toggleEmoji"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="8.7" stroke="currentColor" stroke-width="1.6" />
              <circle cx="8.8" cy="10" r="1.15" fill="currentColor" />
              <circle cx="15.2" cy="10" r="1.15" fill="currentColor" />
              <path
                d="M8.2 14.1c.9 1.5 2.2 2.2 3.8 2.2s2.9-.7 3.8-2.2"
                stroke="currentColor"
                stroke-width="1.6"
                stroke-linecap="round"
              />
            </svg>
          </button>
          <button
            class="im-send-btn"
            :class="{ active: canSend }"
            type="button"
            aria-label="发送"
            :disabled="!canSend || sending"
            @click="handleSend"
          >
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
              <path
                d="M10 15.5V4.8M5.2 9.4L10 4.5l4.8 4.9"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </button>
          <emoji-box
            v-if="showEmoji"
            class="im-emoji-box"
            @select-emoji="handleSelectMessageEmoji"
            @close="showEmoji = false"
          />
        </div>
      </div>
    </template>

    <template v-else>
      <div class="im-panel-header">
        <span class="im-title">消息</span>
        <div class="im-header-actions">
          <button
            class="im-icon-btn"
            type="button"
            aria-label="展开聊天窗口"
            @click="expanded = !expanded"
          >
            <svg width="19" height="19" viewBox="0 0 20 20" fill="none">
              <path
                d="M11.5 2.25H17.75V8.5M17.75 2.25L10 10M8.5 3.25H4.25A1.75 1.75 0 002.5 5v10.75A1.75 1.75 0 004.25 17.5H15a1.75 1.75 0 001.75-1.75V11.5"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </button>
          <button
            class="im-icon-btn"
            type="button"
            aria-label="关闭消息"
            @click="emit('close')"
          >
            <svg width="19" height="19" viewBox="0 0 20 20" fill="none">
              <path
                d="M3.75 3.75L16.25 16.25M16.25 3.75L3.75 16.25"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
              />
            </svg>
          </button>
        </div>
      </div>

      <div class="im-search-row">
        <div class="im-search-box">
          <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
            <circle cx="8.8" cy="8.8" r="6.1" stroke="currentColor" stroke-width="1.6" />
            <path
              d="M13.4 13.4L17.3 17.3"
              stroke="currentColor"
              stroke-width="1.6"
              stroke-linecap="round"
            />
          </svg>
          <input
            v-model="keyword"
            class="im-search-input"
            type="text"
            placeholder="搜索"
            autocomplete="off"
          />
        </div>
        <button
          class="im-add-btn"
          type="button"
          aria-label="发起群聊"
          @click="showGroupChat = true"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="10.9" stroke="currentColor" stroke-width="1.5" />
            <path
              d="M12 7.2v9.6M7.2 12h9.6"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linecap="round"
            />
          </svg>
        </button>
      </div>

      <div class="im-list" role="list">
        <template v-if="loading">
          <div v-for="n in 5" :key="n" class="im-skeleton-row">
            <div class="skeleton-avatar"></div>
            <div class="skeleton-lines">
              <div class="skeleton-line"></div>
              <div class="skeleton-line short"></div>
            </div>
          </div>
        </template>

        <div v-else-if="needLogin" class="im-state">
          <p>登录后查看消息</p>
          <button class="im-state-btn" type="button" @click="handleOpenLogin">登录</button>
        </div>

        <div v-else-if="errorMsg" class="im-state">
          <p>{{ errorMsg }}</p>
          <button class="im-state-btn" type="button" @click="refresh">重新加载</button>
        </div>

        <div v-else-if="loaded && filteredConversations.length === 0" class="im-state">
          <p>{{ keyword ? '未找到相关会话' : '暂无私信' }}</p>
        </div>

        <template v-else>
          <button
            v-for="item in filteredConversations"
            :key="item.conversation_id"
            class="im-conversation"
            :class="{ active: isActiveConversation(item) }"
            type="button"
            role="listitem"
            @click="handleSelectConversation(item)"
          >
            <div class="im-avatar">
              <img v-if="item.avatar" :src="item.avatar" alt="" loading="lazy" />
              <span v-else>{{ (item.nickname || '抖').slice(0, 1) }}</span>
            </div>
            <div class="im-conversation-body">
              <div class="im-conversation-top">
                <span class="im-nickname">{{ item.nickname || '' }}</span>
                <span class="im-time">{{ formatTime(item.last_time) }}</span>
              </div>
              <div class="im-preview">{{ item.last_message || '' }}</div>
            </div>
          </button>
        </template>
      </div>

      <start-group-chat
        v-if="showGroupChat"
        @close="showGroupChat = false"
        @created="handleCreated"
      />
    </template>
  </div>
</template>

<style lang="scss" scoped>
.im-panel {
  --im-bg: #fff;
  --im-text: #161823;
  --im-text-secondary: #73747b;
  --im-text-time: rgba(22, 24, 35, 0.34);
  --im-line: rgba(22, 24, 35, 0.08);
  --im-search-bg: #f2f2f3;
  --im-search-bg-focus: #ececee;
  --im-search-placeholder: rgba(22, 24, 35, 0.5);
  --im-icon: #161823;
  --im-hover: rgba(22, 24, 35, 0.04);
  --im-active: rgba(22, 24, 35, 0.08);
  --im-skeleton: rgba(22, 24, 35, 0.06);
  --im-avatar-bg: linear-gradient(135deg, #e4e4e6, #cfcfd3);
  --im-avatar-text: #5c5d66;
  --im-shadow: 0 12px 40px rgba(0, 0, 0, 0.12);
  --im-bubble-peer: #f2f2f3;
  --im-bubble-self: #3b82f7;
  --im-composer-bg: #f2f2f3;
  --im-send-disabled: rgba(254, 44, 85, 0.32);
  --im-video-empty-bg: #f2f2f3;
  --im-video-empty-text: rgba(22, 24, 35, 0.55);

  -webkit-font-smoothing: antialiased;
  background: var(--im-bg);
  border-radius: 16px;
  box-shadow: var(--im-shadow);
  color: var(--im-text);
  display: flex;
  flex-direction: column;
  font-family: PingFang SC, DFPKingGothicGB-Regular, sans-serif;
  height: calc(100vh - var(--header-height, 68px) - 16px);
  overflow: hidden;
  position: fixed;
  right: 20px;
  top: var(--header-height, 68px);
  transition: width 0.2s ease;
  width: min(400px, calc(100vw - 32px));
  z-index: 503;

  &.expanded {
    width: min(760px, calc(100vw - 40px));
  }
}

html[dark] .im-panel {
  --im-bg: #252632;
  --im-text: #e9e9eb;
  --im-text-secondary: #85868f;
  --im-text-time: rgba(255, 255, 255, 0.32);
  --im-line: #363742;
  --im-search-bg: #454650;
  --im-search-bg-focus: #4c4d58;
  --im-search-placeholder: rgba(255, 255, 255, 0.46);
  --im-icon: #e9e9eb;
  --im-hover: rgba(255, 255, 255, 0.06);
  --im-active: rgba(255, 255, 255, 0.08);
  --im-skeleton: rgba(255, 255, 255, 0.08);
  --im-avatar-bg: linear-gradient(135deg, #4d5164, #333645);
  --im-avatar-text: #e9e9eb;
  --im-shadow: 0 12px 40px rgba(0, 0, 0, 0.35);
  --im-bubble-peer: #3a3b47;
  --im-bubble-self: #3b82f7;
  --im-composer-bg: #3e404b;
  --im-send-disabled: rgba(254, 44, 85, 0.42);
  --im-video-empty-bg: #3a3b47;
  --im-video-empty-text: rgba(255, 255, 255, 0.5);
}

.im-panel-header,
.im-chat-header {
  align-items: center;
  border-bottom: 1px solid var(--im-line);
  display: flex;
  flex-shrink: 0;
  height: 52px;
  justify-content: space-between;
  padding: 0 16px;
}

.im-chat-header {
  padding: 0 10px 0 10px;
}

.im-title {
  color: var(--im-text);
  font-size: 15px;
  font-weight: 500;
  letter-spacing: 0.1px;
  line-height: 22px;
}

.im-header-actions {
  align-items: center;
  display: flex;
  gap: 16px;
}

.im-chat-actions {
  gap: 12px;
}

.im-icon-btn {
  align-items: center;
  background: transparent;
  border: none;
  border-radius: 50%;
  color: var(--im-icon);
  cursor: pointer;
  display: inline-flex;
  height: 26px;
  justify-content: center;
  padding: 0;
  width: 26px;

  &:hover {
    background: var(--im-active);
  }
}

.im-search-row {
  align-items: center;
  display: flex;
  flex-shrink: 0;
  gap: 12px;
  padding: 12px 16px;
}

.im-search-box {
  align-items: center;
  background: var(--im-search-bg);
  border-radius: 8px;
  color: var(--im-search-placeholder);
  display: flex;
  flex: 1;
  gap: 8px;
  height: 36px;
  min-width: 0;
  padding: 0 12px;

  &:focus-within {
    background: var(--im-search-bg-focus);
  }
}

.im-search-input {
  background: transparent;
  border: none;
  color: var(--im-text);
  flex: 1;
  font-family: inherit;
  font-size: 14px;
  line-height: 20px;
  min-width: 0;
  outline: none;

  &::placeholder {
    color: var(--im-search-placeholder);
  }
}

.im-add-btn {
  align-items: center;
  background: transparent;
  border: none;
  border-radius: 50%;
  color: var(--im-icon);
  cursor: pointer;
  display: inline-flex;
  flex-shrink: 0;
  height: 24px;
  justify-content: center;
  padding: 0;
  width: 24px;
}

.im-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0 0 8px;
  scrollbar-color: var(--im-skeleton) transparent;
  scrollbar-width: thin;

  &::-webkit-scrollbar {
    width: 4px;
  }

  &::-webkit-scrollbar-thumb {
    background: var(--im-skeleton);
    border-radius: 2px;
  }
}

.im-conversation {
  align-items: center;
  appearance: none;
  background: transparent;
  border: none;
  color: inherit;
  cursor: pointer;
  display: flex;
  flex-shrink: 0;
  font-family: inherit;
  gap: 12px;
  min-height: 74px;
  padding: 10px 16px;
  position: relative;
  text-align: left;
  transition: background 0.15s;
  width: 100%;

  &::after {
    background: var(--im-line);
    bottom: 0;
    content: '';
    height: 1px;
    left: 76px;
    position: absolute;
    right: 16px;
  }

  &:hover {
    background: var(--im-hover);
  }

  &.active {
    background: var(--im-active);
  }

  &:last-child::after {
    display: none;
  }
}

.im-avatar {
  align-items: center;
  background: var(--im-avatar-bg);
  border-radius: 50%;
  color: var(--im-avatar-text);
  display: flex;
  flex-shrink: 0;
  font-size: 16px;
  height: 48px;
  justify-content: center;
  overflow: hidden;
  width: 48px;

  img {
    height: 100%;
    object-fit: cover;
    width: 100%;
  }
}

.im-conversation-body {
  flex: 1;
  min-width: 0;
}

.im-conversation-top {
  align-items: center;
  display: flex;
  justify-content: space-between;
  margin-bottom: 2px;
}

.im-nickname {
  color: var(--im-text);
  font-size: 15px;
  font-weight: 500;
  line-height: 20px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.im-time {
  color: var(--im-text-time);
  flex-shrink: 0;
  font-size: 12px;
  line-height: 16px;
  margin-left: 10px;
}

.im-preview {
  color: var(--im-text-secondary);
  font-size: 13px;
  line-height: 18px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.im-state {
  align-items: center;
  color: var(--im-text-secondary);
  display: flex;
  flex-direction: column;
  font-size: 13px;
  justify-content: center;
  min-height: 320px;
  padding: 0 24px;

  p {
    margin: 0 0 12px;
  }
}

.im-state-btn {
  background: #fe2c55;
  border: none;
  border-radius: 6px;
  color: #fff;
  cursor: pointer;
  font-size: 13px;
  height: 30px;
  padding: 0 16px;

  &:hover {
    background: #e6254b;
  }
}

.im-skeleton-row {
  align-items: center;
  display: flex;
  gap: 12px;
  min-height: 74px;
  padding: 10px 16px;
}

.skeleton-avatar,
.skeleton-line {
  animation: im-skeleton-pulse 1.2s ease-in-out infinite;
  background: var(--im-skeleton);
  border-radius: 4px;
}

.skeleton-avatar {
  border-radius: 50%;
  flex-shrink: 0;
  height: 48px;
  width: 48px;
}

.skeleton-lines {
  flex: 1;
}

.skeleton-line {
  height: 12px;
  margin-bottom: 10px;
  width: 44%;

  &.short {
    height: 11px;
    margin-bottom: 0;
    width: 68%;
  }
}

@keyframes im-skeleton-pulse {
  0%,
  100% {
    opacity: 0.55;
  }
  50% {
    opacity: 1;
  }
}

/* ───────────── 聊天详情 ───────────── */

.im-chat-title {
  align-items: center;
  display: flex;
  gap: 6px;
  min-width: 0;
}

.im-back-btn {
  align-items: center;
  background: transparent;
  border: none;
  border-radius: 50%;
  color: var(--im-icon);
  cursor: pointer;
  display: inline-flex;
  flex-shrink: 0;
  height: 28px;
  justify-content: center;
  padding: 0;
  width: 28px;

  &:hover {
    background: var(--im-active);
  }
}

.im-chat-avatar {
  align-items: center;
  background: var(--im-avatar-bg);
  border-radius: 50%;
  color: var(--im-avatar-text);
  display: flex;
  flex-shrink: 0;
  font-size: 12px;
  height: 28px;
  justify-content: center;
  overflow: hidden;
  width: 28px;

  img {
    height: 100%;
    object-fit: cover;
    width: 100%;
  }
}

.im-chat-name {
  color: var(--im-text);
  font-size: 15px;
  font-weight: 500;
  line-height: 22px;
  max-width: 190px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.im-chat-messages {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 8px 14px 14px;
  scrollbar-color: var(--im-skeleton) transparent;
  scrollbar-width: thin;

  &::-webkit-scrollbar {
    width: 4px;
  }

  &::-webkit-scrollbar-thumb {
    background: var(--im-skeleton);
    border-radius: 2px;
  }
}

.im-chat-state {
  align-items: center;
  color: var(--im-text-secondary);
  display: flex;
  flex-direction: column;
  font-size: 13px;
  justify-content: center;
  min-height: 240px;
  text-align: center;

  p {
    margin: 0 0 12px;
  }
}

.im-load-more {
  display: flex;
  justify-content: center;
  padding: 4px 0 10px;

  button {
    background: transparent;
    border: none;
    color: var(--im-text-secondary);
    cursor: pointer;
    font-family: inherit;
    font-size: 12px;
    padding: 2px 8px;

    &:disabled {
      cursor: default;
      opacity: 0.6;
    }
  }
}

.im-date-divider {
  color: var(--im-text-time);
  font-size: 12px;
  line-height: 16px;
  margin: 8px 0 10px;
  text-align: center;
}

.im-message-row {
  align-items: flex-start;
  display: flex;
  gap: 8px;
  margin-bottom: 12px;

  &.is-self {
    flex-direction: row-reverse;
  }
}

.im-msg-avatar {
  align-items: center;
  background: var(--im-avatar-bg);
  border-radius: 50%;
  color: var(--im-avatar-text);
  display: flex;
  flex-shrink: 0;
  font-size: 12px;
  height: 28px;
  justify-content: center;
  overflow: hidden;
  width: 28px;

  img {
    height: 100%;
    object-fit: cover;
    width: 100%;
  }
}

.im-message-content {
  align-items: flex-start;
  display: flex;
  flex-direction: column;
  max-width: calc(100% - 72px);
  min-width: 0;

  .is-self & {
    align-items: flex-end;
  }
}

.im-bubble {
  background: var(--im-bubble-peer);
  border-radius: 12px;
  color: var(--im-text);
  font-size: 14px;
  line-height: 20px;
  max-width: 100%;
  overflow-wrap: anywhere;
  padding: 8px 12px;
  white-space: pre-wrap;
  word-break: break-word;

  .is-self & {
    background: var(--im-bubble-self);
    color: #fff;
  }
}

.im-image-bubble {
  padding: 0;
  overflow: hidden;

  img {
    display: block;
    max-height: 220px;
    max-width: 100%;
    object-fit: cover;
  }
}

.im-video-card {
  background: var(--im-video-empty-bg);
  border-radius: 10px;
  overflow: hidden;
  position: relative;
  width: 136px;

  > img {
    aspect-ratio: 9 / 16;
    display: block;
    height: auto;
    object-fit: cover;
    width: 100%;
  }

  .is-self & {
    width: 140px;
  }
}

.im-video-card-empty {
  align-items: center;
  aspect-ratio: 9 / 16;
  color: var(--im-video-empty-text);
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 14px;
  text-align: left;
  width: 100%;
  box-sizing: border-box;

  span {
    align-self: flex-start;
    font-size: 15px;
    line-height: 22px;
    margin-bottom: 6px;
  }

  small {
    align-self: flex-start;
    font-size: 12px;
    line-height: 18px;
    opacity: 0.85;
  }
}

.im-video-play {
  align-items: center;
  color: #fff;
  display: flex;
  justify-content: center;
  left: 50%;
  position: absolute;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.35);
  top: 44%;
  transform: translate(-50%, -50%);

  svg {
    filter: drop-shadow(0 1px 4px rgba(0, 0, 0, 0.35));
  }
}

.im-video-meta {
  align-items: center;
  background: linear-gradient(180deg, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.55) 100%);
  bottom: 0;
  box-sizing: border-box;
  color: #fff;
  display: flex;
  font-size: 11px;
  gap: 5px;
  left: 0;
  line-height: 16px;
  padding: 16px 7px 6px;
  position: absolute;
  right: 0;

  img {
    border-radius: 50%;
    flex-shrink: 0;
    height: 16px;
    object-fit: cover;
    width: 16px;
  }

  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.im-read-receipt {
  align-items: center;
  color: var(--im-text-secondary);
  display: flex;
  font-size: 12px;
  gap: 4px;
  line-height: 16px;
  margin-top: 5px;

  img {
    border-radius: 50%;
    height: 16px;
    object-fit: cover;
    width: 16px;
  }
}

.im-composer {
  flex-shrink: 0;
  padding: 6px 12px 10px;
}

.im-send-error {
  color: #fe4a5f;
  font-size: 12px;
  line-height: 16px;
  padding: 0 6px 4px;
}

.im-composer-box {
  align-items: center;
  background: var(--im-composer-bg);
  border-radius: 20px;
  display: flex;
  gap: 8px;
  height: 40px;
  padding: 0 6px 0 14px;
  position: relative;
}

.im-emoji-box {
  width: 100%;
}

.im-composer-input {
  background: transparent;
  border: none;
  color: var(--im-text);
  flex: 1;
  font-family: inherit;
  font-size: 14px;
  line-height: 20px;
  min-width: 0;
  outline: none;

  &::placeholder {
    color: var(--im-search-placeholder);
  }
}

.im-composer-icon {
  align-items: center;
  background: transparent;
  border: none;
  border-radius: 50%;
  color: var(--im-icon);
  cursor: pointer;
  display: inline-flex;
  flex-shrink: 0;
  height: 28px;
  justify-content: center;
  padding: 0;
  width: 28px;

  &:hover {
    background: var(--im-active);
  }
}

.im-send-btn {
  align-items: center;
  background: var(--im-send-disabled);
  border: none;
  border-radius: 50%;
  color: rgba(255, 255, 255, 0.62);
  cursor: not-allowed;
  display: inline-flex;
  flex-shrink: 0;
  height: 28px;
  justify-content: center;
  padding: 0;
  transition: background 0.15s;
  width: 28px;

  &.active {
    background: #fe2c55;
    color: #fff;
    cursor: pointer;
  }
}
</style>