<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref } from 'vue'
import apis from '@/api/apis'

interface EmojiItem {
  origin_uri: string
  display_name: string
  hide?: number
  emoji_url: {
    uri: string
    url_list: string[]
  }
}

interface StickerItem {
  id?: number | string
  id_str?: string
  display_name?: string
  animate_url?: {
    uri?: string
    url_list?: string[]
  }
  static_url?: {
    uri?: string
    url_list?: string[]
  }
  origin?: {
    uri?: string
    url_list?: string[]
  }
}

interface NormalizedEmoji {
  origin_uri: string
  display_name: string
  emoji_url: {
    uri: string
    url_list: string[]
  }
  is_sticker?: boolean
}

type EmojiTab = 'emoji' | 'gif' | 'like'

const emit = defineEmits(['select-emoji', 'close'])

const activeTab = ref<EmojiTab>('emoji')
const emojiList = ref<NormalizedEmoji[]>([])
const gifList = ref<NormalizedEmoji[]>([])
const likeList = ref<NormalizedEmoji[]>([])

const emojiLoading = ref(false)
const gifLoading = ref(false)
const likeLoading = ref(false)

const emojiLoaded = ref(false)
const gifLoaded = ref(false)
const likeLoaded = ref(false)

const emojiError = ref(false)
const gifError = ref(false)
const likeError = ref(false)

const isSearching = ref(false)
const searchKeyword = ref('')
const searchList = ref<NormalizedEmoji[]>([])
const searchLoading = ref(false)
const searchInputRef = ref<HTMLInputElement | null>(null)
let searchTimer: ReturnType<typeof setTimeout> | null = null
let searchRequestId = 0

const normalizeEmoji = (item: EmojiItem): NormalizedEmoji | null => {
  const url = item?.emoji_url?.url_list?.[0]
  if (!url) return null
  return {
    origin_uri: item.origin_uri || url,
    display_name: item.display_name || '',
    emoji_url: {
      uri: item.emoji_url?.uri || '',
      url_list: [url]
    },
    is_sticker: false
  }
}

const normalizeSticker = (item: StickerItem): NormalizedEmoji | null => {
  const urls =
    item?.animate_url?.url_list?.length
      ? item.animate_url.url_list
      : item?.static_url?.url_list?.length
        ? item.static_url.url_list
        : item?.origin?.url_list || []
  const url = urls[0]
  if (!url) return null
  const id = item.id_str || String(item.id ?? url)
  return {
    origin_uri: id,
    display_name: item.display_name || '',
    emoji_url: {
      uri: item.animate_url?.uri || item.static_url?.uri || item.origin?.uri || '',
      url_list: [url]
    },
    is_sticker: true
  }
}

const getStickerList = (data: any): StickerItem[] => {
  const emoticonData = data?.emoticon_data
  if (!emoticonData) return []
  return emoticonData.stickers || emoticonData.sticker_list || []
}

const loadEmojiList = async () => {
  if (emojiLoading.value || emojiLoaded.value) return
  emojiLoading.value = true
  emojiError.value = false
  try {
    const res: any = await apis.getEmojiList()
    const list = Array.isArray(res?.emoji_list) ? (res.emoji_list as EmojiItem[]) : []
    emojiList.value = list
      .filter((item) => item.hide !== 1)
      .map(normalizeEmoji)
      .filter((item): item is NormalizedEmoji => !!item)
    emojiLoaded.value = true
  } catch {
    emojiError.value = true
  } finally {
    emojiLoading.value = false
  }
}

const loadGifList = async () => {
  if (gifLoading.value || gifLoaded.value) return
  gifLoading.value = true
  gifError.value = false
  try {
    const res: any = await apis.getEmoticonTrending(0, 80)
    gifList.value = getStickerList(res)
      .map(normalizeSticker)
      .filter((item): item is NormalizedEmoji => !!item)
    gifLoaded.value = true
  } catch {
    gifError.value = true
  } finally {
    gifLoading.value = false
  }
}

const loadLikeList = async () => {
  if (likeLoading.value || likeLoaded.value) return
  likeLoading.value = true
  likeError.value = false
  try {
    const res: any = await apis.getCustomStickerList(0, 20)
    const resources = res?.custom_sticker_page_list?.resources || []
    const stickers: StickerItem[] = resources.flatMap(
      (resource: any) => resource?.stickers || []
    )
    likeList.value = stickers
      .map(normalizeSticker)
      .filter((item): item is NormalizedEmoji => !!item)
    likeLoaded.value = true
  } catch {
    likeError.value = true
  } finally {
    likeLoading.value = false
  }
}

const switchTab = (tab: EmojiTab) => {
  activeTab.value = tab
  if (tab === 'emoji') {
    loadEmojiList()
  } else if (tab === 'gif') {
    loadGifList()
  } else if (tab === 'like') {
    loadLikeList()
  }
}

const handleRetry = () => {
  if (activeTab.value === 'emoji') {
    emojiLoaded.value = false
    loadEmojiList()
  } else if (activeTab.value === 'gif') {
    gifLoaded.value = false
    loadGifList()
  } else {
    likeLoaded.value = false
    loadLikeList()
  }
}

const openSearch = async () => {
  isSearching.value = true
  searchKeyword.value = ''
  searchList.value = []
  await nextTick()
  searchInputRef.value?.focus()
}

const closeSearch = () => {
  isSearching.value = false
  searchKeyword.value = ''
  searchList.value = []
}

const runSearch = async (keyword: string) => {
  const requestId = ++searchRequestId
  if (!keyword.trim()) {
    searchList.value = []
    searchLoading.value = false
    return
  }
  searchLoading.value = true
  try {
    const res: any = await apis.searchEmoticon(keyword.trim(), 0)
    if (requestId !== searchRequestId) return
    const list: StickerItem[] = getStickerList(res)
    searchList.value = list
      .map(normalizeSticker)
      .filter((item): item is NormalizedEmoji => !!item)
  } catch {
    if (requestId === searchRequestId) searchList.value = []
  } finally {
    if (requestId === searchRequestId) searchLoading.value = false
  }
}

const handleSearchInput = () => {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    runSearch(searchKeyword.value)
  }, 300)
}

const handleSelectEmoji = (emoji: NormalizedEmoji) => {
  emit('select-emoji', emoji)
}

// 点击表情面板和触发按钮以外的区域关闭面板
const handleClickOutside = (event: MouseEvent) => {
  const target = event.target as HTMLElement | null
  if (
    !target?.closest('.emoji') &&
    !target?.closest('.emoji-icon') &&
    !target?.closest('[data-emoji-trigger]')
  ) {
    emit('close')
  }
}

onMounted(() => {
  loadEmojiList()
  document.addEventListener('click', handleClickOutside)
})

onUnmounted(() => {
  if (searchTimer) clearTimeout(searchTimer)
  document.removeEventListener('click', handleClickOutside)
})
</script>

<template>
  <div class="emoji" @wheel.stop @touchmove.stop>
    <div class="emoji-scroll">
      <template v-if="activeTab === 'emoji'">
        <div
          v-if="emojiList.length"
          class="emoji-list"
          role="listbox"
          aria-label="表情"
        >
          <button
            v-for="emoji in emojiList"
            :key="emoji.origin_uri"
            class="emoji-item"
            type="button"
            role="option"
            :title="emoji.display_name"
            :aria-label="emoji.display_name"
            @click="handleSelectEmoji(emoji)"
          >
            <img
              :src="emoji.emoji_url.url_list[0]"
              :alt="emoji.display_name"
              loading="lazy"
              draggable="false"
            />
          </button>
        </div>
        <button
          v-else-if="emojiError"
          class="emoji-status"
          type="button"
          @click="handleRetry"
        >
          加载失败，点击重试
        </button>
      </template>

      <template v-else-if="activeTab === 'gif'">
        <div v-if="isSearching" class="sticker-search-panel">
          <div class="sticker-search-box">
            <input
              ref="searchInputRef"
              v-model="searchKeyword"
              class="sticker-search-input"
              type="text"
              placeholder="搜索表情"
              @input="handleSearchInput"
              @keydown.esc="closeSearch"
            />
            <button
              class="sticker-search-cancel"
              type="button"
              @click="closeSearch"
            >
              取消
            </button>
          </div>
          <div v-if="searchList.length" class="sticker-grid search-grid">
            <div
              v-for="sticker in searchList"
              :key="sticker.origin_uri"
              class="sticker-tile"
              role="button"
              tabindex="0"
              @click="handleSelectEmoji(sticker)"
            >
              <span class="sticker-tile-inner">
                <img
                  class="sticker-img"
                  :src="sticker.emoji_url.url_list[0]"
                  :alt="sticker.display_name"
                  loading="lazy"
                  draggable="false"
                />
              </span>
            </div>
          </div>
          <p v-else-if="!searchLoading && searchKeyword.trim()" class="sticker-search-empty">
            暂无搜索结果
          </p>
        </div>

        <div v-else class="sticker-grid">
          <div
            class="search-tile"
            role="button"
            tabindex="0"
            aria-label="搜索表情"
            @click="openSearch"
          >
            <svg width="29" height="29" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path
                d="M19.087 20.784A9.559 9.559 0 0 1 13.2 22.8a9.6 9.6 0 1 1 9.6-9.6 9.558 9.558 0 0 1-2.016 5.887l4.065 4.064a1.2 1.2 0 1 1-1.697 1.698l-4.065-4.065zM20.4 13.2a7.2 7.2 0 1 0-14.4 0 7.2 7.2 0 0 0 14.4 0z"
                fill="#fff"
                fill-opacity=".5"
              ></path>
            </svg>
          </div>
          <div
            v-for="sticker in gifList"
            :key="sticker.origin_uri"
            class="sticker-tile"
            role="button"
            tabindex="0"
            @click="handleSelectEmoji(sticker)"
          >
            <span class="sticker-tile-inner">
              <img
                class="sticker-img"
                :src="sticker.emoji_url.url_list[0]"
                :alt="sticker.display_name"
                loading="lazy"
                draggable="false"
              />
            </span>
          </div>
          <button
            v-if="gifError"
            class="emoji-status"
            type="button"
            @click="handleRetry"
          >
            加载失败，点击重试
          </button>
        </div>
      </template>

      <template v-else>
        <div v-if="likeList.length" class="sticker-grid">
          <div
            v-for="sticker in likeList"
            :key="sticker.origin_uri"
            class="sticker-tile"
            role="button"
            tabindex="0"
            @click="handleSelectEmoji(sticker)"
          >
            <span class="sticker-tile-inner">
              <img
                class="sticker-img"
                :src="sticker.emoji_url.url_list[0]"
                :alt="sticker.display_name"
                loading="lazy"
                draggable="false"
              />
            </span>
          </div>
        </div>
        <button
          v-else-if="likeError"
          class="emoji-status"
          type="button"
          @click="handleRetry"
        >
          加载失败，点击重试
        </button>
      </template>
    </div>

    <div class="emoji-tabs" role="tablist" aria-label="表情分类">
      <button
        class="emoji-tab"
        :class="{ active: activeTab === 'emoji' }"
        type="button"
        role="tab"
        :aria-selected="activeTab === 'emoji'"
        aria-label="表情"
        title="表情"
        @click="switchTab('emoji')"
      >
        <svg width="36" height="36" fill="none" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36">
          <path
            fill-rule="evenodd"
            clip-rule="evenodd"
            d="M27 18a9 9 0 1 1-18 0 9 9 0 0 1 18 0zm-9 11c6.075 0 11-4.925 11-11S24.075 7 18 7 7 11.925 7 18s4.925 11 11 11zm-2-13.5c0 1.105-.672 2-1.5 2s-1.5-.895-1.5-2 .672-2 1.5-2 1.5.895 1.5 2zm5.5 2c.828 0 1.5-.895 1.5-2s-.672-2-1.5-2-1.5.895-1.5 2 .672 2 1.5 2zM18 22.03c-1.657 0-3-.96-3-2.143 0-1.183 6-1.183 6 0 0 1.184-1.343 2.143-3 2.143z"
            fill="currentColor"
          ></path>
        </svg>
      </button>
      <button
        class="emoji-tab"
        :class="{ active: activeTab === 'gif' }"
        type="button"
        role="tab"
        :aria-selected="activeTab === 'gif'"
        aria-label="GIF"
        title="GIF"
        @click="switchTab('gif')"
      >
        <svg width="36" height="36" fill="none" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36">
          <path
            fill-rule="evenodd"
            clip-rule="evenodd"
            d="M27.167 18a9.167 9.167 0 1 1-18.334 0 9.167 9.167 0 0 1 18.334 0zM29 18c0 6.075-4.925 11-11 11S7 24.075 7 18 11.925 7 18 7s11 4.925 11 11zm-12.083 2.996a4.977 4.977 0 0 1-1.325.513c-.46.105-.93.158-1.409.158-.51 0-.979-.086-1.408-.257-.43-.17-.801-.414-1.114-.729a3.46 3.46 0 0 1-.737-1.163A4.256 4.256 0 0 1 10.667 18c0-.559.086-1.064.257-1.518.178-.453.424-.838.737-1.153a3.163 3.163 0 0 1 1.114-.74c.43-.17.899-.256 1.408-.256.522 0 1 .07 1.436.207a2.73 2.73 0 0 1 1.16.69l-1.012 1.183a2.02 2.02 0 0 0-.663-.493c-.246-.111-.552-.167-.92-.167-.308 0-.587.056-.838.167-.246.112-.458.27-.636.473a2.092 2.092 0 0 0-.414.71 2.817 2.817 0 0 0-.138.897c0 .328.046.63.138.907.098.27.236.506.414.71.178.197.39.351.635.463.252.111.531.167.838.167.313 0 .583-.036.81-.108.227-.079.409-.158.543-.237V18.77h-1.169v-1.42h2.55v3.647zm1.246-6.485h1.436v6.978h-1.436v-6.978zm7.17 0h-4.372v6.978h1.436v-2.72h2.715v-1.42h-2.715V15.93h2.936v-1.42z"
            fill="currentColor"
          ></path>
        </svg>
      </button>
      <button
        class="emoji-tab"
        :class="{ active: activeTab === 'like' }"
        type="button"
        role="tab"
        :aria-selected="activeTab === 'like'"
        aria-label="喜爱"
        title="喜爱"
        @click="switchTab('like')"
      >
        <svg width="36" height="36" fill="none" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36">
          <path
            fill-rule="evenodd"
            clip-rule="evenodd"
            d="M13.752 10.187a4.565 4.565 0 0 0-4.56 4.765c.001.046 0 .093-.004.139.025.826.372 1.784 1.015 2.835.66 1.079 1.577 2.17 2.586 3.197 1.933 1.97 4.103 3.605 5.146 4.352 1.043-.747 3.213-2.383 5.146-4.352 1.01-1.027 1.927-2.118 2.586-3.197.643-1.05.99-2.009 1.015-2.835a1.096 1.096 0 0 1-.003-.14 4.565 4.565 0 0 0-7.936-3.274 1.094 1.094 0 0 1-1.616 0 4.55 4.55 0 0 0-3.375-1.49zm15.116 4.74l.002.071c0 1.415-.567 2.81-1.337 4.069-.777 1.271-1.817 2.495-2.891 3.589-2.15 2.188-4.544 3.966-5.57 4.694a1.956 1.956 0 0 1-2.274 0c-1.026-.728-3.42-2.506-5.57-4.694-1.074-1.094-2.114-2.318-2.891-3.589C7.567 17.807 7 16.413 7 14.998c0-.023 0-.047.002-.07A6.752 6.752 0 0 1 17.935 9.45a6.752 6.752 0 0 1 10.933 5.476z"
            fill="currentColor"
          ></path>
        </svg>
      </button>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.emoji {
  position: absolute;
  left: 0;
  bottom: calc(100% + 8px);
  z-index: 80;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: 100%;
  height: 295px;
  overflow: hidden;
  color: #fff;
  background: #252632;
  border-radius: 12px;
  outline: none;
  box-shadow: 0 0 24px rgba(0, 0, 0, 0.4);
}

.emoji-scroll {
  flex: 1 1 auto;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.24) transparent;

  &::-webkit-scrollbar {
    width: 6px;
  }

  &::-webkit-scrollbar-thumb {
    background: rgba(255, 255, 255, 0.24);
    border-radius: 3px;
  }

  &::-webkit-scrollbar-track {
    background: transparent;
  }
}

.emoji-list {
  display: flex;
  flex-wrap: wrap;
  box-sizing: border-box;
  width: 442px;
  max-width: 100%;
  padding: 8px 0 0 8px;
}

.emoji-item {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: 40px;
  height: 40px;
  padding: 8px;
  margin: 0;
  background: transparent;
  border: 0;
  border-radius: 8px;
  cursor: pointer;
  transition: background-color 0.12s ease;

  &:hover {
    background: rgba(255, 255, 255, 0.08);
  }

  img {
    display: block;
    width: 24px;
    height: 24px;
    object-fit: contain;
    pointer-events: none;
  }
}

.sticker-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  box-sizing: border-box;
  width: 100%;
  padding: 12px;
}

.sticker-tile {
  position: relative;
  display: block;
  box-sizing: border-box;
  width: 100%;
  padding-top: 100%;
  border-radius: 8px;
  cursor: pointer;
}

.sticker-tile-inner {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
}

.sticker-img {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 8px;
  object-fit: contain;
  pointer-events: none;
}

.search-tile {
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 1 / 1;
  background: #41424c;
  border-radius: 8px;
  cursor: pointer;

  svg {
    display: block;
    pointer-events: none;
  }
}

.sticker-search-panel {
  min-height: 100%;
}

.sticker-search-box {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 12px 0;
}

.sticker-search-input {
  flex: 1;
  min-width: 0;
  height: 32px;
  padding: 0 12px;
  color: #fff;
  font-size: 13px;
  line-height: 32px;
  background: #41424c;
  border: 0;
  border-radius: 8px;
  outline: none;

  &::placeholder {
    color: rgba(255, 255, 255, 0.4);
  }
}

.sticker-search-cancel {
  flex: 0 0 auto;
  padding: 0;
  color: rgba(255, 255, 255, 0.65);
  font-size: 13px;
  background: transparent;
  border: 0;
  cursor: pointer;
}

.search-grid {
  padding-top: 12px;
}

.sticker-search-empty {
  margin: 32px 0 0;
  color: rgba(255, 255, 255, 0.4);
  font-size: 13px;
  text-align: center;
}

.emoji-status {
  display: block;
  margin: 96px auto 0;
  padding: 0;
  color: rgba(255, 255, 255, 0.5);
  font-size: 13px;
  background: transparent;
  border: 0;
  cursor: pointer;
}

.emoji-tabs {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  box-sizing: border-box;
  height: 40px;
  padding: 2px 10px;
  background: #252632;
}

.emoji-tab {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
  margin: 0 8px 0 0;
  color: rgba(255, 255, 255, 0.5);
  background: transparent;
  border: 0;
  cursor: pointer;
  transition: color 0.12s ease;

  svg {
    display: block;
    width: 36px;
    height: 36px;
  }

  &:hover {
    color: rgba(255, 255, 255, 0.75);
  }

  &.active {
    color: #fe2c55;
  }
}
</style>