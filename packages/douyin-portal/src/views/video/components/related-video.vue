<script setup lang="ts">
import apis from '@/api/apis'
import type { IAuthor } from '@/api/tyeps/common/author'
import type { IAwemeInfo } from '@/api/tyeps/common/aweme'
import Loading from '@/components/common/loading.vue'
import { VerifyBadge } from '@/components/common'
import { useCount } from '@/hooks'
import { formatMillisecondsToTime } from '@/utils/date-format'
import { getAwemeLink } from '@/utils/aweme-link'
import { useSidebarStore } from '@/stores/sidebar'
import RelatedVideoItem from './related-video-item.vue'
import type { IMixInfo } from '@/api/tyeps/common/mix'

interface Props {
  author: IAuthor
  awemeId: string
  // 当前播放的视频信息（显示在第一个）
  currentAweme?: IAwemeInfo
}
const props = defineProps<Props>()

const sidebarStore = useSidebarStore()

const loading = ref(true)
const followers = useCount(props.author.follower_count)
const likes = useCount(props.author.total_favorited)
//是否关注
const isFollow = ref(Boolean(props.author.follow_status))
const awemeList = ref<IAwemeInfo[]>([])
const params = reactive({
  aweme_id: String(props.awemeId),
  count: '20',
  filterGids: '',
  refresh_index: '1'
})

// 同步视频列表到 store（包含当前视频）
watch(
  [() => awemeList.value, () => props.currentAweme],
  ([newList, currentAweme]) => {
    // 将当前视频和相关推荐合并后同步到 store
    const fullList = currentAweme ? [currentAweme, ...newList] : newList
    sidebarStore.setRelatedVideoList(fullList)
  },
  { immediate: true }
)

// 当前视频所属合集（视频详情页右侧展示合集列表，点击切换集数）
const mixVideos = ref<IAwemeInfo[]>([])
const mixDetail = ref<any>(null)
const mixListRef = ref<HTMLElement | null>(null)
// 作者拥有的合集列表（作者头部合集卡片）
const authorMixList = ref<IMixInfo[]>([])
const selectedMixId = ref('')
let mixRequestSeq = 0

const displayMixName = computed(() => {
  return (
    mixDetail.value?.mix_name ||
    displayAuthorMixList.value.find((item) => item.mix_id === selectedMixId.value)
      ?.mix_name ||
    props.currentAweme?.mix_info?.mix_name ||
    ''
  )
})

// 展示用作者合集：接口未返回当前作品的合集时（如短剧类合集）兜底展示当前合集
const displayAuthorMixList = computed(() => {
  const list = [...authorMixList.value]
  const currentMix = props.currentAweme?.mix_info
  if (
    currentMix?.mix_id &&
    !list.some((item) => item.mix_id === currentMix.mix_id)
  ) {
    list.unshift({
      mix_id: currentMix.mix_id,
      mix_name: currentMix.mix_name
    } as IMixInfo)
  }
  return list
})

const getAuthorMixList = async (secUid?: string) => {
  if (!secUid) {
    authorMixList.value = []
    return
  }
  try {
    const res = await apis.getUserMix(secUid, 12, '0', 1)
    authorMixList.value = res?.mix_infos || []
  } catch (error) {
    authorMixList.value = []
  }
}

watch(
  () => props.author?.sec_uid,
  (secUid) => {
    getAuthorMixList(secUid)
  },
  { immediate: true }
)

// 将当前播放的合集项滚动到可视区域（仅在右侧可见栏中生效）
const scrollToCurrentMixItem = () => {
  const ul = mixListRef.value
  if (!ul) return
  const item = ul.querySelector('.list-item.is-playing') as HTMLElement | null
  if (!item) return
  const rect = item.getBoundingClientRect()
  if (rect.width === 0 && rect.height === 0) return
  const viewportHeight =
    window.innerHeight || document.documentElement.clientHeight
  if (rect.top < 80 || rect.bottom > viewportHeight - 16) {
    item.scrollIntoView({ block: 'nearest' })
  }
}

const loadMixInfo = async (mixId?: string, locateCurrent = false) => {
  const seq = ++mixRequestSeq
  if (!mixId) {
    mixVideos.value = []
    mixDetail.value = null
    return
  }
  try {
    const count = 20
    let cursor = 0
    if (locateCurrent) {
      const episode =
        props.currentAweme?.mix_info?.statis?.current_episode || 0
      // 当前集较靠后时加载包含当前集的一页，并让当前集尽量靠近可见区域顶部
      if (episode > count) {
        cursor = Math.max(0, episode - 1 - 4)
      }
    }
    const [detailRes, videosRes] = await Promise.all([
      apis.getMixDetail(mixId),
      apis.getUserMixDetail({ mix_id: mixId, cursor, count })
    ])
    if (seq !== mixRequestSeq) return
    mixDetail.value =
      detailRes?.mix_info ||
      (props.currentAweme?.mix_info?.mix_id === mixId
        ? props.currentAweme?.mix_info
        : authorMixList.value.find((item) => item.mix_id === mixId))
    mixVideos.value = videosRes?.aweme_list || []
    if (locateCurrent) {
      await nextTick()
      scrollToCurrentMixItem()
    }
  } catch (error) {
    if (seq === mixRequestSeq) {
      console.warn('获取详情页合集失败:', error)
    }
  }
}

// 点击作者头部合集卡片：切换到对应合集，当前视频所属合集则定位到当前集
const handleAuthorMixClick = (mix: IMixInfo) => {
  const isCurrentMix = mix.mix_id === props.currentAweme?.mix_info?.mix_id
  selectedMixId.value = mix.mix_id
  loadMixInfo(mix.mix_id, isCurrentMix)
}

// 当前视频或其所属合集变化时，重新加载并定位到当前播放的集数
watch(
  () => [props.currentAweme?.mix_info?.mix_id, props.awemeId] as const,
  ([mixId]) => {
    selectedMixId.value = mixId || ''
    loadMixInfo(mixId || undefined, true)
  },
  { immediate: true }
)

const getVideoRelated = async (isLoadMore = false) => {
  loading.value = true
  try {
    const res = await apis.getVideoRelated(
      params.aweme_id,
      params.count,
      params.filterGids,
      params.refresh_index
    )
    // 如果是第一次请求，则添加到列表，否则追加到列表
    if (!isLoadMore) {
      awemeList.value = res.aweme_list
    } else {
      awemeList.value = [...awemeList.value, ...res.aweme_list]
    }
    loading.value = false
  } catch (error) {
    console.log(error)
  }
}

// 监听 awemeId 变化，重新请求相关视频（但不重置已有列表）
watch(
  () => props.awemeId,
  (newId, oldId) => {
    // 检查新视频是否已在列表中
    const isInList = sidebarStore.relatedVideoList.some(
      (item) => item.aweme_id === newId
    )
    if (isInList) {
      // 如果在列表中，只更新 params.aweme_id，不重新请求
      params.aweme_id = newId
    } else {
      // 如果不在列表中，重置并重新请求
      params.aweme_id = newId
      params.refresh_index = '1'
      params.filterGids = ''
      awemeList.value = []
      getVideoRelated()
    }
  }
)

// 初始加载
getVideoRelated()

// 检测页面宽度，小于50%时展示加载更多按钮
const isLoadButtonVisible = ref(false)

const updateLoad = () => {
  // console.log(window.innerWidth, isLoadButtonVisible.value)
  isLoadButtonVisible.value =
    window.innerWidth < 1032 && params.refresh_index < '2'
  if (window.innerWidth >= 1032) {
    handleLoadMoreClick()
  }
}
onMounted(() => {
  updateLoad()
  window.addEventListener('resize', updateLoad)
})
onUnmounted(() => {
  window.removeEventListener('resize', updateLoad)
})
// 更新页码或相关参数的函数，以备下次请求使用
const updateParamsForNextRequest = () => {
  params.refresh_index = String(Number(params.refresh_index) + 1)
  params.filterGids = awemeList.value.map((item) => item.aweme_id).join(',')
}

// 处理点击加载更多按钮的事件
const handleLoadMoreClick = () => {
  if (params.refresh_index < '2') {
    updateParamsForNextRequest()
    getVideoRelated(true)
  }
}
</script>
<template>
  <div class="related-video">
    <div class="user-info">
      <div class="avatar-content">
        <div class="live-avatar">
          <img
            class="avatar"
            :src="props.author.avatar_thumb.url_list[0]"
            :alt="props.author.nickname"
          />
        </div>
      </div>
      <div class="info-content">
        <div class="username">
          <span class="username-text">{{ props.author.nickname }}</span>
          <VerifyBadge :cert-info="props.author.account_cert_info" />
        </div>
        <p class="stats-container">
          <span class="stats-label">粉丝</span>
          <span class="stats-value">{{ followers }}</span>
          <span class="stats-label">获赞</span>
          <span class="stats-value">{{ likes }}</span>
        </p>
      </div>

      <div class="btn-content">
        <button type="button" class="btn" :class="{ follow: isFollow }">
          {{ isFollow ? '已关注' : '关注' }}
        </button>
      </div>
    </div>
    <!-- 作者拥有的合集卡片：有合集时才显示，点击切换到对应合集 -->
    <div v-if="displayAuthorMixList.length > 0" class="user-mix-list">
      <button
        v-for="mix in displayAuthorMixList"
        :key="mix.mix_id"
        type="button"
        class="user-mix-item"
        :class="{ active: selectedMixId === mix.mix_id }"
        :title="mix.mix_name"
        @click="handleAuthorMixClick(mix)"
      >
        <svg
          class="mix-icon"
          width="16"
          height="16"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
        >
          <path
            d="M3.424 7.743a1.061 1.061 0 0 1 0-1.864l5.434-3.08c.705-.399 1.58-.399 2.284 0l5.434 3.08a1.061 1.061 0 0 1 0 1.864l-5.434 3.08c-.704.399-1.58.399-2.284 0l-5.434-3.08z"
          />
          <path
            d="M2.604 9.69a.767.767 0 0 1 1.027-.255l5.607 3.178c.47.266 1.054.266 1.524 0l5.607-3.178a.767.767 0 0 1 1.027.255.706.706 0 0 1-.265.987l-5.608 3.178a3.104 3.104 0 0 1-3.046 0l-5.608-3.178a.706.706 0 0 1-.265-.987z"
          />
          <path
            d="M3.63 12.68a.767.767 0 0 0-1.026.255.706.706 0 0 0 .265.987L8.477 17.1c.94.533 2.106.533 3.046 0l5.608-3.178a.706.706 0 0 0 .265-.987.767.767 0 0 0-1.027-.255l-5.607 3.178a1.552 1.552 0 0 1-1.524 0L3.631 12.68z"
          />
        </svg>
        <span class="mix-name">{{ mix.mix_name }}</span>
      </button>
    </div>
    <div class="line"></div>
    <!-- 合集：与抖音视频详情页一致，右侧展示合集标题与分集列表 -->
    <div v-if="mixVideos.length > 0" class="aweme-relate mix-relate">
      <div class="title-container">
        <h2 class="h2-title">{{ displayMixName }}</h2>
      </div>
      <ul ref="mixListRef">
        <related-video-item
          v-for="item in mixVideos"
          :key="item.aweme_id"
          :videoTitle="
            item.mix_info?.statis?.current_episode
              ? `第${item.mix_info.statis.current_episode}集：${item.desc}`
              : item.desc
          "
          :videoLink="getAwemeLink(item)"
          :thumbnailSrc="item.video?.cover?.url_list?.[0]"
          :videoDuration="formatMillisecondsToTime(item.video?.duration || 0)"
          :likeCount="useCount(item.statistics?.digg_count || 0)"
          :userName="item.author?.nickname"
          :sec_uid="item.author?.sec_uid"
          :isPlaying="item.aweme_id === props.awemeId"
        />
      </ul>
    </div>
    <div class="aweme-relate">
      <div class="title-container">
        <h2 class="h2-title">推荐视频</h2>
      </div>

      <ul>
        <related-video-item
          v-for="item in awemeList"
          :key="item.aweme_id"
          :videoTitle="item.desc"
          :videoLink="getAwemeLink(item)"
          :thumbnailSrc="item.video.cover.url_list[0]"
          :videoDuration="formatMillisecondsToTime(item.video.duration)"
          :likeCount="useCount(item.statistics.digg_count)"
          :userName="item.author.nickname"
          :sec_uid="item.author.sec_uid"
        />
      </ul>
      <Loading :show="loading" />
      <div
        class="load-container"
        v-if="isLoadButtonVisible"
        @click="handleLoadMoreClick"
      >
        <button type="button" class="load-more-button">点击加载更多</button>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.related-video {
  width: 100%;
}

.user-info {
  height: 90px;
  justify-content: center;
  align-items: center;
  // margin: 11px 0 3px;
  margin: 1px 0 3px;
  display: flex;
}

.avatar-content {
  transition: all 0.3s ease-in;
  transform: scale(1);

  &:hover {
    transition: all 0.3s ease-out;
    transform: scale(1.1);
  }

  .live-avatar {
    width: 60px;
    height: 60px;
    box-sizing: content-box;
    border-radius: 50%;
    flex-grow: 0;
    flex-shrink: 0;
    position: relative;
    overflow: hidden;
    // border: 1px solid rgba(22, 24, 35, 0.06) !important;
    border: 1px solid var(--color-line-l3) !important;

    .avatar {
      border-radius: 50%;
      width: 100%;
      height: 100%;
      position: relative;
    }
  }
}

.info-content {
  flex: 1;
  margin: 0 8px;
  overflow: hidden;

  * {
    text-overflow: ellipsis;
    white-space: nowrap;
    overflow: hidden;
  }

  .username {
    color: var(--color-text-t1);
    height: 28px;
    align-items: center;
    font-size: 16px;
    font-weight: 500;
    line-height: 28px;
    display: flex;

    .username-text {
      color: var(--color-text-t1);
      font-size: 14px;
      font-weight: 400;
      line-height: 22px;
    }
  }

  .stats-container {
    color: var(--color-text-t4);
    font-size: 12px;
    line-height: 20px;

    .stats-label {
      margin-right: 2px;
      font-size: 12px;
      font-weight: 400;
      line-height: 20px;
    }

    .stats-value {
      color: var(--color-text-t1);
      margin-right: 8px;
      font-size: 12px;
      font-weight: 600;
      line-height: 20px;
    }
  }
}

.btn-content {
  .btn {
    margin: 0;
    cursor: pointer;
    border: 0;
    outline: none;
    justify-content: center;
    align-items: center;
    // margin: 0 8px;
    padding: 0 16px;
    display: inline-flex;
    position: relative;
    min-width: 68px;
    height: 32px;
    border-radius: 8px;
    font-size: 14px;

    background-color: var(--color-primary);

    color: var(--color-const-text-white);
  }
}

.line {
  width: 100%;
  height: 1px;
  min-height: 1px;
  background-color: var(--color-line-l3);
  display: block;
  position: relative;
}

.user-mix-list {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  margin: 0 0 12px;
  overflow-x: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }

  .user-mix-item {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 30px;
    padding: 0 12px 0 9px;
    border: none;
    border-radius: 8px;
    background: var(--color-bg-b3);
    color: var(--color-text-t1);
    font-size: 13px;
    font-weight: 400;
    line-height: 30px;
    cursor: pointer;
    transition: background-color 0.15s ease;

    &:hover {
      background: var(--color-fill-hover);
    }

    &.active {
      background: var(--color-fill-hover);
    }

    .mix-icon {
      flex-shrink: 0;
    }

    .mix-name {
      display: block;
      max-width: 112px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
}

.aweme-relate {
  margin-top: 36px;

  &.mix-relate {
    margin-top: 24px;

    .h2-title {
      font-size: 16px;
      font-weight: 500;
      line-height: 22px;
    }
  }

  .title-container {
    justify-content: center;
    align-items: center;
    display: flex;

    .h2-title {
      color: var(--color-text-t1);
      text-overflow: ellipsis;
      font-size: 18px;
      font-weight: 500;
      line-height: 26px;
      white-space: nowrap;
      flex: 1 1 0%;
      overflow: hidden;
    }
  }

  .load-container {
    margin-top: 24px;
    margin-bottom: 48px;
  }

  .load-more-button {
    color: var(--color-text-t4);
    width: 100%;
    cursor: pointer;
    border: 1px solid var(--color-bg-b3);
    background-color: transparent;
    border-radius: 8px;
    outline: none;
    font-size: 12px;
    line-height: 32px;
  }
}
</style>
