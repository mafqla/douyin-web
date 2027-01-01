<script setup lang="ts">
import { userStore } from '@/stores/user'
import { useWindowInfiniteScroll } from '@/composables'
import {
  UserLike,
  UserPost,
  UserHeader,
  UserPage,
  UserTab,
  UserError,
  userModal,
  UserRecord,
  UserCollection,
  UserWatchLater
} from '@/views/user/components'
import DyButton from '@/components/ui/button/Button.vue'
import VideoItem from '@/components/video/video-list/VideoItem.vue'
import ModalPlayer from '@/views/player/ModalPlayer.vue'
import apis from '@/api/apis'
import type { IAwemeInfo } from '@/api/types/common/aweme'
import type {
  IAiNoteItem,
  IAppointmentItem
} from '@/api/types/request-response/myPageRes'

import SwitchButton from '../user/components/user-header/SwitchButton.vue'

// user-post 组件 ref
const userPostRef = ref<InstanceType<typeof UserPost> | null>(null)
// user-like 组件 ref
const userLikeRef = ref<InstanceType<typeof UserLike> | null>(null)
// user-collection 组件 ref
const userCollectionRef = ref<InstanceType<typeof UserCollection> | null>(null)
// user-watch-later 组件 ref
const userWatchLaterRef = ref<InstanceType<typeof UserWatchLater> | null>(null)

// 滚动监听
const { y } = useScroll(window)
const isScroll = ref(false)

watchEffect(() => {
  if (y.value > 160) {
    isScroll.value = true
  } else {
    isScroll.value = false
  }
})
const store = userStore()
const metaTitle = computed(() => {
  return store.userInfo.user.nickname
    ? `${store.userInfo.user.nickname}的抖音 - 抖音`
    : `抖音-记录美好生活`
})
document.title = metaTitle.value
onBeforeUnmount(() => {
  document.title = '抖音-记录美好生活'
})
//编辑资料
const open = ref(false)
const userInfo = ref({
  username: '',
  signature: '',
  avatar: ''
})
const edit = () => {
  open.value = true
  userInfo.value.username = store.userInfo.user.nickname
  userInfo.value.signature = store.userInfo.user.signature
  userInfo.value.avatar = store.userInfo.user.avatar_300x300.url_list[0]
}
const route = useRoute()
const router = useRouter()
const tabs = [
  'posts',
  'recommend',
  'like',
  'favorite_collection',
  'record',
  'watch_later',
  'my_appointment',
  'ai_note'
]
const activeTab = ref()
const handleTabChange = (tab: string) => {
  activeTab.value = tab
  //添加路由
  router.push({
    query: {
      showTab: tab
    }
  })
  // 滚动到顶部
  window.scrollTo(0, 0)
}

watchEffect(() => {
  activeTab.value = route.query.showTab || 'posts'
})

// ========== 统一批量管理按钮逻辑 ==========
// 是否显示批量管理按钮
const showBatchButton = computed(() => {
  if (activeTab.value === 'posts') return true
  if (activeTab.value === 'like') return true
  if (activeTab.value === 'favorite_collection')
    return userCollectionRef.value?.supportBatchMode
  if (activeTab.value === 'watch_later') return true
  return false
})

// 当前是否处于批量管理模式
const currentIsBatchMode = computed(() => {
  if (activeTab.value === 'posts') {
    const postRef = userPostRef.value
    if (!postRef) return false
    if (postRef.activeSubTab === 'video') return postRef.isBatchMode
    if (postRef.activeSubTab === 'mix')
      return postRef.postMixRef?.isBatchMode || false
    if (postRef.activeSubTab === 'private_post')
      return postRef.postPrivateRef?.isBatchMode || false
    return false
  }
  if (activeTab.value === 'like') return userLikeRef.value?.isBatchMode || false
  if (activeTab.value === 'favorite_collection')
    return userCollectionRef.value?.isBatchMode || false
  if (activeTab.value === 'watch_later')
    return userWatchLaterRef.value?.isBatchMode || false
  return false
})

// 批量管理按钮文本
const batchButtonText = computed(() => {
  return currentIsBatchMode.value ? '退出管理' : '批量管理'
})

// 切换批量管理模式
const handleBatchToggle = () => {
  if (activeTab.value === 'posts') {
    const postRef = userPostRef.value
    if (!postRef) return
    if (postRef.activeSubTab === 'video') {
      postRef.toggleBatchMode()
    } else if (postRef.activeSubTab === 'mix') {
      postRef.postMixRef?.toggleBatchMode()
    } else if (postRef.activeSubTab === 'private_post') {
      postRef.postPrivateRef?.toggleBatchMode()
    }
  } else if (activeTab.value === 'like') {
    userLikeRef.value?.toggleBatchMode()
  } else if (activeTab.value === 'favorite_collection') {
    userCollectionRef.value?.toggleBatchMode()
  } else if (activeTab.value === 'watch_later') {
    userWatchLaterRef.value?.toggleBatchMode()
  }
}

// ========== 我的页新增 tab：推荐 / 我的预约 / AI 笔记（复用现有组件实现） ==========

// ---------- 推荐 ----------
const recommendList = ref<IAwemeInfo[]>([])
const recommendLoading = ref(true)
const recommendLoadingMore = ref(false)
const recommendHasMore = ref(true)
const recommendMaxCursor = ref(0)
const recommendLoaded = ref(false)
let recommendRequesting = false

const loadRecommendList = async () => {
  if (recommendRequesting || !recommendHasMore.value) return
  const secUid = store.userInfo?.user?.sec_uid
  if (!secUid) return
  recommendRequesting = true
  recommendLoadingMore.value = true
  try {
    const res = await apis.getUserRecommendFeed({
      sec_user_id: secUid,
      max_cursor: recommendMaxCursor.value,
      min_cursor: 0,
      count: 18,
      from: 1
    })
    const list = res?.aweme_list || []
    recommendList.value = recommendList.value.concat(list)
    recommendMaxCursor.value = res?.max_cursor ?? recommendMaxCursor.value
    recommendHasMore.value = !!res?.has_more && list.length > 0
    recommendLoaded.value = true
  } catch (error) {
    recommendHasMore.value = false
  } finally {
    recommendRequesting = false
    recommendLoading.value = false
    recommendLoadingMore.value = false
  }
}

const openRecommendVideo = (item: IAwemeInfo) => {
  router.push({
    query: {
      ...route.query,
      modal_id: item.aweme_id
    }
  })
}

// ---------- 我的预约 ----------
const appointmentList = ref<IAppointmentItem[]>([])
const appointmentLoading = ref(true)
const appointmentLoaded = ref(false)

const loadAppointmentList = async () => {
  if (appointmentLoading.value && appointmentLoaded.value) return
  appointmentLoading.value = true
  try {
    const res = await apis.getUserAppointmentList()
    appointmentList.value = res?.appointment_list || []
  } catch (error) {
    appointmentList.value = []
  } finally {
    appointmentLoaded.value = true
    appointmentLoading.value = false
  }
}

const pickImageUrl = (value: any): string => {
  if (!value) return ''
  if (typeof value === 'string') return value
  if (Array.isArray(value)) return pickImageUrl(value[0])
  if (Array.isArray(value.url_list)) return value.url_list[0] || ''
  if (value.url) return value.url
  return ''
}

const appointmentCover = (item: IAppointmentItem) =>
  pickImageUrl(
    item.cover ||
      item.cover_url ||
      item.image ||
      item.pic ||
      item.item_info?.cover ||
      item.room_data?.cover
  )

const appointmentTitle = (item: IAppointmentItem) =>
  item.title ||
  item.name ||
  item.appointment_title ||
  item.item_info?.title ||
  item.room_data?.title ||
  item.desc ||
  item.description ||
  '预约内容'

const appointmentDesc = (item: IAppointmentItem) => {
  const desc =
    item.desc ||
    item.description ||
    item.sub_title ||
    item.content ||
    item.status_text ||
    ''
  return desc === appointmentTitle(item) ? '' : desc
}

// ---------- AI 笔记 ----------
const AI_NOTE_PAGE_SIZE = 10
const aiNoteList = ref<IAiNoteItem[]>([])
const aiNoteLoading = ref(true)
const aiNoteLoadingMore = ref(false)
const aiNoteHasMore = ref(true)
const aiNoteOffset = ref(0)
let aiNoteRequesting = false

const loadAiNotes = async () => {
  if (aiNoteRequesting || !aiNoteHasMore.value) return
  aiNoteRequesting = true
  aiNoteLoadingMore.value = true
  try {
    const res = await apis.getAiNoteList(aiNoteOffset.value, AI_NOTE_PAGE_SIZE)
    const list = res?.ai_note_list || []
    aiNoteList.value = aiNoteList.value.concat(list)
    aiNoteOffset.value += list.length
    aiNoteHasMore.value = !!res?.has_more && list.length > 0
  } catch (error) {
    aiNoteHasMore.value = false
  } finally {
    aiNoteRequesting = false
    aiNoteLoading.value = false
    aiNoteLoadingMore.value = false
  }
}

const stripMarkdown = (source: string) =>
  (source || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/[*_`~>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

const aiNoteTitle = (note: IAiNoteItem) => {
  const title = (note.title || '').trim()
  if (title) return title.replace(/[*_`#]/g, '').trim()
  const heading = (note.description || '').match(/^\s{0,3}#{1,6}\s+(.+)$/m)
  if (heading) return heading[1].replace(/[*_`]/g, '').trim()
  const plain = stripMarkdown(note.description || '')
  return plain.slice(0, 24) || 'AI 笔记'
}

const aiNoteExcerpt = (note: IAiNoteItem) => {
  let body = note.description || ''
  if (!note.title) {
    const heading = body.match(/^\s{0,3}#{1,6}\s+.+$/m)
    if (heading) body = body.replace(heading[0], '')
  }
  return stripMarkdown(body).slice(0, 240)
}

const padNumber = (value: number) => String(value).padStart(2, '0')

const formatAiNoteTime = (timestamp: number) => {
  if (!timestamp) return ''
  const ms = timestamp > 9999999999 ? timestamp : timestamp * 1000
  const date = new Date(ms)
  return `${date.getFullYear()}年${padNumber(date.getMonth() + 1)}月${padNumber(
    date.getDate()
  )}日 · ${padNumber(date.getHours())}:${padNumber(date.getMinutes())}`
}

const aiNoteCover = (note: IAiNoteItem) =>
  note.related_item_info?.video?.cover?.url_list?.[0] || ''

const aiNoteVideoList = computed(
  () =>
    aiNoteList.value
      .map((note) => note.related_item_info)
      .filter(Boolean) as unknown as IAwemeInfo[]
)

const openAiNote = (note: IAiNoteItem) => {
  const awemeId = note.related_item_info?.aweme_id
  if (!awemeId) return
  router.push({
    query: {
      ...route.query,
      modal_id: String(awemeId)
    }
  })
}

// 激活对应 tab 时首次加载
watch(
  [activeTab, () => store.userInfo?.user?.sec_uid],
  ([tab, secUid]) => {
    if (tab === 'recommend' && secUid && !recommendLoaded.value) {
      loadRecommendList()
    } else if (tab === 'my_appointment' && !appointmentLoaded.value) {
      loadAppointmentList()
    } else if (tab === 'ai_note' && !aiNoteList.value.length && aiNoteHasMore.value) {
      loadAiNotes()
    }
  },
  { immediate: true }
)

// 触底加载更多（推荐 / AI 笔记）
useWindowInfiniteScroll(
  () => {
    if (activeTab.value === 'recommend') {
      loadRecommendList()
    } else if (activeTab.value === 'ai_note') {
      loadAiNotes()
    }
  },
  { distance: 600 }
)
</script>
<template>
  <loading
    :show="false"
    :isShowText="true"
    text="加载中"
    :center="true"
    :style="{
      height: '100vh',
      position: 'static',
      margin: 'unset',
      transform: 'unset'
    }"
  >
    <error-page
      :show="store.userInfo.status_code !== 2"
      title="用户不存在"
      image="notFound-image"
      :style="{ height: '100vh' }"
    >
      <user-page :backgroundurl="store.userInfo.user.cover_url[0].url_list[0]">
        <template #user-header>
          <user-header :userInfo="store.userInfo">
            <div class="edit">
              <div class="edit-switch">
                <div class="trust-login-switch" v-if="store.isLogin">
                  <div class="trust-login-tips-left">
                    <div class="trust-login-tips-icon">
                      <svg
                        width="15"
                        height="16"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                        class=""
                        viewBox="0 0 15 16"
                      >
                        <path
                          fill-rule="evenodd"
                          clip-rule="evenodd"
                          d="M7.5 15.473a7.5 7.5 0 100-15 7.5 7.5 0 000 15zm.034-12c-.956 0-1.842.367-2.45 1.076-.076.089-.162.22-.243.36-.209.357-.056.805.308.999l.027.014c.396.211.842-.003 1.114-.36.3-.393.715-.588 1.244-.588.787 0 1.338.327 1.338.992 0 .536-.427.94-.91 1.371l-.03.028c-.517.469-1.05.953-1.277 1.857-.01.04-.02.088-.028.14-.077.464.31.86.779.86.423 0 .753-.33.858-.74a.984.984 0 01.027-.092c.185-.512.535-.848.885-1.152.676-.6 1.324-1.227 1.324-2.272 0-1.619-1.366-2.493-2.966-2.493zm-.034 7.5a1.125 1.125 0 100 2.25 1.125 1.125 0 000-2.25z"
                          fill="#2F3035"
                          fill-opacity="0.4"
                        ></path>
                      </svg>
                      <!-- <div class="trust-login-tips-info trust-login-tips-info-bottom">
                        保存登录信息，下次登录免验证
                      </div> -->
                    </div>
                  </div>
                  <switch-button />
                </div>
              </div>

              <div class="edit-content-small">
                <button
                  class="edit-content-btn"
                  v-if="store.isLogin"
                  @click="edit"
                >
                  编辑资料
                </button>
              </div>
              <div class="edit-btn-collect">
                <div class="edit-content">
                  <button class="edit-content-btn" @click="edit">
                    编辑资料
                  </button>
                </div>
              </div>
            </div>
            <user-modal
              :open="open"
              :userInfo="userInfo"
              @close="open = false"
            />
          </user-header>
        </template>

        <template #user-content>
          <user-tab
            :tabs="tabs"
            :activeTab="activeTab"
            :onTabChange="handleTabChange"
          >
            <template v-slot:posts>
              <h2 class="tabs-title">
                <span class="tabs-text">作品</span>
                <div class="user-tabs-count">
                  {{ store.userInfo.user?.aweme_count }}
                </div>
              </h2>
            </template>
            <template v-slot:recommend>
              <span class="tabs-text">推荐</span>
            </template>
            <template v-slot:like>
              <span class="tabs-text">喜欢</span>
              <div class="user-tabs-count">
                {{ store.userInfo.user?.favoriting_count }}
              </div>
              <div class="user-lock" v-if="false">
                <svg-icon icon="lock" class="icon" />
              </div>
            </template>
            <template v-slot:favorite_collection>
              <span class="tabs-text">收藏</span>
              <div class="user-lock">
                <svg-icon icon="lock" class="icon" />
              </div>
            </template>
            <template v-slot:record>
              <span class="tabs-text">观看历史</span>
              <div class="user-lock">
                <svg-icon icon="lock" class="icon" />
              </div>
            </template>
            <template v-slot:watch_later>
              <span class="tabs-text">稍后再看</span>
              <div class="user-lock">
                <svg-icon icon="lock" class="icon" />
              </div>
            </template>
            <template v-slot:my_appointment>
              <span class="tabs-text">我的预约</span>
              <div class="user-lock">
                <svg-icon icon="lock" class="icon" />
              </div>
            </template>
            <template v-slot:ai_note>
              <span class="tabs-text">AI 笔记</span>
              <div class="user-lock">
                <svg-icon icon="lock" class="icon" />
              </div>
            </template>
            <template v-slot:tabs-item-left>
              <!-- 统一的批量管理按钮 -->
              <dy-button
                v-if="showBatchButton"
                type="secondary"
                theme="light"
                size="default"
                style="width: 76px; height: 26px; border-radius: 8px"
                @click="handleBatchToggle"
              >
                {{ batchButtonText }}
              </dy-button>
            </template>
            <template v-slot:taba-content>
              <user-post
                ref="userPostRef"
                :user_id="store.userInfo.user.sec_uid"
                :isSelf="true"
                v-if="activeTab === 'posts'"
              />
              <user-like
                ref="userLikeRef"
                :user_id="store.userInfo.user.sec_uid"
                :uid="store.userInfo.user.uid"
                v-if="activeTab === 'like'"
                :show-like-list="true"
              />
              <user-collection
                ref="userCollectionRef"
                v-if="activeTab === 'favorite_collection'"
              />

              <user-record v-if="activeTab === 'record'" />
              <user-watch-later
                ref="userWatchLaterRef"
                v-if="activeTab === 'watch_later'"
              />

              <!-- 推荐（复用 VideoItem + ModalPlayer） -->
              <div v-if="activeTab === 'recommend'" class="my-recommend">
                <div class="recommend-tip">
                  <span>仅互相关注的人可见</span>
                  <svg-icon icon="down" class="recommend-tip-arrow" />
                </div>
                <Loading :show="recommendLoading">
                  <div v-if="recommendList.length" class="video-list">
                    <VideoItem
                      v-for="item in recommendList"
                      :key="item.aweme_id"
                      :aweme="item"
                      :data-aweme-id="item.aweme_id"
                      :disableClickToggle="true"
                      @click="openRecommendVideo(item)"
                    />
                  </div>
                  <Loading :show="recommendLoadingMore" />
                  <list-footer v-if="!recommendHasMore && recommendList.length" />
                  <user-error
                    v-if="!recommendLoading && !recommendList.length"
                    icon="empty-list-user"
                    title="暂无内容"
                    desc="暂无推荐记录"
                    class="no-show"
                  />
                </Loading>
                <ModalPlayer
                  v-if="route.query.modal_id"
                  :videoList="recommendList"
                  :hasMore="recommendHasMore"
                  @loadMore="loadRecommendList"
                />
              </div>

              <!-- 我的预约（复用 UserError 空状态） -->
              <div v-if="activeTab === 'my_appointment'" class="my-appointment">
                <Loading :show="appointmentLoading">
                  <div v-if="appointmentList.length" class="appointment-list">
                    <div
                      v-for="(item, index) in appointmentList"
                      :key="item.appointment_id ?? index"
                      class="appointment-item"
                    >
                      <img
                        v-if="appointmentCover(item)"
                        class="appointment-cover"
                        :src="appointmentCover(item)"
                        alt=""
                      />
                      <div class="appointment-info">
                        <div class="appointment-title">
                          {{ appointmentTitle(item) }}
                        </div>
                        <div
                          v-if="appointmentDesc(item)"
                          class="appointment-desc"
                        >
                          {{ appointmentDesc(item) }}
                        </div>
                      </div>
                    </div>
                    <list-footer />
                  </div>
                  <user-error
                    v-else-if="!appointmentLoading"
                    icon="empty-list-user"
                    title="暂无内容"
                    desc="暂无预约记录"
                    class="no-show"
                  />
                </Loading>
              </div>

              <!-- AI 笔记（复用 Loading / UserError / ModalPlayer） -->
              <div v-if="activeTab === 'ai_note'" class="my-ai-note">
                <Loading :show="aiNoteLoading">
                  <div v-if="aiNoteList.length" class="ai-note-grid">
                    <div
                      v-for="note in aiNoteList"
                      :key="note.note_id"
                      class="ai-note-card"
                      @click="openAiNote(note)"
                    >
                      <div class="ai-note-title">{{ aiNoteTitle(note) }}</div>
                      <div class="ai-note-desc">{{ aiNoteExcerpt(note) }}</div>
                      <div class="ai-note-time">
                        {{ formatAiNoteTime(note.modify_time || note.create_time) }}
                      </div>
                      <div
                        v-if="note.related_item_info"
                        class="ai-note-video"
                      >
                        <img
                          v-if="aiNoteCover(note)"
                          class="ai-note-cover"
                          :src="aiNoteCover(note)"
                          alt=""
                        />
                        <span class="ai-note-video-desc">
                          {{ note.related_item_info.desc }}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div v-if="aiNoteList.length" class="ai-note-more">
                    <Loading :show="aiNoteLoadingMore" />
                    <list-footer v-if="!aiNoteHasMore" />
                  </div>
                  <user-error
                    v-if="!aiNoteLoading && !aiNoteList.length"
                    icon="empty-list-user"
                    title="暂无内容"
                    desc="暂无 AI 笔记"
                    class="no-show"
                  />
                </Loading>
                <ModalPlayer
                  v-if="route.query.modal_id && aiNoteVideoList.length"
                  :videoList="aiNoteVideoList"
                  :hasMore="aiNoteHasMore"
                  @loadMore="loadAiNotes"
                />
              </div>
            </template>
          </user-tab>
        </template>
      </user-page>
    </error-page>
  </loading>
</template>

<style lang="scss" scoped>
.edit {
  align-content: space-between;
  align-items: center;
  bottom: 8px;
  flex-wrap: wrap;
  height: 112px;
  display: flex;
  position: absolute;
  right: 0px;

  :deep(.content-text) {
    width: 208px;
  }

  .edit-switch {
    display: flex;
    flex-direction: row-reverse;
    width: 100%;

    .trust-login-switch {
      align-items: center;
      display: inline-flex;
      position: relative !important;
      height: 100%;

      .trust-login-tips-left {
        display: inline-block;
        left: -12px;
        top: 2px;
        .trust-login-tips-icon {
          cursor: pointer;
          height: 16px;
          width: 16px;

          svg path {
            fill: var(--color-text-t4);
          }
        }
      }
    }
  }
  .edit-content-small {
    display: none;
  }
  .edit-content-btn {
    background: var(--bgbg-input) !important;
    border: none;
    color: var(--btn-color) !important;
    font-size: 13px;
    font-weight: 400;
    margin: 0;

    align-items: center;
    border: 0;
    cursor: pointer;
    display: inline-flex;
    justify-content: center;
    // margin: 0 8px;
    outline: none;
    padding: 0 16px;
    position: relative;
    border-radius: 12px;
    font-family: PingFang SC, DFPKingGothicGB-Medium, sans-serif;
    // font-size: 14px;
    // font-weight: 500;
    // height: 36px;
    height: 33px;
    line-height: 22px;
    min-width: 88px;
  }
  .edit-btn-collect {
    display: flex;
    margin-left: auto;
    .edit-content {
      display: flex;
    }

    .new-ui {
      border-radius: 12px;
      height: 33px;
      margin: 0 0 0 8px !important;
    }
  }
}

.tabs-title {
  align-items: center;
  font-weight: 400;
  display: flex;
}
.tabs-text,
.user-tabs-count {
  margin-right: 6px;
  font-size: 18px;
  line-height: 26px;
}
.user-lock {
  margin-top: -2px;

  .icon {
    width: 14px;
    height: 16px;
  }
}

.no-show {
  margin: 120px 0;
}

// 推荐
.my-recommend {
  position: relative;

  .recommend-tip {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 4px;
    height: 44px;
    color: var(--color-text-t3);
    font-size: 13px;
    line-height: 21px;
  }

  .recommend-tip-arrow {
    width: 12px;
    height: 12px;
    color: var(--color-text-t3);
  }

  .video-list {
    width: 100%;
    display: flex;
    flex-wrap: wrap;
  }
}

// 我的预约
.my-appointment {
  position: relative;

  .appointment-list {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
    padding-top: 12px;
  }

  .appointment-item {
    width: calc(33.3333% - 10.6667px);
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px;
    border-radius: 12px;
    background-color: var(--color-bg-b1);
  }

  .appointment-cover {
    width: 88px;
    height: 64px;
    border-radius: 8px;
    object-fit: cover;
    flex-shrink: 0;
  }

  .appointment-info {
    flex: 1;
    min-width: 0;
  }

  .appointment-title {
    color: var(--color-text-t1);
    font-size: 14px;
    line-height: 22px;
    font-weight: 500;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .appointment-desc {
    margin-top: 4px;
    color: var(--color-text-t3);
    font-size: 12px;
    line-height: 20px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

// AI 笔记
.my-ai-note {
  position: relative;
  padding-top: 12px;

  .ai-note-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
  }

  .ai-note-card {
    width: calc((100% - 64px) / 5);
    box-sizing: border-box;
    padding: 16px;
    border-radius: 12px;
    background-color: var(--color-bg-b1);
    cursor: pointer;
    display: flex;
    flex-direction: column;
    transition: background-color 0.2s;

    &:hover {
      background-color: var(--color-bg-b2, var(--color-bg-b1));
    }
  }

  .ai-note-title {
    color: var(--color-text-t1);
    font-size: 15px;
    font-weight: 600;
    line-height: 23px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .ai-note-desc {
    margin-top: 8px;
    color: var(--color-text-t3);
    font-size: 13px;
    line-height: 21px;
    display: -webkit-box;
    -webkit-line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .ai-note-time {
    margin-top: 10px;
    color: var(--color-text-t3);
    font-size: 12px;
    line-height: 18px;
  }

  .ai-note-video {
    margin-top: 12px;
    padding-top: 12px;
    border-top: 1px solid var(--color-line-l2);
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .ai-note-cover {
    width: 92px;
    height: 58px;
    border-radius: 8px;
    object-fit: cover;
    flex-shrink: 0;
  }

  .ai-note-video-desc {
    flex: 1;
    min-width: 0;
    color: var(--color-text-t1);
    font-size: 13px;
    line-height: 20px;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    word-break: break-all;
  }

  .ai-note-more {
    margin-top: 10px;
  }
}
</style>
