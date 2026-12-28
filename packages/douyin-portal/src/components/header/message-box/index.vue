<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import apis from '@/api/apis'
import type { IImConversation } from '@/api/tyeps/request_response/imMessageRes'
import StartGroupChat from './start-group-chat.vue'

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'need-login'): void
}>()

const loading = ref(false)
const loaded = ref(false)
const errorMsg = ref('')
const needLogin = ref(false)
const conversations = ref<IImConversation[]>([])
const keyword = ref('')
const activeId = ref('')
const expanded = ref(false)
const showGroupChat = ref(false)

let requestSeq = 0

const filteredConversations = computed(() => {
  const q = keyword.value.trim().toLowerCase()
  if (!q) return conversations.value
  return conversations.value.filter((item) => {
    const text = `${item.nickname} ${item.last_message} ${item.unique_id}`.toLowerCase()
    return text.includes(q)
  })
})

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

const handleSelectConversation = (item: IImConversation) => {
  activeId.value = item.conversation_id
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

defineExpose({ refresh })
</script>

<template>
  <div class="im-panel" :class="{ expanded }">
    <div class="im-panel-header">
      <span class="im-title">消息</span>
      <div class="im-header-actions">
        <button
          class="im-icon-btn"
          type="button"
          aria-label="展开聊天窗口"
          @click="expanded = !expanded"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path
              d="M14.5 4H20v5.5M20 4l-8.2 8.2M10 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-4"
              stroke="currentColor"
              stroke-width="1.7"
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
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path
              d="M6 6l12 12M18 6L6 18"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linecap="round"
            />
          </svg>
        </button>
      </div>
    </div>

    <div class="im-search-row">
      <div class="im-search-box">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none">
          <circle
            cx="11"
            cy="11"
            r="6.8"
            stroke="currentColor"
            stroke-width="1.6"
          />
          <path
            d="M16.2 16.2L20.5 20.5"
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
        <svg width="27" height="27" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="10.4" stroke="currentColor" stroke-width="1.5" />
          <path
            d="M12 7.2v9.6M7.2 12h9.6"
            stroke="currentColor"
            stroke-width="1.6"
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
        <button class="im-state-btn" type="button" @click="handleOpenLogin">
          登录
        </button>
      </div>

      <div v-else-if="errorMsg" class="im-state">
        <p>{{ errorMsg }}</p>
        <button class="im-state-btn" type="button" @click="refresh">
          重新加载
        </button>
      </div>

      <div v-else-if="loaded && filteredConversations.length === 0" class="im-state">
        <p>{{ keyword ? '未找到相关会话' : '暂无私信' }}</p>
      </div>

      <template v-else>
        <button
          v-for="item in filteredConversations"
          :key="item.conversation_id"
          class="im-conversation"
          :class="{ active: activeId === item.conversation_id }"
          type="button"
          role="listitem"
          @click="handleSelectConversation(item)"
        >
          <div class="im-avatar">
            <img
              v-if="item.avatar"
              :src="item.avatar"
              alt=""
              loading="lazy"
            />
            <span v-else>{{ (item.nickname || '抖').slice(0, 1) }}</span>
          </div>
          <div class="im-conversation-body">
            <div class="im-conversation-top">
              <span class="im-nickname">{{ item.nickname || '抖音用户' }}</span>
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
  </div>
</template>

<style lang="scss" scoped>
.im-panel {
  background: #1c1e26;
  border-radius: 12px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.45);
  color: rgba(255, 255, 255, 0.9);
  display: flex;
  flex-direction: column;
  font-family: PingFang SC, DFPKingGothicGB-Regular, sans-serif;
  height: min(680px, calc(100vh - 88px));
  overflow: hidden;
  position: fixed;
  right: 30px;
  top: 68px;
  transition: width 0.2s ease;
  width: 380px;
  z-index: 503;

  &.expanded {
    width: min(720px, calc(100vw - 60px));
  }
}

.im-panel-header {
  align-items: center;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  display: flex;
  flex-shrink: 0;
  height: 54px;
  justify-content: space-between;
  padding: 0 16px 0 20px;
}

.im-title {
  font-size: 17px;
  font-weight: 500;
  letter-spacing: 0.3px;
}

.im-header-actions {
  align-items: center;
  display: flex;
  gap: 6px;
}

.im-icon-btn {
  align-items: center;
  background: transparent;
  border: none;
  border-radius: 6px;
  color: rgba(255, 255, 255, 0.78);
  cursor: pointer;
  display: inline-flex;
  height: 30px;
  justify-content: center;
  padding: 0;
  width: 30px;

  &:hover {
    background: rgba(255, 255, 255, 0.08);
    color: #fff;
  }
}

.im-search-row {
  align-items: center;
  display: flex;
  flex-shrink: 0;
  gap: 12px;
  padding: 14px 16px 10px;
}

.im-search-box {
  align-items: center;
  background: #2b2d39;
  border-radius: 8px;
  color: rgba(255, 255, 255, 0.45);
  display: flex;
  flex: 1;
  gap: 8px;
  height: 36px;
  padding: 0 12px;

  &:focus-within {
    box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.18);
  }
}

.im-search-input {
  background: transparent;
  border: none;
  color: rgba(255, 255, 255, 0.9);
  flex: 1;
  font-size: 14px;
  line-height: 20px;
  min-width: 0;
  outline: none;

  &::placeholder {
    color: rgba(255, 255, 255, 0.42);
  }
}

.im-add-btn {
  align-items: center;
  background: transparent;
  border: none;
  border-radius: 50%;
  color: rgba(255, 255, 255, 0.88);
  cursor: pointer;
  display: inline-flex;
  flex-shrink: 0;
  height: 28px;
  justify-content: center;
  padding: 0;
  transition: color 0.15s, transform 0.15s;
  width: 28px;

  &:hover {
    color: #fff;
    transform: scale(1.05);
  }
}

.im-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 4px 0 10px;
  scrollbar-color: rgba(255, 255, 255, 0.18) transparent;
  scrollbar-width: thin;

  &::-webkit-scrollbar {
    width: 5px;
  }

  &::-webkit-scrollbar-thumb {
    background: rgba(255, 255, 255, 0.14);
    border-radius: 3px;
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
  font-family: inherit;
  gap: 12px;
  min-height: 72px;
  padding: 10px 16px;
  position: relative;
  text-align: left;
  transition: background 0.15s;
  width: 100%;

  &::after {
    background: rgba(255, 255, 255, 0.07);
    bottom: 0;
    content: '';
    height: 1px;
    left: 72px;
    position: absolute;
    right: 16px;
  }

  &:hover,
  &.active {
    background: rgba(255, 255, 255, 0.07);
  }

  &:last-child::after {
    display: none;
  }
}

.im-avatar {
  align-items: center;
  background: linear-gradient(135deg, #4d5164, #333645);
  border-radius: 50%;
  color: rgba(255, 255, 255, 0.85);
  display: flex;
  flex-shrink: 0;
  font-size: 17px;
  height: 44px;
  justify-content: center;
  overflow: hidden;
  width: 44px;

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
  margin-bottom: 5px;
}

.im-nickname {
  color: rgba(255, 255, 255, 0.92);
  font-size: 15px;
  font-weight: 500;
  line-height: 21px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.im-time {
  color: rgba(255, 255, 255, 0.34);
  flex-shrink: 0;
  font-size: 12px;
  line-height: 18px;
  margin-left: 10px;
}

.im-preview {
  color: rgba(255, 255, 255, 0.46);
  font-size: 13px;
  line-height: 19px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.im-state {
  align-items: center;
  color: rgba(255, 255, 255, 0.45);
  display: flex;
  flex-direction: column;
  font-size: 14px;
  justify-content: center;
  min-height: 320px;
  padding: 0 24px;

  p {
    margin: 0 0 14px;
  }
}

.im-state-btn {
  background: #fe2c55;
  border: none;
  border-radius: 6px;
  color: #fff;
  cursor: pointer;
  font-size: 13px;
  height: 32px;
  padding: 0 18px;

  &:hover {
    background: #e6254b;
  }
}

.im-skeleton-row {
  align-items: center;
  display: flex;
  gap: 12px;
  min-height: 72px;
  padding: 10px 16px;
}

.skeleton-avatar,
.skeleton-line {
  animation: im-skeleton-pulse 1.2s ease-in-out infinite;
  background: rgba(255, 255, 255, 0.08);
  border-radius: 4px;
}

.skeleton-avatar {
  border-radius: 50%;
  flex-shrink: 0;
  height: 44px;
  width: 44px;
}

.skeleton-lines {
  flex: 1;
}

.skeleton-line {
  height: 12px;
  margin-bottom: 10px;
  width: 60%;

  &.short {
    height: 10px;
    margin-bottom: 0;
    width: 80%;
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
</style>