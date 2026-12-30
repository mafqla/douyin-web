<script setup lang="ts">
import { computed, type PropType } from 'vue'
import type { DataSearch } from '@/api/tyeps/request_response/searchResponse'
import type { IAwemeInfo } from '@/api/tyeps/common/aweme'
import verifyBadge from '@/components/common/verify-badge.vue'
import {
  formatSearchCount,
  formatSearchDuration,
  getSearchAwemeLink,
  getUserLink
} from '@/utils/search-format'

const props = defineProps({
  searchResult: {
    type: Array as PropType<DataSearch[]>,
    required: true
  }
})

// 综合多列网格（抖音网页端 5 列瀑布流）：作者聚合卡占满整行
const isUserAggregate = (item: DataSearch) =>
  item.type === 4 && !!item.user_list?.[0]?.user_info

const getUserItem = (item: DataSearch) => item.user_list?.[0]

const getCover = (aweme?: IAwemeInfo) =>
  aweme?.video?.cover?.url_list?.[0] ||
  aweme?.video?.origin_cover?.url_list?.[0] ||
  aweme?.video?.dynamic_cover?.url_list?.[0] ||
  ''

const getDesc = (aweme?: IAwemeInfo) => aweme?.desc || ''

const getBaikeSummary = (item: DataSearch) => {
  const user = getUserItem(item)
  const baike = user?.baikes?.[0]
  return {
    hasBaike: !!baike,
    text: baike?.summary || baike?.abstract || user?.user_info?.signature || '',
    title: baike?.doc_title || ''
  }
}

const visibleItems = computed(() =>
  props.searchResult.filter((item) => {
    if (isUserAggregate(item)) return true
    if (item.aweme_info) return true
    // 相关搜索卡已由右侧「相关搜索」侧栏展示，多列中跳过 type=6
    return false
  })
)

const followStatusText = (status?: number) =>
  status === 1 || status === 2 ? '已关注' : '关注'
</script>

<template>
  <div class="search-multi-grid">
    <template v-for="(item, index) in visibleItems" :key="index">
      <div v-if="isUserAggregate(item)" class="multi-user-card">
        <div class="user-card-header">
          <a
            class="user-avatar-link"
            :href="getUserLink(getUserItem(item)?.user_info?.sec_uid)"
            target="_blank"
            rel="noopener noreferrer"
          >
            <img
              class="user-avatar"
              :src="getUserItem(item)?.user_info?.avatar_thumb?.url_list?.[0]"
              :alt="getUserItem(item)?.user_info?.nickname"
              loading="lazy"
            />
          </a>
          <div class="user-card-info">
            <div class="user-card-name-row">
              <a
                class="user-card-name"
                :href="getUserLink(getUserItem(item)?.user_info?.sec_uid)"
                target="_blank"
                rel="noopener noreferrer"
                >{{ getUserItem(item)?.user_info?.nickname }}</a
              >
              <verify-badge
                :cert-info="getUserItem(item)?.user_info?.account_cert_info"
                :size="16"
              />
            </div>
            <p class="user-card-id">
              抖音号：{{
                getUserItem(item)?.user_info?.unique_id ||
                getUserItem(item)?.user_info?.short_id ||
                ''
              }}
            </p>
            <div class="user-card-stats">
              <span
                >获赞
                {{
                  formatSearchCount(
                    getUserItem(item)?.user_info?.total_favorited
                  )
                }}</span
              >
              <span
                >粉丝
                {{
                  formatSearchCount(
                    getUserItem(item)?.user_info?.follower_count
                  )
                }}</span
              >
            </div>
          </div>
          <button
            type="button"
            class="user-follow-btn"
            :class="{
              followed:
                (getUserItem(item)?.user_info?.follow_status ?? 0) === 1 ||
                (getUserItem(item)?.user_info?.follow_status ?? 0) === 2
            }"
          >
            {{ followStatusText(getUserItem(item)?.user_info?.follow_status) }}
          </button>
        </div>

        <a
          v-if="getBaikeSummary(item).text"
          class="user-card-summary"
          :href="getUserLink(getUserItem(item)?.user_info?.sec_uid)"
          target="_blank"
          rel="noopener noreferrer"
        >
          <span class="view-all-btn">查看全部</span>
          <span v-if="getBaikeSummary(item).hasBaike" class="baike-tag"
            >百科</span
          >
          <span class="summary-text">{{ getBaikeSummary(item).text }}</span>
        </a>

        <div class="user-video-scroller">
          <div class="user-video-track">
            <a
              v-for="video in getUserItem(item)?.items || []"
              :key="video.aweme_id"
              class="user-video-item"
              :href="getSearchAwemeLink(video)"
              target="_blank"
              rel="noopener noreferrer"
            >
              <div class="user-video-cover">
                <img
                  :src="getCover(video)"
                  :alt="getDesc(video)"
                  loading="lazy"
                />
                <span
                  v-if="formatSearchDuration(video.video?.duration)"
                  class="video-duration"
                  >{{ formatSearchDuration(video.video?.duration) }}</span
                >
              </div>
              <p class="user-video-title">{{ getDesc(video) }}</p>
            </a>
          </div>
        </div>
      </div>

      <div v-else-if="item.aweme_info" class="multi-video-card">
        <a
          class="multi-video-cover-link"
          :href="getSearchAwemeLink(item.aweme_info)"
          target="_blank"
          rel="noopener noreferrer"
        >
          <div class="multi-video-cover">
            <img
              :src="getCover(item.aweme_info)"
              :alt="getDesc(item.aweme_info)"
              loading="lazy"
            />
            <div class="video-cover-mask"></div>
            <span class="video-like-count">
              <svg-icon icon="digg" class="like-icon" />
              {{ formatSearchCount(item.aweme_info.statistics?.digg_count) }}
            </span>
            <span
              v-if="formatSearchDuration(item.aweme_info.video?.duration)"
              class="video-duration"
              >{{ formatSearchDuration(item.aweme_info.video?.duration) }}</span
            >
          </div>
        </a>
        <p class="multi-video-title">{{ getDesc(item.aweme_info) }}</p>
      </div>
    </template>
  </div>
</template>

<style lang="scss" scoped>
.search-multi-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  column-gap: 25px;
  row-gap: 25px;
  align-items: start;
  padding-top: 8px;
}

.multi-user-card {
  grid-column: 1 / -1;
  background-color: var(--color-bg-b1);
  border-radius: 12px;
  padding: 17px 18px 20px;

  .user-card-header {
    display: flex;
    align-items: center;

    .user-avatar-link {
      display: block;
      width: 62px;
      height: 62px;
      flex-shrink: 0;

      .user-avatar {
        width: 62px;
        height: 62px;
        border-radius: 50%;
        object-fit: cover;
        display: block;
      }
    }

    .user-card-info {
      margin-left: 12px;
      flex: 1 1;
      min-width: 0;

      .user-card-name-row {
        display: flex;
        align-items: center;
        height: 24px;

        .user-card-name {
          color: var(--color-text-t1);
          font-size: 16px;
          font-weight: 500;
          line-height: 24px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
      }

      .user-card-id {
        color: var(--color-text-t3);
        font-size: 12px;
        line-height: 20px;
        margin: 4px 0 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .user-card-stats {
        color: var(--color-text-t2);
        font-size: 12px;
        line-height: 20px;
        overflow: hidden;
        white-space: nowrap;

        span + span {
          margin-left: 12px;
        }
      }
    }

    .user-follow-btn {
      height: 32px;
      padding: 0 16px;
      margin-left: 8px;
      border: none;
      border-radius: 8px;
      background-color: var(--color-primary);
      color: #fff;
      font-size: 14px;
      line-height: 32px;
      cursor: pointer;
      flex-shrink: 0;

      &.followed {
        background-color: var(--color-secondary-default);
        color: var(--color-text-t3);
      }
    }
  }

  .user-card-summary {
    display: flex;
    align-items: flex-start;
    margin-top: 13px;
    color: var(--color-text-t1);
    font-size: 16px;
    line-height: 24px;
    text-decoration: none;

    .view-all-btn {
      order: 3;
      height: 24px;
      padding: 0 10px;
      margin-left: 15px;
      border-radius: 6px;
      background-color: var(--color-fill-tag-grey);
      color: var(--color-text-t2);
      font-size: 13px;
      line-height: 24px;
      flex-shrink: 0;
      white-space: nowrap;
    }

    .baike-tag {
      display: inline-block;
      float: left;
      height: 16px;
      line-height: 16px;
      padding: 0 4px;
      margin: 4px 4px 0 0;
      border-radius: 2px;
      background-color: rgba(22, 142, 249, 0.12);
      color: var(--color-link-blue, #298cff);
      font-size: 10px;
      flex-shrink: 0;
    }

    .summary-text {
      flex: 1 1;
      min-width: 0;
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      overflow: hidden;
      word-break: break-word;
    }
  }

  .user-video-scroller {
    margin-top: 20px;
    overflow-x: auto;
    overflow-y: hidden;
    padding: 0 8px;
    margin-left: -8px;
    margin-right: -8px;

    .user-video-track {
      display: flex;
      gap: 0;
    }

    .user-video-item {
      width: 272px;
      flex-shrink: 0;
      padding: 0 8px;
      box-sizing: border-box;
      text-decoration: none;
      display: block;
      color: inherit;

      .user-video-cover {
        position: relative;
        width: 100%;
        aspect-ratio: 3 / 4;
        border-radius: 12px;
        overflow: hidden;
        background-color: var(--color-bg-b3);

        img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
        }

        .video-duration {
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

      .user-video-title {
        margin: 12px 0 0;
        padding: 0 6px;
        color: var(--color-text-t1);
        font-size: 14px;
        line-height: 22px;
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        overflow: hidden;
        word-break: break-word;
      }
    }
  }
}

.multi-video-card {
  min-width: 0;

  .multi-video-cover-link {
    display: block;
    text-decoration: none;
  }

  .multi-video-cover {
    position: relative;
    width: 100%;
    aspect-ratio: 3 / 4;
    border-radius: 12px;
    overflow: hidden;
    background-color: var(--color-bg-b3);

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .video-cover-mask {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      height: 64px;
      background: linear-gradient(180deg, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.55) 100%);
      pointer-events: none;
    }

    .video-like-count {
      position: absolute;
      left: 8px;
      bottom: 8px;
      display: inline-flex;
      align-items: center;
      color: #fff;
      font-size: 13px;
      line-height: 20px;
      text-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);

      .like-icon {
        width: 16px;
        height: 16px;
        margin-right: 4px;
      }
    }

    .video-duration {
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

  .multi-video-title {
    margin: 12px 0 0;
    padding: 0 6px;
    color: var(--color-text-t1);
    font-size: 14px;
    line-height: 22px;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    word-break: break-word;
  }
}

@media screen and (max-width: 1400px) {
  .search-multi-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    column-gap: 20px;
    row-gap: 20px;
  }
}

@media screen and (max-width: 1080px) {
  .search-multi-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>