<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTitle } from '@vueuse/core'
import SearchSidebar from './components/search-sidebar.vue'
import Loading from '@/components/common/loading.vue'
import ListFooter from '@/components/common/list-footer.vue'
import SearchTabs, {
  type SearchFilterState
} from './components/search-tabs.vue'
import SearchSingle from './components/search-sigle.vue'
import SearchMulti from './components/search-multi.vue'
import SearchVideo from './components/search-video.vue'
import SearchUser from './components/search-user.vue'
import SearchLive from './components/search-live.vue'
import apis from '@/api/apis'
import type {
  SearchLayout,
  SearchTab,
  searchParams
} from '@/api/tyeps/request_params/searchParams'
import type {
  DataSearch,
  SearchLiveItem,
  SearchUserItem,
  Word
} from '@/api/tyeps/request_response/searchResponse'
import { userStore } from '@/stores/user'
import {
  addSearchHistory,
  getSearchHistoryScope
} from '@/utils/search-history'

const route = useRoute()
const router = useRouter()
const store = userStore()
const getHistoryScope = () =>
  getSearchHistoryScope(store.userInfo?.user?.uid)

const keyword = computed(() => String(route.params.keyword || ''))

useTitle(
  computed(() =>
    keyword.value ? `${keyword.value} - 抖音搜索` : '发现更多精彩视频 - 抖音搜索'
  )
)
onUnmounted(() => {
  document.title = '抖音-记录美好生活'
})

const SEARCH_LAYOUT_KEY = 'SEARCH_RESULT_LIST_TYPE'

const normalizeTab = (tab: unknown): SearchTab => {
  return tab === 'video' || tab === 'user' || tab === 'live'
    ? tab
    : 'general'
}

const readSavedLayout = (): SearchLayout => {
  try {
    const raw = localStorage.getItem(SEARCH_LAYOUT_KEY)
    if (!raw) return 'single'
    const value = JSON.parse(raw)
    return value === 'multi' ? 'multi' : 'single'
  } catch {
    return 'single'
  }
}

const currentTab = computed<SearchTab>({
  get: () => normalizeTab(route.query.type),
  set: (tab) => {
    if (tab === currentTab.value) return
    router.push({
      query: {
        ...route.query,
        type: tab
      }
    })
  }
})

const currentLayout = ref<SearchLayout>(readSavedLayout())
watch(currentLayout, (layout) => {
  try {
    localStorage.setItem(SEARCH_LAYOUT_KEY, JSON.stringify(layout))
  } catch {
    // 忽略本地存储不可用的情况
  }
})

const createDefaultFilter = (): SearchFilterState => ({
  sort_type: 0,
  public_time: 0,
  filter_duration: '',
  search_range: '0',
  content_type: '0'
})

const filter = reactive<SearchFilterState>(createDefaultFilter())

const hasActiveFilter = computed(() => {
  return (
    filter.sort_type !== 0 ||
    filter.public_time !== 0 ||
    filter.filter_duration !== '' ||
    filter.search_range !== '0' ||
    filter.content_type !== '0'
  )
})

const loading = ref(true)
const loadingMore = ref(false)
const hasMore = ref(true)
const loadError = ref(false)
const offset = ref(0)
const searchId = ref('')

// 综合搜索
const searchResult = ref<DataSearch[]>([])
// 视频 / 用户 / 直播搜索结果
const videoResult = ref<DataSearch[]>([])
const userList = ref<SearchUserItem[]>([])
const liveList = ref<SearchLiveItem[]>([])

// 综合 - 单列仅渲染带视频或热点热榜卡片的条目
const singleGeneralList = computed(() =>
  searchResult.value.filter(
    (item) => !!item.aweme_info || !!item.sub_card_list
  )
)

const currentItemCount = computed(() => {
  if (currentTab.value === 'general') return searchResult.value.length
  if (currentTab.value === 'video') return videoResult.value.length
  if (currentTab.value === 'user') return userList.value.length
  return liveList.value.length
})

const getSearchId = (res: {
  log_pb?: { impr_id?: string }
  extra?: { logid?: string }
}) => res.log_pb?.impr_id || res.extra?.logid || ''

let fetchSeq = 0

const resetCurrentList = () => {
  if (currentTab.value === 'general') {
    searchResult.value = []
  } else if (currentTab.value === 'video') {
    videoResult.value = []
  } else if (currentTab.value === 'user') {
    userList.value = []
  } else {
    liveList.value = []
  }
}

const fetchSearch = async (isLoadMore = false) => {
  const tab = currentTab.value
  const currentKeyword = keyword.value.trim()
  if (!currentKeyword) {
    fetchSeq++
    loading.value = false
    loadingMore.value = false
    loadError.value = false
    hasMore.value = false
    offset.value = 0
    searchId.value = ''
    resetCurrentList()
    return
  }

  const seq = ++fetchSeq
  if (!isLoadMore) {
    loading.value = true
    loadError.value = false
    loadingMore.value = false
    offset.value = 0
    searchId.value = ''
    hasMore.value = true
    resetCurrentList()
    window.scrollTo({ top: 0 })
  } else {
    loadingMore.value = true
  }

  const currentOffset = isLoadMore ? offset.value : 0
  const layout = currentLayout.value
  const filterSearch = hasActiveFilter.value ? '1' : '0'
  const filterParams = {
    sort_type: filter.sort_type,
    public_time: filter.public_time,
    filter_duration: filter.filter_duration,
    search_range: filter.search_range,
    content_type: filter.content_type
  }

  const commonParams: searchParams = {
    keyword: currentKeyword,
    offset: currentOffset,
    count: 10,
    list_type: layout,
    is_filter_search: filterSearch,
    search_channel: undefined,
    ...(filterSearch === '1'
      ? { filter_selected: JSON.stringify(filterParams) }
      : {}),
    ...(searchId.value ? { search_id: searchId.value } : {})
  }

  let requestSucceeded = false
  try {
    let addedCount = 0
    let nextCursor: number | undefined
    let nextHasMore: boolean | undefined
    let nextSearchId = ''

    if (tab === 'general') {
      const response = await apis.search({
        ...commonParams,
        count: 10
      })
      const added = Array.isArray(response?.data) ? response.data : []
      addedCount = added.length
      nextCursor = response?.cursor
      nextHasMore = response?.has_more
      nextSearchId = getSearchId(response || {})
      if (seq === fetchSeq) searchResult.value.push(...added)
    } else if (tab === 'video') {
      const response = await apis.searchVideo({
        ...commonParams,
        count: currentOffset === 0 ? 20 : 10
      })
      const added = Array.isArray(response?.data) ? response.data : []
      addedCount = added.length
      nextCursor = response?.cursor
      nextHasMore = response?.has_more
      nextSearchId = getSearchId(response || {})
      if (seq === fetchSeq) videoResult.value.push(...added)
    } else if (tab === 'user') {
      const response = await apis.searchUser({
        ...commonParams,
        count: currentOffset === 0 ? 12 : 10
      })
      const added = Array.isArray(response?.user_list)
        ? response.user_list
        : []
      addedCount = added.length
      nextCursor = response?.cursor
      nextHasMore = response?.has_more
      nextSearchId = getSearchId(response || {})
      if (seq === fetchSeq) userList.value.push(...added)
    } else {
      const response = await apis.searchLive({
        ...commonParams,
        count: 15
      })
      const responseData = Array.isArray(response?.data) ? response.data : []
      const added = responseData
        .map((item) => item.lives)
        .filter((live): live is SearchLiveItem => !!live)
      addedCount = added.length
      nextCursor = response?.cursor
      nextHasMore = response?.has_more
      nextSearchId = getSearchId(response || {})
      if (seq === fetchSeq) liveList.value.push(...added)
    }

    if (seq !== fetchSeq) return

    if (!searchId.value) {
      searchId.value = nextSearchId
    }
    offset.value =
      typeof nextCursor === 'number' && nextCursor > currentOffset
        ? nextCursor
        : currentOffset + addedCount
    hasMore.value =
      addedCount > 0 && (nextHasMore === undefined ? true : !!nextHasMore)
    if (!isLoadMore) loadError.value = false
    requestSucceeded = true
  } catch (error) {
    if (seq !== fetchSeq) return
    if (!isLoadMore) {
      loadError.value = true
      hasMore.value = false
    }
  } finally {
    if (seq === fetchSeq) {
      loading.value = false
      loadingMore.value = false
      // 仅请求成功时检查是否内容不足一屏，失败后不在 finally 里立即重试，避免底部连续请求
      if (requestSucceeded) {
        nextTick(() => checkReachBottom())
      }
    }
  }
}

const retrySearch = () => {
  fetchSearch(false)
}

// 搜索建议（右侧相关搜索）
const suggest_word = ref<Word[]>([])
let suggestSeq = 0
const searchSuggest = async (query: string) => {
  const currentQuery = query.trim()
  const seq = ++suggestSeq
  if (!currentQuery) {
    suggest_word.value = []
    return
  }
  try {
    const res = await apis.searchSuggest(currentQuery)
    if (seq !== suggestSeq) return
    const words: Word[] = []
    if (res && Array.isArray(res.data)) {
      res.data.forEach((item) => {
        if (Array.isArray(item.words)) {
          words.push(...item.words)
        }
      })
    }
    suggest_word.value = words
  } catch {
    if (seq !== suggestSeq) return
    suggest_word.value = []
  }
}

const handleTabChange = (tab: SearchTab) => {
  currentTab.value = tab
}

const handleLayoutChange = (layout: SearchLayout) => {
  if (layout === currentLayout.value) return
  currentLayout.value = layout
}

const handleFilterChange = (nextFilter: SearchFilterState) => {
  Object.assign(filter, nextFilter)
}

const handleRelatedSearch = (word: string) => {
  const nextKeyword = word.trim()
  if (!nextKeyword || nextKeyword === keyword.value) return
  addSearchHistory(getHistoryScope(), nextKeyword)
  router.push({
    name: 'search',
    params: { keyword: nextKeyword },
    query: { ...route.query }
  })
}

// 搜索条件（关键词 / tab / 布局 / 筛选）变化时统一触发一次重新搜索
const searchCriteria = computed(() => ({
  keyword: keyword.value.trim(),
  tab: currentTab.value,
  layout: currentLayout.value,
  filterKey: `${filter.sort_type}|${filter.public_time}|${filter.filter_duration}|${filter.search_range}|${filter.content_type}`
}))

watch(searchCriteria, (next, prev) => {
  if (!prev) return
  if (next.keyword !== prev.keyword) {
    searchSuggest(next.keyword)
    // 新关键词不沿用上一个关键词的筛选条件，重置后由本次 watcher 再触发一次搜索
    if (hasActiveFilter.value) {
      Object.assign(filter, createDefaultFilter())
      return
    }
  }
  fetchSearch(false)
})

// 无限滚动加载（监听 window 滚动，距离底部 600px 时加载下一页）
const SCROLL_LOAD_DISTANCE = 600

const handleLoadMore = () => {
  if (
    loading.value ||
    loadingMore.value ||
    loadError.value ||
    !hasMore.value ||
    currentItemCount.value === 0
  ) {
    return
  }
  fetchSearch(true)
}

const checkReachBottom = () => {
  if (loading.value || loadingMore.value) return
  const scrollHeight =
    document.documentElement.scrollHeight || document.body.scrollHeight
  const scrollBottom =
    (window.scrollY || document.documentElement.scrollTop || 0) +
    window.innerHeight
  if (scrollHeight - scrollBottom <= SCROLL_LOAD_DISTANCE) {
    handleLoadMore()
  }
}

// 滚动事件用 requestAnimationFrame 节流，避免每次 scroll 都同步读取布局属性
let scrollRaf = 0
const handleWindowScroll = () => {
  if (scrollRaf) return
  scrollRaf = requestAnimationFrame(() => {
    scrollRaf = 0
    checkReachBottom()
  })
}

onMounted(() => {
  fetchSearch(false)
  searchSuggest(keyword.value)
  window.addEventListener('scroll', handleWindowScroll, { passive: true })
})

onUnmounted(() => {
  fetchSeq++
  suggestSeq++
  window.removeEventListener('scroll', handleWindowScroll)
  if (scrollRaf) {
    cancelAnimationFrame(scrollRaf)
    scrollRaf = 0
  }
})
</script>

<template>
  <div class="search-container">
    <div class="search-content">
      <div class="search-center">
        <div class="search-center-head">
          <search-tabs
            :tab="currentTab"
            :layout="currentLayout"
            :filter="filter"
            @update:tab="handleTabChange"
            @update:layout="handleLayoutChange"
            @update:filter="handleFilterChange"
          />
        </div>
        <div class="search-center-content">
          <div class="search-result-area">
            <Loading :show="loading" />

            <div v-if="!loading && loadError" class="search-empty-state">
              <p class="empty-title">搜索失败，请稍后重试</p>
              <button type="button" class="retry-btn" @click="retrySearch">
                重新搜索
              </button>
            </div>

            <div
              v-else-if="!loading && currentItemCount === 0"
              class="search-empty-state"
            >
              <div class="empty-icon">
                <svg-icon icon="sider-search" />
              </div>
              <p class="empty-title">暂无搜索结果</p>
              <p class="empty-desc">换个关键词试试吧</p>
            </div>

            <template v-else-if="!loading">
              <search-single
                v-if="currentTab === 'general' && currentLayout === 'single'"
                :searchResult="singleGeneralList"
              />
              <search-multi
                v-else-if="currentTab === 'general'"
                :searchResult="searchResult"
              />
              <search-video
                v-else-if="currentTab === 'video'"
                :videoResult="videoResult"
              />
              <search-user
                v-else-if="currentTab === 'user'"
                :userResult="userList"
              />
              <search-live
                v-else-if="currentTab === 'live'"
                :liveResult="liveList"
              />
            </template>

            <Loading :show="loadingMore" />
            <ListFooter
              v-if="
                !loading &&
                !loadError &&
                currentItemCount > 0 &&
                !hasMore &&
                !loadingMore
              "
            />
          </div>
        </div>
      </div>
      <div class="search-sidebar">
        <search-sidebar
          :query="keyword"
          :searchData="suggest_word"
          @search="handleRelatedSearch"
        />
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.search-container {
  display: flex;
  flex: 1;
  justify-content: center;
  position: relative;
  z-index: 1;
}

.search-content {
  width: 1520px;
  display: flex;

  .search-center {
    flex: 1 1;
    width: 0;

    .search-center-head {
      background-color: var(--color-bg-b0);
      box-sizing: content-box;
      margin-left: -34px;
      padding: 0 34px;
      position: fixed;
      transition: transform 0.4s;
      z-index: 200;
      width: 1250px;
    }

    .search-center-content {
      width: calc(100% - 30px);
    }

    .search-result-area {
      margin-top: 66px;
      min-height: 400px;
    }
  }

  .search-sidebar {
    width: 240px;
    flex-shrink: 0;
    height: 100%;
    position: relative;
    z-index: 300;
  }
}

.search-empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 120px 0 60px;
  color: var(--color-text-t3);

  .empty-icon {
    width: 72px;
    height: 72px;
    border-radius: 50%;
    background-color: var(--color-fill-tag-grey);
    display: flex;
    align-items: center;
    justify-content: center;
    margin-bottom: 16px;

    :deep(.svg-icon) {
      width: 36px;
      height: 36px;
      color: var(--color-text-t4);
    }
  }

  .empty-title {
    margin: 0;
    font-size: 16px;
    line-height: 24px;
    color: var(--color-text-t2);
  }

  .empty-desc {
    margin: 6px 0 0;
    font-size: 13px;
    line-height: 20px;
    color: var(--color-text-t4);
  }

  .retry-btn {
    margin-top: 16px;
    height: 32px;
    padding: 0 16px;
    border: none;
    border-radius: 6px;
    background-color: var(--color-primary);
    color: #fff;
    font-size: 14px;
    cursor: pointer;
  }
}

@media screen and (max-width: 1800px) and (min-width: 1081px) {
  .search-content {
    padding-left: 60px;
    padding-right: 60px;
    width: 100%;
  }

  .search-center-content {
    width: calc(100% - 30px);
  }

  .search-center-head {
    width: calc(100% - var(--navigation-width) - 390px) !important;
  }
}

@media screen and (max-width: 1080px) and (min-width: 1021px) {
  .search-center-head,
  .search-center-content,
  .search-content {
    width: 888px;
  }

  .search-sidebar {
    display: none;
  }
}

@media screen and (max-width: 1020px) and (min-width: 861px) {
  .search-content {
    padding-left: 30px;
    padding-right: 30px;
    width: 100%;
  }

  .search-center-content {
    width: 100%;
  }

  .search-center-head {
    width: calc(100% - var(--navigation-width) - 60px);
  }

  .search-sidebar {
    display: none;
  }
}

@media screen and (max-width: 860px) {
  .search-center-head,
  .search-center-content,
  .search-content {
    width: 728px;
  }

  .search-sidebar {
    display: none;
  }
}

@media screen and (max-width: 810px) {
  .search-content {
    overflow: hidden;
  }
}
</style>