<script setup lang="ts">
import { ref, computed } from 'vue'
import { useWindowInfiniteScroll } from '@/composables'
import UserError from '../../user-error/UserError.vue'
import apis from '@/api/apis'
import type { ILiveRecordItem } from '@/api/types/request-response/liveRecordRes'
import recordLiveItem from './RecordLiveItem.vue'

import UserTabbar2 from '../../user-tabbar-2/UserTabbar2.vue'

const loading = ref(true)
const isLoadingMore = ref(false)
const hasMore = ref(true)
const recordList = ref<ILiveRecordItem[]>([])

const max_time = ref(0)
const getUserRecordLiveList = async () => {
  if (!hasMore.value || isLoadingMore.value) return
  isLoadingMore.value = true
  try {
    const res = await apis.getUserRecordLive(max_time.value)
    recordList.value = recordList.value.concat(res?.data || [])
    if (res?.extra) {
      max_time.value = res.extra.max_time ?? max_time.value
      hasMore.value = !!res.extra.has_more
    } else {
      hasMore.value = false
    }
  } catch (error) {
    hasMore.value = false
  } finally {
    loading.value = false
    isLoadingMore.value = false
  }
}
onMounted(() => {
  getUserRecordLiveList()
})
useWindowInfiniteScroll(
  () => {
    if (!isLoadingMore.value) {
      getUserRecordLiveList()
    }
  },
  { distance: 600 }
)

interface IRecordListGroup {
  date: ILiveRecordItem
  arr: ILiveRecordItem[]
}
const splitArrByType = (arr: ILiveRecordItem[]): IRecordListGroup[] => {
  let result: IRecordListGroup[] = []
  let currentGroup: ILiveRecordItem[] = []
  let currentDate: ILiveRecordItem | null = null

  for (const item of arr) {
    if (item.type === 11) {
      if (currentGroup.length > 0) {
        // 当前分组不为空，保存当前分组
        result.push({ date: currentDate!, arr: currentGroup })
        currentGroup = []
      }
      currentDate = item // 更新当前的 date 对象
    } else {
      currentGroup.push(item)
    }
  }

  // 将最后一个组添加到结果中
  if (currentGroup.length > 0 && currentDate !== null) {
    result.push({ date: currentDate, arr: currentGroup })
  }

  return result
}

const recordListGroup = computed(() => splitArrByType(recordList.value))
</script>
<template>
  <Loading :show="loading">
    <div class="user-record-vs">
      <user-tabbar-2 style="top: 170px">
        <div class="date-text"></div>
      </user-tabbar-2>
      <div class="user-record-list">
        <user-error
          icon="no-show-like"
          title="喜欢内容不可见"
          desc="该用户已将喜欢设为私密"
          v-if="false"
          class="no-show"
        />
        <template v-if="recordListGroup.length !== 0">
          <record-live-item
            v-for="(item, index) in recordListGroup"
            :key="index"
            :item="item"
          />
          <Loading :show="isLoadingMore" />
          <list-footer v-if="!hasMore" />
        </template>
        <user-error
          v-else-if="!loading && !isLoadingMore"
          icon="empty-list-user"
          title="暂无内容"
          desc="暂无直播观看记录"
          class="no-show"
        />
      </div>
    </div>
  </Loading>
</template>

<style lang="scss" scoped>
.no-show {
  margin: 120px 0;
}
.user-record-vs {
  position: relative;
}
.date-text {
  width: 100%;
  height: 44px;
  background-color: var(--color-bg-b0);
  color: var(--color-text-t4);
  align-items: center;
  font-size: 13px;
  line-height: 21px;
  display: flex;
  position: relative;
}
.tabbar-2-end {
  height: 44px;
  width: 100%;
  justify-content: flex-end;
  align-items: center;
  margin-bottom: 0;
  display: flex;
  position: relative;

  .help-icon {
    width: 14px;
    height: 14px;
    margin-left: 20px;
  }
}
</style>
