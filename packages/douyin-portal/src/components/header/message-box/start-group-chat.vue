<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import apis from '@/api/apis'
import type { IImContact } from '@/api/tyeps/request_response/imMessageRes'

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'created', conversationId?: string): void
}>()

const keyword = ref('')
const users = ref<IImContact[]>([])
const loading = ref(false)
const errorMsg = ref('')
const selectedUid = ref('')
const creating = ref(false)
let searchTimer: ReturnType<typeof setTimeout> | undefined
let requestSeq = 0

const fetchContacts = async () => {
  const seq = ++requestSeq
  loading.value = true
  errorMsg.value = ''
  try {
    const res = await apis.getImContacts({
      count: 50,
      keyword: keyword.value.trim() || undefined
    })
    if (seq !== requestSeq) return
    if (res?.status_code === 8) {
      errorMsg.value = '请先登录'
      users.value = []
      return
    }
    if (res?.status_code !== 0) {
      throw new Error(res?.status_msg || '联系人加载失败')
    }
    users.value = res.users || []
    if (
      selectedUid.value &&
      !users.value.some((user) => user.uid === selectedUid.value)
    ) {
      selectedUid.value = ''
    }
  } catch (error) {
    if (seq !== requestSeq) return
    console.error('获取发起群聊联系人失败:', error)
    users.value = []
    errorMsg.value = '联系人加载失败，请重试'
  } finally {
    if (seq === requestSeq) loading.value = false
  }
}

const handleClose = () => {
  if (creating.value) return
  emit('close')
}

const handleMaskMouseDown = (event: MouseEvent) => {
  event.stopPropagation()
}

const handleMaskClick = (event: MouseEvent) => {
  event.stopPropagation()
  if (event.target === event.currentTarget) handleClose()
}

const handlePublicGroup = () => {
  ElMessage.info('公开群创建暂未开放')
}

const handleSelect = (user: IImContact) => {
  selectedUid.value = selectedUid.value === user.uid ? '' : user.uid
}

const handleCreate = async () => {
  if (!selectedUid.value || creating.value) return
  creating.value = true
  try {
    const res = await apis.createImConversation(selectedUid.value)
    if (res?.status_code === 0) {
      ElMessage.success('已发起群聊')
      emit('created', res.conversation?.conversation_id)
    } else {
      ElMessage.error(res?.status_msg || '发起群聊失败，请稍后重试')
    }
  } catch (error) {
    console.error('发起群聊失败:', error)
    ElMessage.error('发起群聊失败，请稍后重试')
  } finally {
    creating.value = false
  }
}

const handleKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') handleClose()
}

watch(keyword, () => {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    fetchContacts()
  }, 250)
})

onMounted(() => {
  fetchContacts()
  window.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer)
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <Teleport to="body">
    <div
      class="group-chat-mask"
      @mousedown="handleMaskMouseDown"
      @click="handleMaskClick"
    >
      <div class="group-chat-modal" role="dialog" aria-modal="true">
        <div class="group-chat-header">
          <span class="group-chat-title">发起群聊</span>
          <button
            class="group-chat-close"
            type="button"
            aria-label="关闭"
            @click="handleClose"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path
                d="M6 6l12 12M18 6L6 18"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
              />
            </svg>
          </button>
        </div>

        <button class="public-group-card" type="button" @click="handlePublicGroup">
          <span class="public-group-icon">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <path
                d="M11.2 5.3C8.9 3.8 5.5 5.1 5.1 8c-.3 2.3 1.2 4.3 3.3 5.2l-1.2 2.7 4.2-1.7c3-.4 5.3-2.9 5-5.7-.2-1.7-1.8-3-3.8-3-.5 0-.9.1-1.4.3z"
                fill="#fff"
              />
              <path
                d="M16.8 8.4l.7 1.9 1.9.7-1.9.7-.7 1.9-.7-1.9-1.9-.7 1.9-.7.7-1.9z"
                fill="#2f313d"
              />
            </svg>
          </span>
          <span class="public-group-info">
            <span class="public-group-name">创建公开群</span>
            <span class="public-group-desc">支持更多群成员人数，可公开展示</span>
          </span>
          <svg class="public-group-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path
              d="M9 5l7 7-7 7"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </button>

        <div class="invite-label">邀请互相关注的人建群</div>

        <div class="contact-box">
          <div class="contact-search">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none">
              <circle cx="11" cy="11" r="6.8" stroke="currentColor" stroke-width="1.6" />
              <path
                d="M16.2 16.2L20.5 20.5"
                stroke="currentColor"
                stroke-width="1.6"
                stroke-linecap="round"
              />
            </svg>
            <input
              v-model="keyword"
              type="text"
              placeholder="搜索用户名字"
              autocomplete="off"
            />
          </div>

          <div class="contact-list">
            <div v-if="loading" class="contact-state">加载中...</div>
            <div v-else-if="errorMsg" class="contact-state">{{ errorMsg }}</div>
            <div v-else-if="users.length === 0" class="contact-state">
              {{ keyword ? '未找到相关用户' : '暂无可邀请的好友' }}
            </div>
            <template v-else>
              <button
                v-for="user in users"
                :key="user.uid"
                class="contact-item"
                type="button"
                @click="handleSelect(user)"
              >
                <span class="contact-avatar">
                  <img
                    v-if="user.avatar"
                    :src="user.avatar"
                    alt=""
                    loading="lazy"
                  />
                  <span v-else>{{ (user.nickname || '抖').slice(0, 1) }}</span>
                </span>
                <span class="contact-name">{{ user.nickname || '抖音用户' }}</span>
                <span
                  class="contact-radio"
                  :class="{ checked: selectedUid === user.uid }"
                >
                  <svg
                    v-if="selectedUid === user.uid"
                    width="12"
                    height="12"
                    viewBox="0 0 16 16"
                    fill="none"
                  >
                    <path
                      d="M3.2 8.2l3 3 6.4-6.4"
                      stroke="#fff"
                      stroke-width="2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                  </svg>
                </span>
              </button>
            </template>
          </div>
        </div>

        <button
          class="group-chat-submit"
          type="button"
          :disabled="!selectedUid || creating"
          @click="handleCreate"
        >
          {{ creating ? '发起中...' : '发起群聊' }}
        </button>
      </div>
    </div>
  </Teleport>
</template>

<style lang="scss" scoped>
.group-chat-mask {
  align-items: center;
  background: rgba(0, 0, 0, 0.55);
  display: flex;
  inset: 0;
  justify-content: center;
  position: fixed;
  z-index: 3000;
}

.group-chat-modal {
  --gc-bg: #fff;
  --gc-text: #161823;
  --gc-text-secondary: #73747b;
  --gc-text-muted: rgba(22, 24, 35, 0.45);
  --gc-card-bg: #f7f7f8;
  --gc-card-hover: #f0f0f2;
  --gc-card-border: rgba(22, 24, 35, 0.06);
  --gc-icon-bg: #3a3c49;
  --gc-box-bg: #f7f7f8;
  --gc-line: rgba(22, 24, 35, 0.08);
  --gc-hover: rgba(22, 24, 35, 0.05);
  --gc-close-bg: rgba(22, 24, 35, 0.08);
  --gc-close-hover: rgba(22, 24, 35, 0.14);
  --gc-radio: rgba(22, 24, 35, 0.3);
  --gc-disabled-bg: #e4e4e6;
  --gc-disabled-text: rgba(22, 24, 35, 0.34);
  --gc-avatar-bg: linear-gradient(135deg, #e4e4e6, #cfcfd3);
  --gc-avatar-text: #5c5d66;
  --gc-shadow: 0 12px 40px rgba(0, 0, 0, 0.18);

  background: var(--gc-bg);
  border-radius: 12px;
  box-shadow: var(--gc-shadow);
  box-sizing: border-box;
  color: var(--gc-text);
  font-family: PingFang SC, DFPKingGothicGB-Regular, sans-serif;
  padding: 20px 18px 16px;
  width: 360px;
  max-width: calc(100vw - 32px);
}

html[dark] .group-chat-modal {
  --gc-bg: #252632;
  --gc-text: #e9e9eb;
  --gc-text-secondary: #787880;
  --gc-text-muted: rgba(255, 255, 255, 0.42);
  --gc-card-bg: #2b2d3a;
  --gc-card-hover: #343645;
  --gc-card-border: rgba(255, 255, 255, 0.06);
  --gc-icon-bg: #3a3c49;
  --gc-box-bg: #1e1f2a;
  --gc-line: rgba(255, 255, 255, 0.06);
  --gc-hover: rgba(255, 255, 255, 0.05);
  --gc-close-bg: rgba(255, 255, 255, 0.12);
  --gc-close-hover: rgba(255, 255, 255, 0.2);
  --gc-radio: rgba(255, 255, 255, 0.3);
  --gc-disabled-bg: #383a46;
  --gc-disabled-text: rgba(255, 255, 255, 0.38);
  --gc-avatar-bg: linear-gradient(135deg, #4d5164, #333645);
  --gc-avatar-text: #e9e9eb;
  --gc-shadow: 0 12px 40px rgba(0, 0, 0, 0.5);
}

.group-chat-header {
  align-items: center;
  display: flex;
  justify-content: space-between;
  margin-bottom: 16px;
}

.group-chat-title {
  font-size: 17px;
  font-weight: 600;
  letter-spacing: 0.3px;
}

.group-chat-close {
  align-items: center;
  background: var(--gc-close-bg);
  border: none;
  border-radius: 50%;
  color: var(--gc-text);
  cursor: pointer;
  display: inline-flex;
  height: 28px;
  justify-content: center;
  padding: 0;
  width: 28px;

  &:hover {
    background: var(--gc-close-hover);
  }
}

.public-group-card {
  align-items: center;
  background: var(--gc-card-bg);
  border: 1px solid var(--gc-card-border);
  border-radius: 10px;
  color: inherit;
  cursor: pointer;
  display: flex;
  font-family: inherit;
  padding: 14px;
  text-align: left;
  transition: background 0.15s;
  width: 100%;

  &:hover {
    background: var(--gc-card-hover);
  }
}

.public-group-icon {
  align-items: center;
  background: var(--gc-icon-bg);
  border-radius: 50%;
  display: inline-flex;
  flex-shrink: 0;
  height: 44px;
  justify-content: center;
  margin-right: 12px;
  width: 44px;
}

.public-group-info {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.public-group-name {
  color: var(--gc-text);
  font-size: 15px;
  font-weight: 500;
  line-height: 21px;
  margin-bottom: 3px;
}

.public-group-desc {
  color: var(--gc-text-muted);
  font-size: 12px;
  line-height: 17px;
}

.public-group-arrow {
  color: var(--gc-text-muted);
  flex-shrink: 0;
  margin-left: 8px;
}

.invite-label {
  color: var(--gc-text-muted);
  font-size: 12px;
  line-height: 18px;
  margin: 16px 0 10px 4px;
}

.contact-box {
  background: var(--gc-box-bg);
  border-radius: 10px;
  overflow: hidden;
}

.contact-search {
  align-items: center;
  border-bottom: 1px solid var(--gc-line);
  color: var(--gc-text-muted);
  display: flex;
  gap: 8px;
  height: 44px;
  padding: 0 14px;

  input {
    background: transparent;
    border: none;
    color: var(--gc-text);
    flex: 1;
    font-family: inherit;
    font-size: 14px;
    outline: none;

    &::placeholder {
      color: var(--gc-text-muted);
    }
  }
}

.contact-list {
  max-height: 292px;
  min-height: 120px;
  overflow-y: auto;
  scrollbar-color: var(--gc-radio) transparent;
  scrollbar-width: thin;

  &::-webkit-scrollbar {
    width: 5px;
  }

  &::-webkit-scrollbar-thumb {
    background: var(--gc-radio);
    border-radius: 3px;
  }
}

.contact-state {
  align-items: center;
  color: var(--gc-text-muted);
  display: flex;
  font-size: 13px;
  justify-content: center;
  min-height: 120px;
  padding: 0 16px;
}

.contact-item {
  align-items: center;
  appearance: none;
  background: transparent;
  border: none;
  color: inherit;
  cursor: pointer;
  display: flex;
  font-family: inherit;
  gap: 12px;
  height: 58px;
  padding: 0 14px;
  text-align: left;
  transition: background 0.15s;
  width: 100%;

  &:hover {
    background: var(--gc-hover);
  }
}

.contact-avatar {
  align-items: center;
  background: var(--gc-avatar-bg);
  border-radius: 50%;
  color: var(--gc-avatar-text);
  display: inline-flex;
  flex-shrink: 0;
  font-size: 15px;
  height: 38px;
  justify-content: center;
  overflow: hidden;
  width: 38px;

  img {
    height: 100%;
    object-fit: cover;
    width: 100%;
  }
}

.contact-name {
  color: var(--gc-text);
  flex: 1;
  font-size: 14px;
  font-weight: 400;
  line-height: 20px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.contact-radio {
  align-items: center;
  border: 1.5px solid var(--gc-radio);
  border-radius: 50%;
  box-sizing: border-box;
  display: inline-flex;
  flex-shrink: 0;
  height: 18px;
  justify-content: center;
  transition: border-color 0.15s, background 0.15s;
  width: 18px;

  &.checked {
    background: #fe2c55;
    border-color: #fe2c55;
  }
}

.group-chat-submit {
  background: #fe2c55;
  border: none;
  border-radius: 8px;
  color: #fff;
  cursor: pointer;
  font-family: inherit;
  font-size: 14px;
  font-weight: 500;
  height: 40px;
  margin-top: 14px;
  transition: background 0.15s;
  width: 100%;

  &:hover:not(:disabled) {
    background: #e6254b;
  }

  &:disabled {
    background: var(--gc-disabled-bg);
    color: var(--gc-disabled-text);
    cursor: not-allowed;
  }
}
</style>