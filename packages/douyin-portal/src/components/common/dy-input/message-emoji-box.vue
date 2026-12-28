<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import emojiList from './emojiList'

interface EmojiItem {
  origin_uri: string
  display_name: string
  hide: number
  emoji_url: {
    uri: string
    url_list: string[]
  }
}

type EmojiTab = 'all' | 'common' | 'love' | 'gif'

const emit = defineEmits(['select-emoji', 'close'])

const activeTab = ref<EmojiTab>('all')
const fullList = emojiList as EmojiItem[]

const LOVE_KEYS = [
  '爱心',
  '比心',
  '喜欢',
  '爱',
  '吻',
  '心',
  '抱',
  '玫瑰',
  '情书',
  '戒指',
  'iloveyou',
  'kiss'
]
const GIF_KEYS = [
  '烟花',
  '干杯',
  '撒花',
  '鼓掌',
  '打call',
  '比心',
  '飞吻',
  '开心',
  '大笑',
  '耶',
  '奋斗',
  '胜利',
  '击掌',
  '碰拳',
  '送心',
  '加油'
]

const tabs: { id: EmojiTab; label: string }[] = [
  { id: 'all', label: '表情' },
  { id: 'common', label: '常用' },
  { id: 'love', label: '喜爱' },
  { id: 'gif', label: 'GIF' }
]

const matchesKeys = (emoji: EmojiItem, keys: string[]) => {
  const name = emoji.display_name.toLowerCase()
  return keys.some((key) => name.includes(key.toLowerCase()))
}

const currentList = computed(() => {
  if (activeTab.value === 'common') return fullList.slice(0, 40)
  if (activeTab.value === 'love') {
    const list = fullList.filter((emoji) => matchesKeys(emoji, LOVE_KEYS))
    return list.length ? list : fullList.slice(0, 16)
  }
  if (activeTab.value === 'gif') {
    const list = fullList.filter((emoji) => matchesKeys(emoji, GIF_KEYS))
    return list.length ? list : fullList.slice(0, 16)
  }
  return fullList
})

const getEmojiLabel = (emoji: EmojiItem) =>
  emoji.display_name.replace(/^\[|\]$/g, '')

const handleSelectEmoji = (emoji: EmojiItem) => {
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
  document.addEventListener('click', handleClickOutside)
})

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside)
})
</script>

<template>
  <div class="emoji" @wheel.stop @touchmove.stop>
    <div class="emoji-content">
      <div class="emoji-list" role="listbox" aria-label="表情">
        <button
          v-for="emoji in currentList"
          :key="emoji.origin_uri"
          class="emoji-item"
          type="button"
          role="option"
          :title="getEmojiLabel(emoji)"
          @click="handleSelectEmoji(emoji)"
        >
          <span class="emoji-img-wrap">
            <img
              :src="emoji.emoji_url.url_list[0]"
              :alt="emoji.display_name"
              loading="lazy"
              draggable="false"
            />
          </span>
          <span class="emoji-name">{{ getEmojiLabel(emoji) }}</span>
        </button>
      </div>
    </div>

    <div class="emoji-tabs" role="tablist" aria-label="表情分类">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        class="emoji-tab"
        :class="{ active: activeTab === tab.id }"
        type="button"
        role="tab"
        :aria-selected="activeTab === tab.id"
        :aria-label="tab.label"
        :title="tab.label"
        @click="activeTab = tab.id"
      >
        <svg
          v-if="tab.id === 'all'"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
        >
          <path
            d="M12 2.6a9.4 9.4 0 100 18.8 9.4 9.4 0 000-18.8zm-3.4 6.6a1.35 1.35 0 110 2.7 1.35 1.35 0 010-2.7zm6.8 0a1.35 1.35 0 110 2.7 1.35 1.35 0 010-2.7zM7.3 13.7h9.4a4.9 4.9 0 01-9.4 0z"
            fill="currentColor"
          />
        </svg>
        <svg
          v-else-if="tab.id === 'common'"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
        >
          <circle cx="12" cy="12" r="8.8" stroke="currentColor" stroke-width="1.6" />
          <circle cx="8.8" cy="10" r="1.15" fill="currentColor" />
          <circle cx="15.2" cy="10" r="1.15" fill="currentColor" />
          <path
            d="M8.2 14.1c.9 1.5 2.2 2.2 3.8 2.2s2.9-.7 3.8-2.2"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
          />
        </svg>
        <svg
          v-else-if="tab.id === 'love'"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
        >
          <path
            d="M12 20.2l-1.35-1.22C5.9 14.65 3.2 12.2 3.2 8.95 3.2 6.45 5.15 4.5 7.65 4.5c1.45 0 2.85.68 3.75 1.75L12 6.9l.6-.65c.9-1.07 2.3-1.75 3.75-1.75 2.5 0 4.45 1.95 4.45 4.45 0 3.25-2.7 5.7-7.45 10.03L12 20.2z"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linejoin="round"
          />
        </svg>
        <svg v-else width="24" height="24" viewBox="0 0 24 24" fill="none">
          <rect
            x="2.4"
            y="5.4"
            width="19.2"
            height="13.2"
            rx="3"
            stroke="currentColor"
            stroke-width="1.6"
          />
          <text
            x="12"
            y="14.7"
            text-anchor="middle"
            font-size="6.6"
            font-family="Arial, sans-serif"
            font-weight="700"
            fill="currentColor"
          >
            GIF
          </text>
        </svg>
      </button>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.emoji {
  --emoji-bg: #ffffff;
  --emoji-card-bg: #f7f7f8;
  --emoji-card-hover: #efeff1;
  --emoji-tab-bg: #f2f2f3;
  --emoji-text: #161823;
  --emoji-label: #5c5d66;
  --emoji-muted: #8a8b94;
  --emoji-border: rgba(22, 24, 35, 0.06);
  --emoji-shadow: 0 12px 40px rgba(0, 0, 0, 0.16);

  position: absolute;
  left: 0;
  bottom: calc(100% + 8px);
  z-index: 80;
  display: flex;
  flex-direction: column;
  width: min(440px, 100%);
  height: 414px;
  max-height: min(414px, 62vh);
  overflow: hidden;
  color: var(--emoji-text);
  background: var(--emoji-bg);
  border: 1px solid var(--emoji-border);
  border-radius: 16px;
  outline: none;
  box-shadow: var(--emoji-shadow);
}

.emoji-content {
  flex: 1;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.18) transparent;
}

.emoji-list {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  padding: 12px;
  user-select: none;
}

.emoji-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 132px;
  padding: 10px 6px 8px;
  color: inherit;
  font: inherit;
  background: var(--emoji-card-bg);
  border: 0;
  border-radius: 12px;
  cursor: pointer;
  transition: background-color 0.15s ease, transform 0.15s ease;

  &:hover {
    background: var(--emoji-card-hover);
    transform: translateY(-1px);
  }

  &:active {
    transform: scale(0.97);
  }
}

.emoji-img-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 72px;
  height: 72px;
  flex-shrink: 0;

  img {
    display: block;
    width: 68px;
    height: 68px;
    object-fit: contain;
    pointer-events: none;
  }
}

.emoji-name {
  display: block;
  max-width: 100%;
  margin-top: 8px;
  overflow: hidden;
  color: var(--emoji-label);
  font-size: 13px;
  line-height: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.emoji-tabs {
  display: flex;
  align-items: center;
  justify-content: space-around;
  flex-shrink: 0;
  height: 54px;
  padding: 0 24px;
  background: var(--emoji-tab-bg);
  border-top: 1px solid var(--emoji-border);
}

.emoji-tab {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 46px;
  height: 40px;
  padding: 0;
  color: var(--emoji-muted);
  background: transparent;
  border: 0;
  border-radius: 10px;
  cursor: pointer;
  transition: color 0.15s ease, background-color 0.15s ease;

  &:hover {
    color: var(--emoji-text);
    background: rgba(128, 128, 140, 0.1);
  }

  &.active {
    color: var(--emoji-text);
  }
}

html[dark] .emoji {
  --emoji-bg: #252632;
  --emoji-card-bg: #33343f;
  --emoji-card-hover: #3d3f4b;
  --emoji-tab-bg: #20212b;
  --emoji-text: #e9e9eb;
  --emoji-label: #c7c8d0;
  --emoji-muted: #787880;
  --emoji-border: rgba(255, 255, 255, 0.05);
  --emoji-shadow: 0 12px 40px rgba(0, 0, 0, 0.4);
}
</style>