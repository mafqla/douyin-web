<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import { Loading } from '@/components/base'
import { Toast } from '@/components/ui/toast'
import VideoSideList from '../video-side-list/VideoSideList.vue'
import VideoComment from '../video-comment/VideoComment.vue'
import SidebarRelatedVideo from './SidebarRelatedVideo.vue'
import SidebarFolderPlaylist from './SidebarFolderPlaylist.vue'
import SidebarMixPlaylist from './SidebarMixPlaylist.vue'
import SidebarSeriesPlaylist from './SidebarSeriesPlaylist.vue'
import SidebarVideoAi from './SidebarVideoAi.vue'
import type { IAwemeInfo } from '@/api/types/common/aweme'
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

// 短剧数据清理后，避免停留在空的短剧面板（AI抖音 tab 对所有视频可用）
watch(hasSeriesEntry, (hasEntry) => {
  if (!hasEntry && activeName.value === 'drama') {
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
                class="video-tabs-title tab-comment"
                :class="{ active: activeName === 'comment' }"
                @click="handleClick('comment')"
              >
                <span class="video-tabs-title-text">评论</span>
              </div>
              <div
                class="video-tabs-title tab-ai"
                :class="{ active: activeName === 'ai' }"
                @click="handleClick('ai')"
              >
                <span class="video-tabs-title-text tab-ai-label">
                  <svg
                    class="tab-ai-icon"
                    width="16"
                    height="16"
                    viewBox="0 0 16 16"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    aria-hidden="true"
                  >
                    <path
                      d="M5.352 3.497A2.66 2.66 0 0 1 8.12 1.003l.073.004a2.65 2.65 0 0 1 1.838.938c.399.474.629 1.086.605 1.744l-.003.064a2.506 2.506 0 0 1-.076.485l-.068.262 1.15-.295.066-.016c1.393-.322 2.825.479 3.2 1.836l.03.108a2.557 2.557 0 0 1-.314 1.911l-.035.057c-.336.52-.857.925-1.5 1.107l-.063.017a2.617 2.617 0 0 1-.493.079l-.274.017.642.988.037.056c.728 1.185.42 2.739-.73 3.524l-.057.038a2.668 2.668 0 0 1-2.043.357l-.066-.015a2.63 2.63 0 0 1-1.533-1.063l-.035-.053-.034-.053a2.635 2.635 0 0 1-.194-.384l-.101-.25-.755.904c-.913 1.094-2.545 1.306-3.677.458l-.054-.041a2.582 2.582 0 0 1-.976-1.801l-.006-.066a2.566 2.566 0 0 1 .947-2.16l.21-.173-1.108-.427C1.363 8.636.653 7.135 1.168 5.8A2.62 2.62 0 0 1 2.67 4.302a2.68 2.68 0 0 1 2.382.218l.23.143.07-1.168zm2.726-1.313a1.437 1.437 0 0 0-1.52 1.281v.005l-.275 4.462a.027.027 0 0 1-.031.024l-.007-.002-.098-.037-1.259-.486c.1-.167.168-.359.186-.578l.003-.054a1.43 1.43 0 0 0-.739-1.321l-.049-.025-.062-.03a1.453 1.453 0 0 0-.883-.09l-.06.014a1.43 1.43 0 0 0-.986.856 1.414 1.414 0 0 0 .767 1.82l.005.002 4.227 1.637c.018.007.022.029.012.04l-.066.08-.86 1.03a1.366 1.366 0 0 0-.462-.336l-.04-.017-.05-.02a1.477 1.477 0 0 0-1.503.284l-.04.037a1.409 1.409 0 0 0 .11 2.098 1.458 1.458 0 0 0 1.993-.156l.002-.002.001-.001 2.889-3.45a.03.03 0 0 1 .023-.01c.008 0 .014.002.018.006l.004.006.055.086.728 1.121c-.167.072-.326.18-.465.329l-.03.031a1.419 1.419 0 0 0-.2 1.587 1.456 1.456 0 0 0 2.058.546 1.409 1.409 0 0 0 .465-1.916v-.003l-.002-.002-2.442-3.77-.003-.006a.025.025 0 0 1 .02-.032l.1-.026 1.31-.337c.02.193.08.387.195.576.305.493.887.772 1.469.678l.067-.013c.333-.069.611-.246.81-.483l.174-.262c.149-.286.2-.622.122-.959l-.01-.043a1.441 1.441 0 0 0-1.706-1.027h-.006L7.64 6.447h-.001c-.008.003-.017 0-.024-.005a.027.027 0 0 1-.01-.022l.008-.12.08-1.31A1.444 1.444 0 0 0 9.42 3.819a1.387 1.387 0 0 0-.178-.924l-.033-.053a1.44 1.44 0 0 0-1.086-.654l-.045-.004z"
                      fill="currentColor"
                    ></path>
                  </svg>
                  <span>AI</span>
                </span>
              </div>
              <div
                class="video-tabs-title tab-works"
                :class="{ active: activeName === 'works' }"
                @click="handleClick('works')"
              >
                <span class="video-tabs-title-text">TA的作品</span>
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
              <div
                v-if="folder && !hasSeriesEntry"
                class="video-tabs-title tab-folder"
                :class="{ active: activeName === 'folder' }"
                @click="handleClick('folder')"
              >
                <span class="video-tabs-title-text">收藏夹</span>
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
          <!-- AI抖音（自动识别当前视频内容并总结） -->
          <div
            class="video-tabs-content-item ai"
            v-show="activeName === 'ai'"
            data-scrollable
          >
            <SidebarVideoAi
              v-if="props.currentAweme"
              :key="props.currentAweme.aweme_id"
              :aweme="props.currentAweme"
            />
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
  --color-bg-b3: rgba(51, 52, 63, 1);
  --container-bg: rgba(255, 255, 255, 0.06);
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

          .tab-ai-label {
            display: inline-flex;
            align-items: center;
            gap: 4px;
            vertical-align: middle;
          }

          .tab-ai-icon {
            width: 15px;
            height: 15px;
            display: block;
            flex-shrink: 0;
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
