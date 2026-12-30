<script setup lang="ts">
import { type PropType } from 'vue'
import type { SearchUserItem } from '@/api/tyeps/request_response/searchResponse'
import verifyBadge from '@/components/common/verify-badge.vue'
import { formatSearchCount, getUserLink } from '@/utils/search-format'

defineProps({
  userResult: {
    type: Array as PropType<SearchUserItem[]>,
    required: true
  }
})

const isFollowed = (status?: number) => status === 1 || status === 2

const getUserId = (user: SearchUserItem) =>
  user.user_info?.unique_id || user.user_info?.short_id || ''

const getStatsText = (user: SearchUserItem) => {
  const totalFavorited = user.user_info?.total_favorited
  const followerCount = user.user_info?.follower_count
  const parts: string[] = []
  if (totalFavorited !== undefined) {
    parts.push(`${formatSearchCount(totalFavorited)}获赞`)
  }
  if (followerCount !== undefined) {
    parts.push(`${formatSearchCount(followerCount)}粉丝`)
  }
  return parts
}
</script>

<template>
  <ul class="search-user-list">
    <li
      v-for="(user, index) in userResult"
      :key="user.user_info?.sec_uid || index"
      class="search-user-item"
    >
      <a
        class="search-user-card"
        :href="getUserLink(user.user_info?.sec_uid)"
        target="_blank"
        rel="noopener noreferrer"
      >
        <div class="user-header">
          <span class="avatar-wrap">
            <img
              class="user-avatar"
              :src="user.user_info?.avatar_thumb?.url_list?.[0]"
              :alt="user.user_info?.nickname"
              loading="lazy"
            />
          </span>
          <div class="user-name-wrap">
            <div class="user-name-row">
              <span class="user-name">{{ user.user_info?.nickname }}</span>
              <verify-badge
                :cert-info="user.user_info?.account_cert_info"
                :size="16"
              />
            </div>
          </div>
          <button
            type="button"
            class="user-follow-btn"
            :class="{ followed: isFollowed(user.user_info?.follow_status) }"
            @click.prevent.stop
          >
            {{ isFollowed(user.user_info?.follow_status) ? '已关注' : '关注' }}
          </button>
        </div>

        <div class="user-stats">
          <span v-if="getUserId(user)">抖音号：{{ getUserId(user) }}</span>
          <template v-for="(text, idx) in getStatsText(user)" :key="idx">
            <span class="stats-separator"></span>
            <span>{{ text }}</span>
          </template>
        </div>

        <p class="user-signature">
          <span>{{ user.user_info?.signature || '' }}</span>
        </p>
      </a>
    </li>
  </ul>
</template>

<style lang="scss" scoped>
.search-user-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 16px;
  row-gap: 16px;
  margin: 0;
  padding: 0 0 0 1px;
  list-style: none;
}

.search-user-item {
  min-width: 0;
}

.search-user-card {
  display: block;
  min-height: 164px;
  box-sizing: border-box;
  padding: 19px 24px 24px;
  border-radius: 4px;
  background-color: var(--color-bg-b1);
  text-decoration: none;
  color: inherit;

  .user-header {
    display: flex;
    align-items: center;

    .avatar-wrap {
      width: 62px;
      height: 62px;
      border-radius: 50%;
      overflow: hidden;
      flex-shrink: 0;
      background-color: var(--color-bg-b3);

      .user-avatar {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
    }

    .user-name-wrap {
      margin-left: 12px;
      flex: 1 1;
      min-width: 0;
      overflow: hidden;

      .user-name-row {
        display: flex;
        align-items: center;
        min-height: 24px;

        .user-name {
          color: var(--color-text-t1);
          font-size: 16px;
          font-weight: 500;
          line-height: 24px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
      }
    }

    .user-follow-btn {
      width: 88px;
      height: 32px;
      padding: 0 16px;
      margin-left: 8px;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      border: none;
      border-radius: 8px;
      background-color: var(--color-primary);
      color: #fff;
      font-size: 14px;
      line-height: 32px;
      cursor: pointer;

      &.followed {
        background-color: var(--color-secondary-default);
        color: var(--color-text-t3);
      }
    }
  }

  .user-stats {
    margin-top: 7px;
    color: var(--color-text-t1);
    font-size: 12px;
    line-height: 20px;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;

    .stats-separator {
      display: inline-block;
      width: 1px;
      height: 10px;
      margin: 0 8px;
      vertical-align: middle;
      background-color: var(--color-line-l3);
    }
  }

  .user-signature {
    margin: 4px 0 0;
    color: var(--color-text-t3);
    font-size: 12px;
    line-height: 20px;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
}
</style>