<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import PopUp from '../pop-up/index.vue'
import NoticeList from './notice-list.vue'
import apis from '@/api/apis'
import type {
  INoticeItem,
  INoticeListParams
} from '@/api/tyeps/request_response/noticeRes'
import { noticeStore } from '@/stores/notice'
import { normalizeNotice, type NoticeView } from './notice-format'

const PAGE_SIZE = 10

const emit = defineEmits<{
  (e: 'close'): void
}>()

const router = useRouter()
const store = noticeStore()

/** 当前分组：960 全部消息 / 961 推荐 / 401 粉丝 / 601 @我的 / 2 评论 / 3 赞 / 520 弹幕 */
const currentGroup = ref(960)
const list = ref<NoticeView[]>([])
const loading = ref(false)
const loadingMore = ref(false)
const errorMsg = ref('')
const hasMore = ref(true)
const loaded = ref(false)
/** 当前展开「…」菜单的通知 ID */
const menuNid = ref('')
/** 正在删除的通知 ID */
const deletingNid = ref('')

let requestSeq = 0
/** 翻页游标：当前列表最后一条通知的 create_time（秒） */
let lastCursor = 0

const isEmpty = computed(
  () =>
    !loading.value && !errorMsg.value && loaded.value && list.value.length === 0
)

const showNoMore = computed(
  () =>
    !loading.value &&
    !loadingMore.value &&
    !errorMsg.value &&
    list.value.length > 0 &&
    !hasMore.value
)

const fetchPage = async (reset: boolean) => {
  if (loading.value) return
  if (!reset && (loadingMore.value || !hasMore.value)) return
  const seq = ++requestSeq
  if (reset) {
    loading.value = true
    loaded.value = false
    hasMore.value = true
  } else {
    loadingMore.value = true
  }
  errorMsg.value = ''

  try {
    const params: INoticeListParams = {
      notice_group: currentGroup.value,
      count: PAGE_SIZE,
      is_mark_read: reset ? 1 : 0
    }
    if (!reset && lastCursor > 0) {
      params.max_time = Math.max(0, lastCursor - 1)
    }

    const res = await apis.getNoticeList(params)
    if (seq !== requestSeq) return

    if (res?.status_code !== 0) {
      errorMsg.value =
        res?.status_code === 8
          ? '登录后查看互动消息'
          : res?.status_msg || '通知加载失败'
      if (reset) list.value = []
      hasMore.value = false
      return
    }

    const rawList: INoticeItem[] = res.notice_list || []
    const incoming = rawList
      .map((item) => normalizeNotice(item))
      .filter((item) => item.nid)

    if (reset) {
      list.value = incoming
    } else {
      const existing = new Set(list.value.map((n) => n.nid))
      list.value = [
        ...list.value,
        ...incoming.filter((n) => !existing.has(n.nid))
      ]
    }

    const lastRaw = rawList[rawList.length - 1]
    if (lastRaw?.create_time) {
      lastCursor = Number(lastRaw.create_time)
    }
    hasMore.value = !!res.has_more && incoming.length > 0
    loaded.value = true
    // 首屏加载时会将通知标记为已读，刷新未读数
    if (reset) store.refreshCount()
  } catch (error) {
    if (seq !== requestSeq) return
    console.error('获取通知列表失败:', error)
    errorMsg.value = '通知加载失败，点击重试'
    hasMore.value = false
  } finally {
    if (seq === requestSeq) {
      loading.value = false
      loadingMore.value = false
    }
  }
}

/** 重新加载首屏（供顶部弹层打开时调用） */
const refresh = () => {
  menuNid.value = ''
  return fetchPage(true)
}

const handleScroll = (event: Event) => {
  const el = event.target as HTMLElement | null
  if (!el) return
  if (el.scrollTop + el.clientHeight >= el.scrollHeight - 80) {
    fetchPage(false)
  }
}

watch(currentGroup, () => {
  menuNid.value = ''
  lastCursor = 0
  fetchPage(true)
})

const handleOpen = (view: NoticeView) => {
  if (menuNid.value) {
    menuNid.value = ''
    return
  }
  if (!view.targetPath) return
  emit('close')
  router.push(view.targetPath)
}

const handleUser = (view: NoticeView) => {
  if (!view.userSecUid) return
  emit('close')
  router.push(`/user/${view.userSecUid}`)
}

const toggleMenu = (view: NoticeView) => {
  menuNid.value = menuNid.value === view.nid ? '' : view.nid
}

const handleDelete = async (view: NoticeView) => {
  if (deletingNid.value) return
  menuNid.value = ''
  deletingNid.value = view.nid
  try {
    const res = await apis.deleteNotice(view.nid)
    if (res?.status_code === 0) {
      list.value = list.value.filter((item) => item.nid !== view.nid)
      if (list.value.length === 0 && hasMore.value) {
        fetchPage(true)
      }
      ElMessage.success('已删除通知')
      store.refreshCount()
    } else {
      ElMessage.error(res?.status_msg || '删除失败，请稍后重试')
    }
  } catch (error) {
    console.error('删除通知失败:', error)
    ElMessage.error('删除失败，请稍后重试')
  } finally {
    deletingNid.value = ''
  }
}

onMounted(() => {
  // 弹层内容首次展开时挂载，直接加载首屏
  refresh()
})

defineExpose({ refresh })
</script>

<template>
  <pop-up
    title="互动消息"
    :show-no-more="showNoMore"
    @scroll="handleScroll"
  >
    <template #icon>
      <notice-list v-model="currentGroup" :counts="store.counts" />
    </template>
    <template #center>
      <!-- 首屏加载骨架 -->
      <div v-if="loading" class="notice-skeleton">
        <div class="skeleton-item" v-for="n in 4" :key="n">
          <div class="skeleton-avatar"></div>
          <div class="skeleton-lines">
            <div class="skeleton-line short"></div>
            <div class="skeleton-line"></div>
            <div class="skeleton-line tiny"></div>
          </div>
          <div class="skeleton-cover"></div>
        </div>
      </div>

      <!-- 加载失败 / 未登录 -->
      <div v-else-if="errorMsg" class="notice-state">
        <p class="state-text">{{ errorMsg }}</p>
        <button class="state-btn" @click="refresh">重新加载</button>
      </div>

      <!-- 空列表 -->
      <div v-else-if="isEmpty" class="notice-state">
        <div class="empty-img"></div>
        <p class="state-text">暂无新消息</p>
      </div>

      <!-- 通知列表 -->
      <template v-else>
        <div
          class="notification-container active"
          :class="{ unread: view.unread }"
          v-for="view in list"
          :key="view.nid"
          @click="handleOpen(view)"
        >
          <div class="notification-item notification-header">
            <div class="user-info">
              <a
                class="user-link"
                href="javascript:void(0)"
                @click.stop="handleUser(view)"
              >
                <div class="user-avatar-card" data-e2e="user-avatar-card">
                  <img
                    v-if="view.userAvatar"
                    class="user-avatar-card"
                    :src="view.userAvatar"
                    alt=""
                    loading="lazy"
                  />
                  <span v-else class="avatar-placeholder"></span>
                  <div class="GDTi27FS">
                    <!-- 点赞 -->
                    <svg
                      v-if="view.kind === 'digg'"
                      width="22"
                      height="22"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      class="kytoJBGY"
                      viewBox="0 0 22 22"
                    >
                      <circle
                        cx="10"
                        cy="10"
                        r="10"
                        fill="url(#diggIcon_svg__paint0_linear_728_20419)"
                      ></circle>
                      <path
                        fill-rule="evenodd"
                        clip-rule="evenodd"
                        d="M10.378 7.021a2.503 2.503 0 00-.42.574 2.424 2.424 0 00-.419-.575 1.97 1.97 0 00-1.436-.591c-1.377 0-2.512 1.108-2.512 2.743 0 1.815 1.524 3.615 3.857 5.135.178.12.375.228.51.228.133 0 .334-.108.513-.228 2.333-1.52 3.856-3.32 3.856-5.135 0-1.635-1.135-2.743-2.511-2.743a1.97 1.97 0 00-1.438.592z"
                        fill="#fff"
                      ></path>
                      <defs>
                        <linearGradient
                          id="diggIcon_svg__paint0_linear_728_20419"
                          x1="10"
                          y1="0"
                          x2="10"
                          y2="20"
                          gradientUnits="userSpaceOnUse"
                        >
                          <stop stop-color="#FFA189"></stop>
                          <stop offset="1" stop-color="#FF1F5F"></stop>
                        </linearGradient>
                      </defs>
                    </svg>
                    <!-- 新粉丝 -->
                    <svg
                      v-else-if="view.kind === 'follow'"
                      width="22"
                      height="22"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      class="kytoJBGY"
                      viewBox="0 0 22 22"
                    >
                      <circle
                        cx="10"
                        cy="10"
                        r="10"
                        fill="url(#followIcon_svg__paint0_linear)"
                      ></circle>
                      <circle cx="9.4" cy="8.2" r="2.3" fill="#fff"></circle>
                      <path
                        d="M5.4 14.6c0-1.4 1.8-2.5 4-2.5s4 1.1 4 2.5v.4H5.4v-.4z"
                        fill="#fff"
                      ></path>
                      <path
                        d="M14.3 8.2h1.2v1.2h1.2v1.2h-1.2v1.2h-1.2v-1.2h-1.2V9.4h1.2V8.2z"
                        fill="#fff"
                      ></path>
                      <defs>
                        <linearGradient
                          id="followIcon_svg__paint0_linear"
                          x1="10"
                          y1="0"
                          x2="10"
                          y2="20"
                          gradientUnits="userSpaceOnUse"
                        >
                          <stop stop-color="#4CE08A"></stop>
                          <stop offset="1" stop-color="#00B85C"></stop>
                        </linearGradient>
                      </defs>
                    </svg>
                    <!-- 弹幕 -->
                    <svg
                      v-else-if="view.kind === 'danmaku'"
                      width="22"
                      height="22"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      class="kytoJBGY"
                      viewBox="0 0 22 22"
                    >
                      <circle
                        cx="10"
                        cy="10"
                        r="10"
                        fill="url(#danmakuIcon_svg__paint0_linear)"
                      ></circle>
                      <path
                        d="M5.8 7.6h8.4v5.2H9.2l-2.1 1.7v-1.7H5.8V7.6zm2.2 2.1h4v1.1H8v-1.1zm0-1.7h4v1H8v-1z"
                        fill="#fff"
                      ></path>
                      <defs>
                        <linearGradient
                          id="danmakuIcon_svg__paint0_linear"
                          x1="10"
                          y1="0"
                          x2="10"
                          y2="20"
                          gradientUnits="userSpaceOnUse"
                        >
                          <stop stop-color="#B79CFF"></stop>
                          <stop offset="1" stop-color="#7B4DFF"></stop>
                        </linearGradient>
                      </defs>
                    </svg>
                    <!-- 评论 / 回复 / @我的 -->
                    <svg
                      v-else
                      width="22"
                      height="22"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      class="kytoJBGY"
                      viewBox="0 0 22 22"
                    >
                      <circle
                        cx="10"
                        cy="10"
                        r="10"
                        fill="url(#commentIcon_svg__paint0_linear_731_20419)"
                      ></circle>
                      <path
                        fill-rule="evenodd"
                        clip-rule="evenodd"
                        d="M10 13.464c2.627 0 4.757-1.85 4.757-4.133 0-2.282-2.13-4.133-4.757-4.133s-4.757 1.85-4.757 4.133 2.13 4.133 4.757 4.133zm-2.4-3.312a.618.618 0 100-1.237.618.618 0 000 1.237zm3.018-.624a.619.619 0 11-1.237 0 .619.619 0 011.237 0zm1.782.618a.619.619 0 100-1.237.619.619 0 000 1.237z"
                        fill="#fff"
                      ></path>
                      <path
                        d="M10.07 13.788v-.674l2.946-.599-2.138 1.667a.5.5 0 01-.807-.394z"
                        fill="#fff"
                      ></path>
                      <defs>
                        <linearGradient
                          id="commentIcon_svg__paint0_linear_731_20419"
                          x1="10"
                          y1="0"
                          x2="10"
                          y2="20"
                          gradientUnits="userSpaceOnUse"
                        >
                          <stop stop-color="#5FDAFF"></stop>
                          <stop offset="1" stop-color="#076EFF"></stop>
                        </linearGradient>
                      </defs>
                    </svg>
                  </div>
                </div>
              </a>
              <div class="user-details">
                <div class="user-info-container user-name">
                  <a
                    class="user-link user-name-text"
                    href="javascript:void(0)"
                    @click.stop="handleUser(view)"
                  >
                    <div class="user-name-text" data-e2e="user-name-card">
                      {{ view.userName }}
                    </div>
                  </a>
                </div>
                <!-- 评论 / 弹幕：与抖音网页版一致，先展示内容，再展示动作与时间 -->
                <template
                  v-if="view.kind === 'comment' || view.kind === 'danmaku'"
                >
                  <div
                    class="notification-text text-muted"
                    v-if="view.content"
                  >
                    <pre>{{ view.content }}</pre>
                  </div>
                  <div class="notification-info text-secondary">
                    <span>{{ view.actionText }}</span>
                    <span v-if="view.dateText">{{ view.dateText }}</span>
                  </div>
                </template>
                <!-- 点赞 / 粉丝：与抖音网页版一致，动作文案 + 时间 -->
                <template v-else>
                  <div class="user-badge text-muted">{{ view.actionText }}</div>
                  <div class="notification-date text-secondary">
                    {{ view.dateText }}
                  </div>
                </template>
              </div>
            </div>
            <img
              v-if="view.cover"
              class="user-avatar-image avatar-image"
              :src="view.cover"
              alt=""
              loading="lazy"
            />
          </div>
          <div class="show-on-hover" @click.stop>
            <div class="hoverable-element" @click.stop="toggleMenu(view)">
              <svg
                width="12"
                height="4"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                class=""
                viewBox="0 0 12 4"
              >
                <path
                  d="M2.667 2A1.333 1.333 0 110 2a1.333 1.333 0 012.667 0zM7.333 2a1.333 1.333 0 11-2.666 0 1.333 1.333 0 012.666 0zM10.667 3.333a1.333 1.333 0 100-2.666 1.333 1.333 0 000 2.666z"
                  fill="currentColor"
                  fill-opacity="0.9"
                ></path>
              </svg>
            </div>
            <div v-if="menuNid === view.nid" class="notice-menu" @click.stop>
              <button
                class="notice-menu-item"
                :disabled="deletingNid === view.nid"
                @click.stop="handleDelete(view)"
              >
                {{ deletingNid === view.nid ? '删除中...' : '删除通知' }}
              </button>
            </div>
          </div>
          <div class="horizontal-line"></div>
        </div>

        <div v-if="loadingMore" class="notice-loading-more">加载中...</div>
      </template>
    </template>
  </pop-up>
</template>

<style lang="scss" scoped>
html[dark] .notification-container.active:hover {
  background: linear-gradient(
    90deg,
    #252632,
    #33343f 33.44%,
    #33343f 66.56%,
    #252632
  );
}

.notice-state {
  align-items: center;
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-height: 320px;
  padding: 0 24px;

  .empty-img {
    background: url(//lf3-cdn-tos.bytegoofy.com/obj/goofy/ies/douyin_web/image/EmptyList.82c3fe11.png)
      center / contain no-repeat;
    height: 100px;
    margin-bottom: 12px;
    width: 160px;
  }

  .state-text {
    color: var(--color-text-t3);
    font-size: 14px;
    line-height: 22px;
    margin: 0 0 16px;
    text-align: center;
  }

  .state-btn {
    background: #fe2c55;
    border: none;
    border-radius: 4px;
    color: #fff;
    cursor: pointer;
    font-size: 13px;
    height: 32px;
    padding: 0 20px;

    &:hover {
      background: #e6254b;
    }
  }
}

.notice-skeleton {
  padding: 4px 16px;

  .skeleton-item {
    align-items: center;
    display: flex;
    padding: 14px 0;
  }

  .skeleton-avatar,
  .skeleton-cover,
  .skeleton-line {
    animation: notice-skeleton-pulse 1.2s ease-in-out infinite;
    background: var(--color-bg-b2, rgba(22, 24, 35, 0.06));
    border-radius: 4px;
  }

  .skeleton-avatar {
    border-radius: 50%;
    flex-shrink: 0;
    height: 40px;
    width: 40px;
  }

  .skeleton-lines {
    flex: 1;
    margin-left: 12px;
  }

  .skeleton-line {
    height: 12px;
    margin-bottom: 8px;
    width: 70%;

    &.short {
      width: 40%;
    }

    &.tiny {
      height: 10px;
      margin-bottom: 0;
      width: 55%;
    }
  }

  .skeleton-cover {
    flex-shrink: 0;
    height: 48px;
    width: 48px;
  }
}

@keyframes notice-skeleton-pulse {
  0%,
  100% {
    opacity: 0.5;
  }
  50% {
    opacity: 1;
  }
}

.notice-loading-more {
  color: var(--color-text-t4);
  font-size: 12px;
  letter-spacing: 0.6px;
  line-height: 20px;
  margin: 16px 0 20px;
  text-align: center;
}

.notification-container {
  background-color: var(--color-bg-b1-white);
  border-radius: 4px;
  box-sizing: border-box;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  height: auto;
  margin-left: 6px;
  opacity: 1;
  overflow-y: visible;
  position: relative;
  transition: opacity 0.2s linear, height 0.4s cubic-bezier(0.34, 0.69, 0.1, 1);
  &.rmEibxTi {
    margin-left: 6px;
    padding-left: 10px;
    padding-right: 10px;
  }
  &.active:hover {
    background: linear-gradient(
      90deg,
      #fff,
      #f2f2f4 33.33%,
      #f2f2f4 66.67%,
      #fff
    );

    .show-on-hover {
      bottom: 5px;
      display: block;
      position: absolute;
      right: 22px;
      z-index: 2;
    }
  }

  .notification-header {
    box-sizing: border-box;
    display: flex;
    justify-content: space-between;
    padding: 14px 12px;
    position: relative;
    width: 100%;

    &.user-info {
      padding: 13px 0;
    }
    .user-avatar {
      display: flex;
      flex-grow: 1;
      flex-shrink: 0;

      .user-details {
        flex-grow: 1;
        margin-left: 8px;
        width: 0;
        .user-name {
          color: var(--color-text-t1);
        }

        .user-badge {
          color: var(--color-text-t2);
          flex-shrink: 0;
          font-size: 13px;
          font-weight: 400;
          line-height: 21px;
          max-width: 166px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .notification-date {
          color: var(--color-text-t4);
          flex-shrink: 0;
          font-size: 12px;
          font-weight: 400;
          height: 20px;
          line-height: 20px;
        }
      }
    }

    .avatar-image {
      border-radius: 4px;
      flex-shrink: 0;
      height: 48px;
      margin-top: 1px;
      margin-left: 8px;
      width: 48px;
    }
    .user-avatar-image {
      border-radius: 4px;
      height: 48px;
      object-fit: cover;
      position: relative;
      width: 48px;
    }
  }
  .user-link {
    position: relative;
    display: block;
    flex-shrink: 0;
    .user-avatar-card {
      border-radius: 72px;
      height: 40px;
      margin-top: 1px;
      position: relative;
      width: 40px;
      display: block;
      .avatar-placeholder {
        background: var(--color-bg-b2, rgba(22, 24, 35, 0.06));
        border-radius: 72px;
        display: block;
        height: 40px;
        width: 40px;
      }
      .GDTi27FS {
        background-color: var(--color-bg-b1);
        border-radius: 50%;
        bottom: -3px;
        height: 22px;
        position: absolute;
        right: -3px;
        width: 22px;

        .kytoJBGY {
          height: 20px;
          margin: -1px 0 0 2px;
          width: 20px;
        }
      }
    }
  }
  .user-info-container {
    align-items: center;
    display: flex;

    .user-link {
      position: relative;
    }
    .user-name-text {
      font-size: 13px;
      font-weight: 500;
      line-height: 21px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .DnOfko61,
    .O3poVr1_ {
      border-radius: 2px;
      flex-shrink: 0;
      font-size: 10px;
      height: 18px;
    }
    .DnOfko61 {
      background-color: rgba(242, 242, 243, 1);
      border: 1px solid rgba(242, 242, 243, 1);
      color: rgba(22, 24, 35, 0.34);
      font-weight: 500;
      line-height: 18px;
      margin-left: 8px;
      margin-right: 8px;
      padding: 0 4px;
    }
  }
  .text-muted {
    color: var(--color-text-t2);
  }
  .notification-text {
    color: var(--color-text-t2);
    font-size: 13px;
    font-weight: 400;
    line-height: 21px;
    max-width: 100%;
    position: relative;

    pre {
      font-family: inherit;
      margin: 0;
      word-wrap: break-word;
      white-space: pre-wrap;
      word-break: break-all;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
  }
  .text-secondary {
    color: var(--color-text-t4);
  }
  .notification-item {
    box-sizing: border-box;
    display: flex;
    justify-content: space-between;
    padding: 14px 12px;
    width: 100%;
    &.notification-header {
      padding: 13px 0;
    }
    .user-info {
      display: flex;
      flex-grow: 1;
      flex-shrink: 0;
      min-width: 0;

      .user-details {
        flex-grow: 1;
        margin-left: 8px;
        width: 0;

        .user-name {
          color: var(--color-text-t1);
        }

        .user-badge {
          color: var(--color-text-t2);
          font-size: 13px;
          font-weight: 400;
          line-height: 21px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .notification-date {
          color: var(--color-text-t4);
          font-size: 12px;
          font-weight: 400;
          height: 20px;
          line-height: 20px;
        }
      }
    }

    .notification-info {
      color: var(--color-text-t4);
      display: flex;
      flex-wrap: wrap;
      flex-shrink: 0;
      font-size: 12px;
      font-weight: 400;
      line-height: 20px;
      min-height: 20px;
      span:nth-child(2) {
        margin-left: 4px;
      }
    }
  }

  .show-on-hover {
    display: none;

    .hoverable-element {
      cursor: pointer;
      position: relative;
      color: var(--color-text-t2, rgba(22, 24, 35, 0.75));
      padding: 4px;
    }

    .notice-menu {
      background: var(--color-bg-b1, #fff);
      border-radius: 4px;
      bottom: 22px;
      box-shadow: var(--shadow-1, 0 4px 16px rgba(0, 0, 0, 0.12));
      position: absolute;
      right: 0;
      white-space: nowrap;
      z-index: 5;

      .notice-menu-item {
        background: transparent;
        border: none;
        color: #fe2c55;
        cursor: pointer;
        display: block;
        font-size: 13px;
        line-height: 20px;
        padding: 8px 14px;

        &:hover {
          background: var(--color-bg-b2, #f2f2f4);
        }

        &:disabled {
          cursor: default;
          opacity: 0.6;
        }
      }
    }
  }
  .horizontal-line {
    align-self: flex-end;
    background-color: var(--color-line-l3);
    height: 1px;
    margin-right: 16px;
    width: 268px;
  }
}
</style>