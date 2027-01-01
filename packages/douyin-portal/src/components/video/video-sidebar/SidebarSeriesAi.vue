<script setup lang="ts">
import { computed } from 'vue'
import { useSidebarStore } from '@/stores/sidebar'

const sidebarStore = useSidebarStore()

const seriesInfo = computed(() => sidebarStore.currentSeries || {})

const aiSummary = computed(() => {
  const desc = String(seriesInfo.value?.desc || '').trim()
  return desc || '暂无剧情简介'
})

const seriesTags = computed<string[]>(() => {
  const info = seriesInfo.value || {}
  const tags: string[] = []
  const push = (arr: any) => {
    if (!Array.isArray(arr)) return
    arr.forEach((tag) => {
      const name = typeof tag === 'string' ? tag : tag?.name
      if (name && !tags.includes(String(name))) tags.push(String(name))
    })
  }
  push(info.series_content_types_new)
  push(info.series_content_types)
  return tags.slice(0, 6)
})
</script>

<template>
  <div class="sidebar-series-ai">
    <div class="sa-ai-card">
      <div class="sa-ai-card-title">
        <span class="sa-ai-spark">✦</span>
        AI 智能总结
      </div>
      <p class="sa-ai-summary">{{ aiSummary }}</p>
      <div v-if="seriesTags.length" class="sa-ai-tags">
        <span v-for="tag in seriesTags" :key="tag" class="sa-ai-tag">{{ tag }}</span>
      </div>
      <div class="sa-ai-note">内容由 AI 基于短剧简介生成，仅供观看参考</div>
    </div>
  </div>
</template>

<style scoped>
.sidebar-series-ai {
  padding: 16px;
  box-sizing: border-box;
  height: 100%;
  overflow-y: auto;
  scrollbar-width: none;
}

.sidebar-series-ai::-webkit-scrollbar {
  display: none;
}

.sa-ai-card {
  padding: 14px;
  border-radius: 8px;
  background: var(--color-secondary-default, rgba(255, 255, 255, 0.08));
}

.sa-ai-card-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text-t1, rgba(255, 255, 255, 1));
}

.sa-ai-spark {
  color: #fe2c55;
}

.sa-ai-summary {
  margin: 10px 0 0;
  font-size: 13px;
  line-height: 21px;
  color: var(--color-text-t2, rgba(255, 255, 255, 0.75));
  white-space: pre-wrap;
  word-break: break-word;
}

.sa-ai-tags {
  margin-top: 12px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.sa-ai-tag {
  padding: 3px 8px;
  border-radius: 4px;
  background: var(--color-secondary-default, rgba(255, 255, 255, 0.08));
  color: var(--color-text-t3, rgba(255, 255, 255, 0.5));
  font-size: 11px;
}

.sa-ai-note {
  margin-top: 12px;
  font-size: 11px;
  line-height: 16px;
  color: var(--color-text-t4, rgba(255, 255, 255, 0.34));
}

@media screen and (min-width: 2560px) {
  .sidebar-series-ai {
    padding: 20px 16px;
  }

  .sa-ai-card {
    padding: 18px;
    border-radius: 10px;
  }

  .sa-ai-card-title {
    font-size: 20px;
  }

  .sa-ai-summary {
    margin-top: 12px;
    font-size: 18px;
    line-height: 28px;
  }

  .sa-ai-tag {
    font-size: 15px;
    padding: 4px 10px;
  }

  .sa-ai-note {
    margin-top: 14px;
    font-size: 14px;
    line-height: 20px;
  }
}
</style>
