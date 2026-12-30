<script setup lang="ts">
import { type PropType } from 'vue'
import type { DataSearch } from '@/api/tyeps/request_response/searchResponse'
import type { IAwemeInfo } from '@/api/tyeps/common/aweme'
import formatTime from '@/utils/date-format'
import {
  formatSearchCount,
  formatSearchDuration,
  getSearchAwemeLink
} from '@/utils/search-format'

defineProps({
  videoResult: {
    type: Array as PropType<DataSearch[]>,
    required: true
  }
})

const getCover = (aweme?: IAwemeInfo) =>
  aweme?.video?.cover?.url_list?.[0] ||
  aweme?.video?.origin_cover?.url_list?.[0] ||
  aweme?.video?.dynamic_cover?.url_list?.[0] ||
  ''

const getDesc = (aweme?: IAwemeInfo) => aweme?.desc || ''
</script>

<template>
  <ul class="search-video-list">
    <li
      v-for="(item, index) in videoResult"
      :key="item.aweme_info?.aweme_id || index"
      class="search-video-item"
    >
      <div v-if="item.aweme_info" class="search-video-card">
        <a
          class="search-video-link"
          :href="getSearchAwemeLink(item.aweme_info)"
          target="_blank"
          rel="noopener noreferrer"
        >
          <div class="video-cover-wrap">
            <img
              :src="getCover(item.aweme_info)"
              :alt="getDesc(item.aweme_info)"
              loading="lazy"
            />
            <span class="cover-like">
              <svg-icon icon="digg" class="like-icon" />
              <span>{{
                formatSearchCount(item.aweme_info.statistics?.digg_count)
              }}</span>
            </span>
            <span
              v-if="formatSearchDuration(item.aweme_info.video?.duration)"
              class="cover-duration"
              >{{ formatSearchDuration(item.aweme_info.video?.duration) }}</span
            >
          </div>
          <div class="video-info">
            <p class="video-title">{{ getDesc(item.aweme_info) }}</p>
            <div class="video-meta">
              <span class="video-author"
                >@{{ item.aweme_info.author?.nickname }}</span
              >
              <span v-if="item.aweme_info.create_time" class="meta-dot">·</span>
              <span v-if="item.aweme_info.create_time" class="video-time">{{
                formatTime(item.aweme_info.create_time)
              }}</span>
            </div>
          </div>
        </a>
      </div>
    </li>
  </ul>
</template>

<style lang="scss" scoped>
.search-video-list {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  column-gap: 21px;
  row-gap: 21px;
  margin: 0;
  padding: 0 0 0 1px;
  list-style: none;
}

.search-video-item {
  min-width: 0;
}

.search-video-card {
  .search-video-link {
    display: flex;
    flex-direction: column;
    border-radius: 6px;
    overflow: hidden;
    text-decoration: none;
    color: inherit;
    background-color: var(--color-bg-b1);
  }

  .video-cover-wrap {
    position: relative;
    width: 100%;
    aspect-ratio: 4 / 3;
    overflow: hidden;
    background-color: var(--color-bg-b3);

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .cover-like {
      position: absolute;
      left: 10px;
      bottom: 8px;
      display: inline-flex;
      align-items: center;
      color: #fff;
      font-size: 13px;
      line-height: 20px;
      text-shadow: 0 1px 2px rgba(0, 0, 0, 0.35);

      .like-icon {
        width: 24px;
        height: 24px;
        margin-right: 2px;
      }
    }

    .cover-duration {
      position: absolute;
      right: 8px;
      bottom: 8px;
      height: 20px;
      line-height: 20px;
      padding: 0 5px;
      border-radius: 6px;
      background-color: rgba(0, 0, 0, 0.7);
      color: #fff;
      font-size: 12px;
    }
  }

  .video-info {
    background-color: var(--color-bg-b1);
    padding: 12px 16px;

    .video-title {
      margin: 0;
      color: var(--color-text-t1);
      font-size: 15px;
      line-height: 23px;
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      overflow: hidden;
      word-break: break-word;
      min-height: 23px;
    }

    .video-meta {
      display: flex;
      align-items: center;
      margin-top: 6px;
      color: var(--color-text-t4);
      font-size: 13px;
      line-height: 20px;
      overflow: hidden;
      white-space: nowrap;

      .video-author {
        color: var(--color-text-t4);
        text-decoration: none;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;

        &:hover {
          color: var(--color-text-t2);
        }
      }

      .meta-dot {
        margin: 0 4px;
        flex-shrink: 0;
      }

      .video-time {
        flex-shrink: 0;
      }
    }
  }
}

@media screen and (max-width: 1080px) {
  .search-video-list {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>