<script setup lang="ts">
import { computed, type PropType } from 'vue'
import type { SearchLiveItem } from '@/api/tyeps/request_response/searchResponse'
import { formatSearchCount, parseLiveRawData } from '@/utils/search-format'

const props = defineProps({
  liveResult: {
    type: Array as PropType<SearchLiveItem[]>,
    required: true
  }
})

// 每项只解析一次 rawdata，避免模板渲染时重复 JSON.parse
const liveViewList = computed(() =>
  props.liveResult.map((live, index) => {
    const raw = parseLiveRawData(live.rawdata)
    const roomId =
      live.room_id || live.author?.room_id_str || live.author?.room_id
    return {
      key:
        live.room_id ||
        live.author?.room_id ||
        `${live.author?.nickname || 'live'}-${index}`,
      cover: raw.cover || live.author?.room_cover?.url_list?.[0] || '',
      title: raw.title || live.title || '',
      userCount: raw.user_count || live.stats?.total_user || 0,
      link: roomId ? `https://live.douyin.com/${roomId}` : '',
      nickname: live.author?.nickname || ''
    }
  })
)

const preventEmptyLink = (event: Event, link: string) => {
  if (!link) event.preventDefault()
}
</script>

<template>
  <ul class="search-live-list">
    <li
      v-for="item in liveViewList"
      :key="item.key"
      class="search-live-item"
    >
      <div class="search-live-card">
        <a
          class="live-link"
          :href="item.link || undefined"
          target="_blank"
          rel="noopener noreferrer"
          @click="preventEmptyLink($event, item.link)"
        >
          <div class="live-cover-wrap">
            <img
              class="live-cover"
              :src="item.cover"
              :alt="item.title"
              loading="lazy"
            />
            <div class="live-badge">
              <span class="live-dot"></span>
              <span>直播中</span>
            </div>
            <div v-if="item.userCount" class="live-watch-count">
              <svg-icon icon="digg" class="watch-icon" />
              <span>{{ formatSearchCount(item.userCount) }}</span>
            </div>
          </div>
        </a>
        <div class="live-info">
          <a
            class="live-title"
            :href="item.link || undefined"
            target="_blank"
            rel="noopener noreferrer"
            @click="preventEmptyLink($event, item.link)"
            >{{ item.title }}</a
          >
          <div class="live-meta">
            <span class="live-author">{{ item.nickname }}</span>
          </div>
        </div>
      </div>
    </li>
  </ul>
</template>

<style lang="scss" scoped>
.search-live-list {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  column-gap: 25px;
  row-gap: 25px;
  margin: 0;
  padding: 0 0 0 1px;
  list-style: none;
}

.search-live-item {
  min-width: 0;
}

.search-live-card {
  border-radius: 12px;
  overflow: hidden;
  background-color: var(--color-bg-b1);

  .live-link {
    display: block;
    text-decoration: none;
  }

  .live-cover-wrap {
    position: relative;
    width: 100%;
    aspect-ratio: 2 / 3;
    overflow: hidden;
    background-color: var(--color-bg-b3);

    .live-cover {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .live-badge {
      position: absolute;
      left: 10px;
      top: 10px;
      display: inline-flex;
      align-items: center;
      height: 22px;
      padding: 0 8px;
      border-radius: 4px;
      background-color: rgba(0, 0, 0, 0.45);
      color: #fff;
      font-size: 12px;
      line-height: 22px;
      backdrop-filter: blur(4px);

      .live-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background-color: var(--color-primary);
        margin-right: 4px;
        box-shadow: 0 0 4px rgba(254, 44, 85, 0.8);
      }
    }

    .live-watch-count {
      position: absolute;
      left: 10px;
      bottom: 10px;
      display: inline-flex;
      align-items: center;
      color: #fff;
      font-size: 13px;
      line-height: 20px;
      text-shadow: 0 1px 2px rgba(0, 0, 0, 0.4);

      .watch-icon {
        width: 18px;
        height: 18px;
        margin-right: 2px;
      }
    }
  }

  .live-info {
    padding: 12px;

    .live-title {
      display: block;
      color: var(--color-text-t1);
      font-size: 15px;
      line-height: 23px;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
      text-decoration: none;
    }

    .live-meta {
      display: flex;
      align-items: center;
      margin-top: 6px;
      color: var(--color-text-t3);
      font-size: 14px;
      line-height: 22px;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;

      .live-author {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }
  }
}

@media screen and (max-width: 1080px) {
  .search-live-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>