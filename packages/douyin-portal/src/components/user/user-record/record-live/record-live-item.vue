<script setup lang="ts">
import { useRouter } from 'vue-router'
import type { ILiveRecordItem } from '@/api/tyeps/request_response/liveRecordRes'
import DyAvatar from '@/components/common/dy-avatar.vue'
import { DyButton } from '@/components/ui'

const props = defineProps<{
  item: {
    date: ILiveRecordItem
    arr: ILiveRecordItem[]
  }
}>()

const router = useRouter()

// 正在直播：顶层 live_status=2 或房间信息 status=2
const isLiving = (record: ILiveRecordItem) =>
  record.live_status === 2 || record.UserLiveRecord?.room_data?.status === 2

// 认证徽章（企业/机构认证时返回 authentication_info.authentication_badge）
const verifyBadgeUrl = (record: ILiveRecordItem) => {
  const authInfo = (record.user_info as any)?.authentication_info
  if (!authInfo) return ''
  if (!authInfo.enterprise_verify_reason && !authInfo.custom_verify) return ''
  return authInfo.authentication_badge?.url_list?.[0] || ''
}

// 点击记录卡片进入直播间（与直播频道一致，新标签打开）
const openLiveRoom = (record: ILiveRecordItem) => {
  const webRid = record.web_rid || (record.user_info as any)?.web_rid || ''
  const roomId = record.UserLiveRecord?.room_data?.id_str || ''
  if (!webRid && !roomId) return
  const resolved = router.resolve({
    path: `/live/${roomId || webRid}`,
    query: webRid ? { web_rid: webRid } : undefined
  })
  window.open(resolved.href, '_blank', 'noopener,noreferrer')
}
</script>
<template>
  <div class="record-live-item">
    <div class="user-record-date">{{ item.date.placeholder.msg }}</div>
    <div class="record-list">
      <div
        class="record-item"
        v-for="(record, index) in props.item.arr"
        :key="`${record.UserLiveRecord.user_id}-${index}`"
        @click="openLiveRoom(record)"
      >
        <div class="user-avatar">
          <dy-avatar
            :src="record.UserLiveRecord.avatar.url_list[0]"
            size="medium"
          />
          <span v-if="isLiving(record)" class="living-tag">直播中</span>
        </div>

        <div class="user-info">
          <div class="user-head">
            <div class="user-nickname">
              <span>{{ record.UserLiveRecord.nickname }}</span>
              <img
                v-if="verifyBadgeUrl(record)"
                class="verify-badge-img"
                :src="verifyBadgeUrl(record)"
                alt="认证徽章"
              />
            </div>
            <div class="user-tag"></div>
          </div>
          <div class="user-live-desc">
            <span>{{ record.user_info.signature }}</span>
          </div>

          <div class="live-end-time">
            {{
              record.UserLiveRecord.scheduled_text ||
              record.UserLiveRecord.room_data?.title ||
              ''
            }}
          </div>
        </div>
        <DyButton
          class="follow-btn"
          :class="{ follow: record.UserLiveRecord.follow_status }"
          :theme="record.UserLiveRecord.follow_status ? 'light' : 'solid'"
          type="primary"
          size="small"
          @click.stop
        >
          {{ record.UserLiveRecord.follow_status ? '已关注' : '关注' }}
        </DyButton>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.record-live-item {
  width: 100%;
}

.user-record-date {
  color: var(--color-text-t3);
  font-size: 13px;
  font-weight: 400;
  line-height: 21px;
  padding: 10px 0px;
}

.record-list {
  width: 100%;
  flex-wrap: wrap;
  display: flex;
  gap: 16px;
  margin-bottom: 16px;
}

.record-item {
  width: calc(33.3333% - 10.6667px);
  // width: 100%;
  background-color: var(--color-bg-b1);
  height: 88px;
  box-sizing: border-box;
  cursor: pointer;
  align-items: center;
  display: flex;
  border-radius: 12px;
  padding: 12px;
}

.user-avatar {
  position: relative;
  flex-shrink: 0;
  display: flex;

  .living-tag {
    position: absolute;
    left: 50%;
    bottom: -4px;
    transform: translateX(-50%);
    padding: 0 6px;
    height: 16px;
    line-height: 16px;
    border-radius: 8px;
    background: var(--color-primary);
    color: #fff;
    font-size: 10px;
    font-weight: 500;
    white-space: nowrap;
  }
}

.user-info {
  width: 0px;
  flex: 1 1 0%;
  margin: 0px 8px 0px 12px;

  .user-head {
    margin-bottom: 4px;
    display: flex;

    .user-nickname {
      color: var(--color-text-t1);
      font-size: 14px;
      font-weight: 400;
      line-height: 22px;
      text-overflow: ellipsis;
      white-space: nowrap;
      overflow: hidden;
      display: flex;
      align-items: center;
      min-width: 0;

      span {
        text-overflow: ellipsis;
        cursor: pointer;
        font-weight: 400;
        white-space: nowrap;
        overflow: hidden;
        color: var(--color-text-t1);
        font-size: 14px;
        line-height: 22px;
      }

      .verify-badge-img {
        width: 14px;
        height: 14px;
        margin-left: 4px;
        flex-shrink: 0;
      }
    }

    .user-tag {
      min-width: 12px;
      margin-left: 8px;
      font-size: 12px;
      font-weight: 400;
      line-height: 20px;
      white-space: nowrap;
      flex: 1 1 0%;
      overflow: hidden;
      justify-content: flex-start;
      align-items: center;
      display: flex;
    }
  }

  .user-live-desc {
    color: var(--color-text-t3);
    margin-bottom: 4px;
    font-size: 12px;
    font-weight: 400;
    line-height: 20px;
    text-overflow: ellipsis;
    white-space: nowrap;
    overflow: hidden;

    span {
      text-overflow: ellipsis;
      color: var(--color-text-t3);
      font-size: 12px;
      font-weight: 400;
      line-height: 20px;
      white-space: nowrap;
      overflow: hidden;
    }
  }

  .live-end-time {
    text-overflow: ellipsis;
    color: var(--color-text-t3);
    font-size: 12px;
    font-weight: 400;
    line-height: 20px;
    white-space: nowrap;
    overflow: hidden;
  }
}

.follow-btn {
  background: var(--color-primary);
  color: var(--btn-color);
  min-width: 68px !important;
  width: 68px !important;
  font-size: 12px;
  border-radius: 10px;
  height: 32px;
  flex-shrink: 0;

  &:hover {
    background: var(--btn-bg-hover);
    color: var(--btn-color);
  }

  &.follow {
    background: var(--btn-bg);
  }
}
</style>
