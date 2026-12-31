<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import { Loading } from '@/components/common'
import { Toast } from '@/components/ui/toast'
import VideoSideList from '../video-side-list/video-side-list.vue'
import VideoComment from '../video-comment/video-comment.vue'
import SidebarRelatedVideo from './sidebar-related-video.vue'
import SidebarFolderPlaylist from './sidebar-folder-playlist.vue'
import SidebarMixPlaylist from './sidebar-mix-playlist.vue'
import SidebarSeriesPlaylist from './sidebar-series-playlist.vue'
import SidebarSeriesAi from './sidebar-series-ai.vue'
import type { IAwemeInfo } from '@/api/tyeps/common/aweme'
import { useSidebarStore, type SidebarTabType } from '@/stores/sidebar'

const sidebarStore = useSidebarStore()

const activeName = ref<SidebarTabType>('comment')

const handleClick = async (tab: SidebarTabType) => {
  if (tab === 'collection') {
    if (sidebarStore.isLoadingMix) return
    const videoMixId = props.currentAweme?.mix_info?.mix_id
    const currentEpisode =
      props.currentAweme?.mix_info?.statis?.current_episode
    // 当前作品属于合集时，打开并定位到当前播放的集数
    if (videoMixId) {
      const ok = await sidebarStore.openMixById(
        videoMixId,
        false,
        currentEpisode
      )
      if (ok) {
        activeName.value = 'collection'
        sidebarStore.setActiveTab('collection')
        return
      }
      Toast.error('合集加载失败，请稍后重试')
      activeName.value = 'works'
      sidebarStore.setActiveTab('works')
      return
    }
    // 当前作品不属于合集时，默认展示作者自己的合集
    const authorMixIds = new Set(authorMixList.value.map((item) => item.mix_id))
    const hasAuthorMixLoaded =
      sidebarStore.currentMix &&
      authorMixIds.has(sidebarStore.currentMix.mix_id)
    if (!hasAuthorMixLoaded) {
      const firstMix = authorMixList.value[0]
      if (firstMix) {
        const ok = await sidebarStore.openMixById(firstMix.mix_id)
        if (ok) {
          activeName.value = 'collection'
          sidebarStore.setActiveTab('collection')
          return
        }
        Toast.error('合集加载失败，请稍后重试')
        activeName.value = 'works'
        sidebarStore.setActiveTab('works')
        return
      }
    }
  }
  activeName.value = tab
  // 同步到 store
  sidebarStore.setActiveTab(tab)
}

const props = defineProps<{
  aweme_id?: string
  user_sec_id?: string
  username?: string
  author_id?: number
  relatedText?: string
  // 当前播放的视频信息（用于相关推荐显示第一个）
  currentAweme?: IAwemeInfo
}>()

// 从 store 获取收藏夹信息
const folder = computed(() => sidebarStore.currentFolder)

// 从 store 获取合集信息
const mix = computed(() => sidebarStore.currentMix)

// 当前是否通过短剧入口打开（显示抖音短剧侧栏 tab）
const hasSeriesEntry = computed(() => Boolean(sidebarStore.currentSeries))

// 当前作者的合集列表（按 sec_uid 隔离）
const authorMixList = computed(() =>
  sidebarStore.getUserMixList(props.user_sec_id)
)

// 只有作者有合集（或当前作品属于合集）时才显示合集选项卡
const hasCollectionEntry = computed(
  () =>
    authorMixList.value.length > 0 ||
    Boolean(props.currentAweme?.mix_info?.mix_id)
)

// 切换作者时清空上一个作者的合集播放状态，避免串用
watch(
  () => props.user_sec_id,
  (newId, oldId) => {
    if (newId && newId !== oldId) {
      sidebarStore.clearMix()
    }
  }
)

// 当前播放作品变化时，如果正停留在合集 tab，同步到新作品所属合集并定位当前集
watch(
  () => props.aweme_id,
  async (newId, oldId) => {
    if (!newId || newId === oldId) return
    if (sidebarStore.activeTab !== 'collection') return
    const videoMixId = props.currentAweme?.mix_info?.mix_id
    if (videoMixId) {
      await sidebarStore.openMixById(
        videoMixId,
        false,
        props.currentAweme?.mix_info?.statis?.current_episode
      )
    } else {
      const firstMix = authorMixList.value[0]
      if (firstMix) {
        await sidebarStore.openMixById(firstMix.mix_id)
      } else {
        sidebarStore.clearMix()
        activeName.value = 'works'
        sidebarStore.setActiveTab('works')
      }
    }
  }
)

// 若当前在合集 tab 但作者没有任何合集，退回作品 tab
watch(hasCollectionEntry, (hasEntry) => {
  if (!hasEntry && activeName.value === 'collection') {
    activeName.value = 'works'
    sidebarStore.setActiveTab('works')
  }
})

// 短剧数据清理后，避免停留在空的短剧/AI 面板
watch(hasSeriesEntry, (hasEntry) => {
  if (!hasEntry && (activeName.value === 'drama' || activeName.value === 'ai')) {
    activeName.value = 'comment'
    sidebarStore.setActiveTab('comment')
  }
})

// 当有收藏夹信息时，默认切换到收藏夹 tab
watch(
  folder,
  (newFolder) => {
    if (newFolder) {
      activeName.value = 'folder'
      sidebarStore.setActiveTab('folder')
    }
  },
  { immediate: true }
)

// 监听 store 中 activeTab 的变化，同步到本地状态
watch(
  () => sidebarStore.activeTab,
  (newTab) => {
    if (newTab !== activeName.value) {
      activeName.value = newTab
    }
  },
  { immediate: true }
)
</script>
<template>
  <div class="video-sidebar">
    <div class="related-video-card">
      <div class="video-tabs">
        <div class="video-tabs-top">
          <div class="video-tabs-top-content">
            <div class="video-tabs-bar" :class="{ 'is-series': hasSeriesEntry }">
              <div
                v-if="folder && !hasSeriesEntry"
                class="video-tabs-title"
                :class="{ active: activeName === 'folder' }"
                @click="handleClick('folder')"
              >
                <span class="video-tabs-title-text">收藏夹</span>
              </div>
              <div
                class="video-tabs-title tab-works"
                :class="{ active: activeName === 'works' }"
                @click="handleClick('works')"
              >
                <span class="video-tabs-title-text">TA的作品</span>
              </div>
              <div
                class="video-tabs-title tab-comment"
                :class="{ active: activeName === 'comment' }"
                @click="handleClick('comment')"
              >
                <span class="video-tabs-title-text">评论</span>
              </div>
              <div
                v-if="hasSeriesEntry"
                class="video-tabs-title tab-ai"
                :class="{ active: activeName === 'ai' }"
                @click="handleClick('ai')"
              >
                <span class="video-tabs-title-text">AI</span>
              </div>
              <div
                class="video-tabs-title tab-collection"
                :class="{ active: activeName === 'collection' }"
                @click="handleClick('collection')"
                v-if="hasCollectionEntry && !hasSeriesEntry"
              >
                <span class="video-tabs-title-text">合集</span>
              </div>
              <div
                v-if="hasSeriesEntry"
                class="video-tabs-title tab-drama"
                :class="{ active: activeName === 'drama' }"
                @click="handleClick('drama')"
              >
                <span class="video-tabs-title-text">短剧</span>
              </div>
              <div
                class="video-tabs-title tab-related"
                :class="{ active: activeName === 'related' }"
                @click="handleClick('related')"
              >
                <span class="video-tabs-title-text">相关推荐</span>
              </div>
            </div>
            <div class="video-sidebar-close" @click="$emit('closeComments')">
              <svg-icon class="icon" icon="close" />
            </div>
          </div>
        </div>

        <div class="video-tabs-border"></div>
        <div class="video-tabs-content">
          <!-- TA的作品 -->
          <div
            class="video-tabs-content-item works"
            v-show="activeName === 'works'"
          >
            <video-side-list
              :key="props.user_sec_id"
              :user_sec_id="props.user_sec_id ?? ''"
              :username="props.username ?? ''"
              :aweme_id="props.aweme_id ?? ''"
            />
          </div>
          <!-- 评论 -->
          <div
            class="video-tabs-content-item"
            v-show="activeName === 'comment'"
          >
            <video-comment
              :key="props.aweme_id"
              :id="props.aweme_id"
              :author_id="props.author_id"
              :relatedText="props.relatedText"
            />
          </div>
          <!-- 合集 -->
          <div
            v-if="hasCollectionEntry"
            class="video-tabs-content-item collection"
            v-show="activeName === 'collection'"
          >
            <SidebarMixPlaylist
              v-if="mix"
              :key="mix.mix_id"
              :mix="mix"
              :aweme_id="props.aweme_id ?? ''"
            />
            <Loading v-else :show="true" />
          </div>
          <!-- 短剧 -->
          <div
            v-if="hasSeriesEntry"
            class="video-tabs-content-item drama"
            v-show="activeName === 'drama'"
            data-scrollable
          >
            <SidebarSeriesPlaylist :aweme_id="props.aweme_id ?? ''" />
          </div>
          <!-- AI（短剧侧栏） -->
          <div
            v-if="hasSeriesEntry"
            class="video-tabs-content-item ai"
            v-show="activeName === 'ai'"
            data-scrollable
          >
            <SidebarSeriesAi />
          </div>
          <!-- 相关推荐 -->
          <div
            class="video-tabs-content-item related"
            v-show="activeName === 'related'"
            data-scrollable
          >
            <SidebarRelatedVideo
              v-if="props.aweme_id"
              :key="props.aweme_id"
              :awemeId="props.aweme_id"
              :currentAweme="props.currentAweme"
            />
          </div>
          <!-- 收藏夹播放列表 -->
          <div
            v-if="folder"
            class="video-tabs-content-item folder"
            v-show="activeName === 'folder'"
          >
            <SidebarFolderPlaylist
              :folder="folder"
              :aweme_id="props.aweme_id ?? ''"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.video-sidebar {
  --video-tabs-height: 46px;
  // 强制使用 dark 主题变量
  --color-primary: #fe2c55;
  --color-secondary-default: rgba(255, 255, 255, 0.08);
  --color-secondary-hover: rgba(255, 255, 255, 0.12);
  --color-bg-b0: rgba(37, 38, 50, 1);
  --color-bg-b1: rgba(37, 38, 50, 1);
  --color-bg-b2: rgba(51, 52, 63, 1);
  --color-bg-b1-white: rgba(37, 38, 50, 1);
  --color-text-t0: rgba(255, 255, 255, 1);
  --color-text-t1: rgba(255, 255, 255, 0.9);
  --color-text-t2: rgba(255, 255, 255, 0.75);
  --color-text-t3: rgba(255, 255, 255, 0.5);
  --color-text-t4: rgba(255, 255, 255, 0.34);
  --color-line-l1: rgba(255, 255, 255, 0.2);
  --color-line-l2: rgba(255, 255, 255, 0.16);
  --color-line-l3: rgba(255, 255, 255, 0.04);
  --color-fill-hover: rgba(255, 255, 255, 0.08);

  width: 336px;
  background-color: rgba(0, 0, 0, 0.7);
  height: 100%;
  overflow: -moz-scrollbars-none;
  position: relative;
  scrollbar-width: none;
  transform: translateZ(0);
  z-index: 3;

  .related-video-card {
    scrollbar-width: none;
    width: 100%;
    height: 100%;
    flex-direction: column;
    display: flex;
    position: absolute;
    top: 0px;
    border-width: 0px;
    border-style: initial;
    border-color: initial;
    border-image: initial;
    border-radius: 0px;

    .video-tabs {
      height: 100%;
      display: flex;
      flex-direction: column;

      &-top {
        padding: 0px 16px;
        height: var(--video-tabs-height);

        &-content {
          color: rgba(249, 249, 249, 0.6);
          width: 100%;
          position: relative;
          flex-shrink: 1;
          font-size: 14px;
          font-style: normal;
          font-weight: 400;
          line-height: 20px;

          box-sizing: border-box;
        }
        & * {
          user-select: none;
        }
      }
      &-bar {
        position: relative;
        white-space: nowrap;
        outline: none;
        &.is-series {
          display: flex;
          align-items: center;
          .video-tabs-title {
            flex: 0 0 auto;
          }
          .tab-comment { order: 1; }
          .tab-ai { order: 2; }
          .tab-works { order: 3; }
          .tab-drama { order: 4; }
          .tab-related { order: 5; }
        }
        &::after {
          content: '';
          height: 0px;
          clear: both;
          display: block;
        }
        .video-tabs-title {
          font-size: 14px;
          line-height: var(--video-tabs-height);
          text-align: center;
          font-weight: 400;
          outline: none;
          border-bottom: 3px solid transparent;
          padding: 0;
          box-sizing: border-box;
          color: var(--color-text-t2);
          display: inline-block;
          position: relative;
          cursor: pointer;
          margin-right: 16px;
          line-height: var(--video-tabs-height);

          &:not(:last-of-type) {
            margin-right: 24px;
          }

          &:hover {
            color: rgba(249, 249, 249, 1);
          }

          &.active,
          &.active:hover {
            color: rgba(249, 249, 249, 1);
            border-bottom: 3px solid var(--color-primary);
          }
        }
      }

      &-border {
        width: calc(100% + 32px);
        height: 1px;
        min-height: 1px;
        opacity: 0.06;
        z-index: 12;
        background-color: rgb(255, 255, 255);
        display: block;
        position: relative;
        left: 0px;
      }
      &-content {
        height: calc(100% - var(--video-tabs-height));
        scrollbar-width: none;
        flex: 1 1 0%;
        &-item {
          height: 100%;
          overflow-y: auto;
          scrollbar-width: none;
          &::-webkit-scrollbar {
            display: none;
          }
          &.works {
            padding: 0 16px;
          }
          &.related {
            padding: 0 16px;
          }
          &.folder {
            padding: 0 16px;
          }
          &.collection {
            padding: 0 16px;
          }
          &.drama,
          &.ai {
            padding: 0;
            overflow: hidden;
          }
        }
      }
    }
  }
  .video-sidebar-close {
    align-items: center;
    margin: 0 -8px 0 0;
    display: flex;
    position: absolute;
    top: 50%;
    right: 0;
    transform: translateY(-50%);
    cursor: pointer;

    .icon {
      width: 36px;
      height: 36px;
      color: rgba(255, 255, 255, 0.34);
    }
  }
}

@media screen and (min-width: 1440px) and (max-width: 2560px) {
  .video-sidebar {
    --video-tabs-height: calc(2.32143vw + 12.5714px);
    width: 28.5714285714%;

    .related-video-card .video-tabs .video-tabs-bar .video-tabs-title {
      font-size: calc(0.535714vw + 6.28571px);
    }
  }
}

@media screen and (min-width: 2560px) {
  .video-sidebar {
    --video-tabs-height: 72px;
    width: 656px;

    .related-video-card .video-tabs .video-tabs-bar .video-tabs-title {
      font-size: 20px;
    }
  }
}
</style>
