<script setup lang="ts">
import type { Word } from '@/api/types/request-response/searchResponse'
import { escapeHtml, escapeRegExp } from '@/utils/html'

const props = defineProps({
  searchData: {
    type: Array as () => Word[],
    required: true
  },
  query: {
    type: String,
    required: true
  }
})

const emit = defineEmits<{
  (e: 'search', word: string): void
}>()

const handleSelect = (item: Word) => {
  if (item.word) emit('search', item.word)
}

// 按完整关键词高亮（避免把关键词拆成单字匹配），文本做 HTML 转义
const highlightText = (text: string, query: string): string => {
  if (!query) return escapeHtml(text)
  const parts = text.split(new RegExp(`(${escapeRegExp(query)})`, 'gi'))
  return parts
    .map((part, index) =>
      index % 2 === 1
        ? `<span class="highlight-text">${escapeHtml(part)}</span>`
        : part
          ? `<span class="default-margin">${escapeHtml(part)}</span>`
          : ''
    )
    .join('')
}
</script>

<template>
  <div class="sidebar-content">
    <div class="sidebar-title">相关搜索</div>
    <ul class="sidebar-list">
      <li
        class="sidebar-item"
        v-for="(item, index) in props.searchData"
        :key="item.id || `${item.word}-${index}`"
        @click="handleSelect(item)"
      >
        <svg-icon icon="sider-search" class="sidebar-item-icon" />
        <span v-html="highlightText(item.word, query)"></span>
      </li>
    </ul>
  </div>
</template>

<style lang="scss" scoped>
.sidebar-content {
  position: fixed;
  top: 68px;
  margin-top: 90px;
  .sidebar-title {
    font-size: 18px;
    margin-bottom: 16px;
    margin-left: 4px;

    color: var(--color-text-t1);
    font-weight: 500;
    line-height: 26px;
  }
  .sidebar-list {
    align-items: flex-start;
    display: flex;
    flex-direction: column;

    .sidebar-item {
      border-radius: 6px;
      color: var(--color-text-t1);
      cursor: pointer;
      font-size: 14px;
      font-weight: 400;
      height: 36px;
      line-height: 24px;
      max-width: 100%;
      overflow: hidden;
      padding: 6px 12px 6px 2px;
      text-overflow: ellipsis;
      -webkit-user-select: none;
      -ms-user-select: none;
      user-select: none;
      white-space: nowrap;
      width: 100%;

      &:hover {
        background-color: var(--color-fill-hover);
      }

      .sidebar-item-icon {
        width: 24px;
        height: 24px;
        color: var(--color-text-t4);
        margin-top: -3px;
      }
      :deep(.highlight-text) {
        color: var(--color-text-t3);
      }
    }
    :deep(.default-margin) {
      margin-right: 1px;
    }
  }
}
</style>
