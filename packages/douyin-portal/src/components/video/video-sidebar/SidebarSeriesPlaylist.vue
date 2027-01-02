<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Loading } from '@/components/base'
import RelatedVideoItem from '@/views/video/components/RelatedVideoItem.vue'
import { useSidebarStore } from '@/stores/sidebar'
import { formatCount, pickUrl } from '@/utils/channelFormat'
import { formatMillisecondsToTime } from '@/utils/dateFormat'
import { getPaidBadgeText, isPaidLockedAweme } from '@/utils/seriesPaid'

interface Props {
  aweme_id: string
}
const props = defineProps<Props>()

const route = useRoute()
const router = useRouter()
const sidebarStore = useSidebarStore()

const episodeListRef = ref<HTMLElement | null>(null)
const collected = ref(false)

const seriesInfo = computed(() => sidebarStore.currentSeries || {})
const seriesId = computed(() => String(seriesInfo.value?.series_id || ''))
const seriesRealName = computed(() => String(seriesInfo.value?.real_name || ''))
const seriesCover = computed(
  () =>
    pickUrl(seriesInfo.value?.cover_url) ||
    pickUrl(seriesInfo.value?.horizontal_cover_url) ||
    ''
)

const seriesHeadline = computed(() => {
  const raw = String(seriesInfo.value?.series_name || '').trim()
  if (raw.includes('·')) return raw
  return `短剧 · ${raw || seriesRealName.value || '精彩短剧'}`
})

const payBadgeText = computed(() => {
  const info = seriesInfo.value || {}
  const count = Number(
    info?.charge_info?.charge_count || info?.charge_info?.unpaid_count || 0
  )
  const isCharge = Number(info?.is_charge_series || 0) !== 0 || count > 0
  return isCharge && count > 0 ? `含${count}集付费` : ''
})

const subLine = computed(() => {
  const st = seriesInfo.value?.stats || {}
  const parts: string[] = []
  const playVv = Number(st.play_vv || 0)
  const updated = Number(st.updated_to_episode || 0)
  const total = Number(st.total_episode || updated || 0)
  if (playVv > 0) parts.push(`${formatCount(playVv)}次播放`)
  if (updated > 0) parts.push(`更新至第${updated}集`)
  else if (total > 0) parts.push(`共${total}集`)
  return parts.join(' · ')
})

const fallbackName = computed(
  () =>
    seriesRealName.value ||
    String(seriesInfo.value?.series_name || '').replace(/^短剧\s*·\s*/, '') ||
    '精彩短剧'
)

const episodes = computed(() => {
  return sidebarStore.dramaVideoList.map((item: any, index) => {
    const info = item?.series_info || {}
    const seq = Number(info?.stats?.current_episode || 0) || index + 1
    const episodeDesc = String(item?.desc || '')
      .replace(/^短剧\s*·\s*/, '')
      .trim()
    const digg = Number(item?.statistics?.digg_count || 0)
    return {
      awemeId: String(item?.aweme_id || ''),
      title: `第${seq}集：${episodeDesc || fallbackName.value}`,
      cover:
        pickUrl(item?.video?.cover) ||
        pickUrl(item?.video?.origin_cover) ||
        pickUrl(item?.video?.thumb) ||
        seriesCover.value,
      duration: formatMillisecondsToTime(
        Number(item?.duration || item?.video?.duration || 0)
      ),
      likeText: formatCount(digg) || '0',
      locked: isPaidLockedAweme(item)
    }
  })
})

const paidBadgeLabel = computed(() => getPaidBadgeText(seriesInfo.value))

const handleItemClick = (awemeId: string) => {
  if (!awemeId || awemeId === props.aweme_id) return
  router.replace({
    path: route.path,
    query: {
      ...route.query,
      modal_id: awemeId
    }
  })
}

const handleScroll = (e: Event) => {
  const el = e.target as HTMLElement
  if (
    el.scrollHeight - el.scrollTop - el.clientHeight < 180 &&
    sidebarStore.dramaHasMore &&
    !sidebarStore.isLoadingMoreDrama
  ) {
    sidebarStore.loadMoreSeriesVideos()
  }
}

watch(
  seriesId,
  () => {
    collected.value = false
    if (episodeListRef.value) episodeListRef.value.scrollTop = 0
  },
  { immediate: true }
)

watch(
  () => props.aweme_id,
  async () => {
    const currentIndex = episodes.value.findIndex(
      (ep) => ep.awemeId === props.aweme_id
    )
    if (currentIndex >= 0 && currentIndex >= episodes.value.length - 3) {
      sidebarStore.loadMoreSeriesVideos()
    }
  }
)
</script>

<template>
  <div class="sidebar-series-playlist">
    <div class="ss-series-head">
      <div class="ss-series-title-row">
        <span v-if="payBadgeText" class="ss-pay-badge">{{ payBadgeText }}</span>
        <span class="ss-series-title">{{ seriesHeadline }}</span>
        <button
          type="button"
          class="ss-collect-btn"
          :class="{ collected }"
          @click="collected = !collected"
        >
          <svg viewBox="0 0 16 16" width="13" height="13" fill="none">
            <path
              d="M8 1.8l1.9 3.9 4.3.6-3.1 3 .7 4.2L8 11.5l-3.8 2 .7-4.2-3.1-3 4.3-.6L8 1.8z"
              stroke="currentColor"
              stroke-width="1.3"
              stroke-linejoin="round"
            />
          </svg>
          {{ collected ? '已收藏' : '收藏' }}
        </button>
      </div>
      <div v-if="subLine" class="ss-series-sub">{{ subLine }}</div>
    </div>

    <div
      ref="episodeListRef"
      class="ss-episode-list"
      data-scrollable
      @scroll="handleScroll"
    >
      <ul class="ss-episode-ul">
        <RelatedVideoItem
          v-for="ep in episodes"
          :key="ep.awemeId"
          :videoTitle="ep.title"
          :thumbnailSrc="ep.cover"
          :videoDuration="ep.duration"
          :likeCount="ep.likeText"
          :isPlaying="ep.awemeId === props.aweme_id"
          :badgeText="ep.locked ? paidBadgeLabel : ''"
          :locked="ep.locked"
          :disableLink="true"
          @click="handleItemClick(ep.awemeId)"
        />
      </ul>
      <div v-if="sidebarStore.isLoadingMoreDrama" class="ss-list-loading">
        <Loading :show="true" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.sidebar-series-playlist {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  --video-sidebar-text-1: rgba(255, 255, 255, 1);
  --video-sidebar-text-3: rgba(255, 255, 255, 0.5);
}

.ss-series-head {
  flex: 0 0 auto;
  padding: 14px 16px 12px;
}

.ss-series-title-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.ss-pay-badge {
  flex: 0 0 auto;
  font-size: 11px;
  line-height: 17px;
  padding: 1px 5px;
  border-radius: 3px;
  background: #ffdd99;
  color: #6b3d00;
  font-weight: 500;
}

.ss-series-title {
  font-size: 14px;
  line-height: 20px;
  font-weight: 600;
  color: var(--color-text-t1, var(--video-sidebar-text-1));
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}

.ss-collect-btn {
  margin-left: auto;
  flex: 0 0 auto;
  height: 28px;
  padding: 0 14px;
  border: 0;
  border-radius: 8px;
  background: #fe2c55;
  color: #fff;
  font-size: 12px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  font-family: inherit;
}

.ss-collect-btn:hover {
  background: #f2244d;
}

.ss-collect-btn.collected {
  background: var(--color-secondary-default, rgba(255, 255, 255, 0.08));
  color: var(--color-text-t1, var(--video-sidebar-text-1));
}

.ss-series-sub {
  margin-top: 6px;
  font-size: 12px;
  line-height: 17px;
  color: var(--color-text-t3, var(--video-sidebar-text-3));
}

.ss-episode-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0 10px 18px;
  box-sizing: border-box;
  scrollbar-width: none;
}

.ss-episode-list::-webkit-scrollbar {
  display: none;
}

.ss-episode-ul {
  list-style: none;
  margin: 0;
  padding: 0;
}

.ss-list-loading {
  min-height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.ss-list-loading :deep(.loading) {
  margin-top: 8px;
  padding-bottom: 12px;
}

@media screen and (min-width: 1440px) {
  .ss-series-head {
    padding: calc(0.357143vw + 6.75px) 16px
      calc(0.267857vw + 6.56px);
    border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  }

  .ss-pay-badge {
    font-size: clamp(10.5px, calc(0.267857vw + 5.56px), 12px);
    line-height: clamp(16px, calc(0.446429vw + 7.44px), 19px);
    padding: 2px 5px;
  }

  .ss-series-title {
    font-size: clamp(13px, calc(0.535714vw + 5.6px), 17px);
    line-height: clamp(19px, calc(0.714286vw + 7.5px), 24px);
  }

  .ss-collect-btn {
    height: clamp(28px, calc(0.625vw + 19.3px), 36px);
    padding: 0 clamp(14px, calc(0.625vw + 5.3px), 20px);
    font-size: clamp(11px, calc(0.267857vw + 7.06px), 14px);
    border-radius: 7px;
  }

  .ss-collect-btn svg {
    width: 14px;
    height: 14px;
  }

  .ss-series-sub {
    margin-top: 5px;
    font-size: clamp(10.5px, calc(0.267857vw + 6.06px), 12.5px);
    line-height: clamp(16px, calc(0.446429vw + 7.94px), 19px);
  }

  .ss-episode-list {
    padding: 0 16px 20px;
  }

  .ss-episode-ul :deep(.list-item) {
    margin-top: calc(0.357143vw + 12.75px);
  }

  .ss-episode-ul :deep(.interaction-section .video-meta .like-content .like-icon) {
    width: calc(0.714286vw + 1.5px);
    height: calc(0.714286vw + 1.5px);
  }

  .ss-episode-ul :deep(.interaction-section .video-meta .like-content .like-count) {
    font-size: calc(0.446429vw + 3.94px);
    line-height: calc(0.892857vw + 3.86px);
  }

  .ss-episode-ul :deep(.interaction-section .video-meta .profile-info) {
    display: none;
  }
}
</style>
