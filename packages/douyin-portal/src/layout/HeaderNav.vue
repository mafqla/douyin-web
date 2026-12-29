<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import {
  HeaderAvatar,
  LoginButton,
  MessageBox,
  NotificationBox,
  CooperateBox,
  QuickBox,
  ClientBox
} from '@/components/header'
import { login } from '@/components/auth'
import { userStore } from '@/stores/user'
import { noticeStore } from '@/stores/notice'
import { pushStore } from '@/stores/push'
//是否登录
const isLogin: any = ref(false)

const dialogTableVisible: any = ref(false)
const store = userStore()
const notice = noticeStore()
const push = pushStore()

/** 通知弹层是否展开 */
const noticeVisible = ref(false)
const noticeBoxRef = ref<InstanceType<typeof NotificationBox> | null>(null)

/** 私信弹层是否展开 */
const messageVisible = ref(false)
const messageBoxRef = ref<InstanceType<typeof MessageBox> | null>(null)

const handleMessageShow = () => {
  push.clearMessageUpdate()
  messageBoxRef.value?.refresh()
}

const handleMessageVisibleUpdate = (visible: boolean) => {
  // 只响应“打开”；点击页面空白不再关闭消息面板，关闭仅由面板内关闭按钮或再次点击入口触发，避免误触
  if (visible) {
    push.clearMessageUpdate()
    messageVisible.value = true
  }
}

const handleMessageTriggerClick = () => {
  messageVisible.value = !messageVisible.value
}

watch(messageVisible, (visible) => {
  document.documentElement.classList.toggle('message-panel-open', visible)
  if (visible) push.clearMessageUpdate()
})

onBeforeUnmount(() => {
  document.documentElement.classList.remove('message-panel-open')
  push.disconnect()
})

const handleMessageLogin = () => {
  messageVisible.value = false
  dialogTableVisible.value = true
}

const handleNoticeShow = () => {
  // 首次展开时组件尚未挂载，由通知组件 onMounted 自行加载
  noticeBoxRef.value?.refresh()
  notice.refreshCount()
}

watch(
  () => store.isLogin,
  (login) => {
    isLogin.value = login
    //关闭登录弹窗
    if (login) {
      dialogTableVisible.value = false
      notice.refreshCount()
      push.connect()
    } else {
      notice.reset()
      push.disconnect()
      push.clearMessageUpdate()
    }
  },
  { immediate: true }
)

// 通知面板打开时，WebSocket 推送的新通知直接刷新当前列表
watch(
  () => push.noticeVersion,
  () => {
    if (store.isLogin && noticeVisible.value) {
      noticeBoxRef.value?.refresh()
    }
  }
)

const handlePost = () => {
  //跳转到发布页面
  window.location.href = '/post'
}
</script>

<template>
  <div class="header">
    <div class="header-main">
      <div class="header-content">
        <div class="header-left">
          <search-input />
        </div>
        <div class="header-right">
          <div class="header-right-item">
            <div class="header-right-item-content">
              <div class="header-right-item-overplay">
                <svg-icon class="icon expand" icon="expand" />
              </div>
              <p>更多</p>
            </div>
          </div>
          <div class="header-right-item">
            <div class="header-right-item-content">
              <div class="header-right-item-overplay">
                <svg-icon class="icon" icon="header-1" />
              </div>
              <p>充抖币</p>
            </div>
          </div>
          <div class="header-right-item">
            <el-popover :show-arrow="false" placement="bottom-end">
              <template #reference>
                <div class="header-right-item-content">
                  <div class="header-right-item-overplay">
                    <svg-icon class="icon" icon="header-2" />
                  </div>
                  <p>客户端</p>
                </div>
              </template>
              <template #default> <client-box /></template>
            </el-popover>
          </div>
          <div class="header-right-item">
            <el-popover :show-arrow="false" placement="bottom-end">
              <template #reference>
                <div class="header-right-item-content">
                  <div class="header-right-item-overplay">
                    <svg-icon class="icon" icon="header-3" />
                  </div>
                  <p>快捷访问</p>
                </div>
              </template>
              <template #default><quick-box /> </template>
            </el-popover>
          </div>

          <div class="header-right-item">
            <el-popover
              v-model:visible="noticeVisible"
              :show-arrow="false"
              placement="bottom-end"
              @show="handleNoticeShow"
            >
              <template #reference>
                <div class="header-right-item-content">
                  <div class="header-right-item-overplay">
                    <svg-icon class="icon" icon="header-4" />
                    <span
                      v-if="notice.unreadTotal > 0"
                      class="notice-badge"
                      >{{ notice.unreadTotal > 99 ? '99+' : notice.unreadTotal }}</span
                    >
                  </div>
                  <p>通知</p>
                </div>
              </template>
              <template #default>
                <notification-box
                  ref="noticeBoxRef"
                  @close="noticeVisible = false"
                />
              </template>
            </el-popover>
          </div>

          <div class="header-right-item" :class="{ active: messageVisible }">
            <el-popover
              :visible="messageVisible"
              :show-arrow="false"
              placement="bottom-end"
              trigger="click"
              @update:visible="handleMessageVisibleUpdate"
              @show="handleMessageShow"
            >
              <template #reference>
                <div class="header-right-item-content" @click="handleMessageTriggerClick">
                  <div class="header-right-item-overplay">
                    <svg-icon class="icon message-icon" icon="message-fly" />
                    <span
                      v-if="push.messageHasUpdate && !messageVisible"
                      class="message-dot"
                    />
                  </div>
                  <p>消息</p>
                </div>
              </template>
              <template #default>
                <message-box
                  ref="messageBoxRef"
                  :visible="messageVisible"
                  @close="messageVisible = false"
                  @need-login="handleMessageLogin"
                />
              </template>
            </el-popover>
          </div>
          <div class="header-right-item" @click="handlePost">
            <el-popover :show-arrow="false" placement="bottom-end">
              <template #reference>
                <div class="header-right-item-content">
                  <div class="header-right-item-overplay">
                    <svg-icon class="icon" icon="header-6" />
                  </div>
                  <p>投稿</p>
                </div>
              </template>
              <template #default> <cooperate-box /> </template>
            </el-popover>
          </div>
          <!-- <el-divider direction="vertical" /> -->

          <template v-if="isLogin">
            <header-avatar />
          </template>
          <template v-else>
            <login-button @login="dialogTableVisible = true" />
            <el-dialog
              v-model="dialogTableVisible"
              align-center
              :show-close="false"
              :append-to-body="true"
              :destroy-on-close="true"
              class="login-pannel"
            >
              <login
                @close="dialogTableVisible = false"
                @success="dialogTableVisible = false"
              />
            </el-dialog>
          </template>
        </div>
      </div>
    </div>
    <!--todo 退出按钮  -->
    <div class="exit-btn">
      <svg
        width="24"
        height="24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          fill-rule="evenodd"
          clip-rule="evenodd"
          d="M15.922 4.744a.833.833 0 00-1.178 0l-6.667 6.667a.833.833 0 000 1.178l6.667 6.667a.833.833 0 101.178-1.179L9.845 12l6.077-6.077a.833.833 0 000-1.179z"
          fill="currentColor"
          fill-opacity="0.9"
        ></path>
      </svg>
      <span>退出TA的作品</span>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.header {
  -webkit-app-region: no-drag;
  align-items: center;
  display: flex;
  justify-content: space-between;
  position: relative;
  background-color: transparent;
  transition: background-color 0.3s, height 0.4s;
  background-image: none !important;
  width: 100%;
  height: 100%;
  // border-bottom: rgba(231, 231, 236, 0.4) 1px solid;

  // position: fixed;

  .header-main {
    align-items: center;
    display: flex;
    height: 100%;
    // margin: 0 32px 0 22px;
    margin-right: 16px;
    width: 100%;

    .header-content {
      align-items: center;
      box-sizing: border-box;
      display: flex;
      flex-direction: row;
      flex-grow: 1;
      height: 100%;
      justify-content: space-between;
      position: relative;
      width: 100%;

      .header-left {
        -webkit-app-region: no-drag;
        align-items: center;
        display: flex;
        height: 100%;
        max-width: 520px;
        padding: 0 8px;
        width: 333px;
      }

      @media (min-width: 1320px) {
        .header-left {
          left: calc(
            50vw - var(--navigation-expend-width) / 2 - 34px -
              (100% + 32px + var(--navigation-expend-width)) * 0.278 / 2
          );
          width: calc((100% + 32px + var(--navigation-expend-width)) * 0.278);
        }
      }

      @media (min-width: 1240px) {
        .header-left {
          left: unset;
          position: absolute;
          right: 400px;
          width: calc((100% + 32px + var(--navigation-expend-width)) * 0.278);
          padding: 0px;
        }
      }

      @media (min-width: 1197px) {
        .header-left {
          left: calc(50vw - 84.456px - 13.9%);
          width: calc(27.8% + 28.912px);
        }
      }

      @media (min-width: 869px) {
        .header-left {
          padding: 0;
          position: absolute;
          right: 400px;
        }
      }

      .header-right {
        display: flex;
        align-items: center;
        justify-content: flex-end;

        .header-right-item {
          display: flex;
          align-items: center;
          justify-content: center;
          flex-direction: column;
          width: auto;
          min-width: 32px;
          margin-left: 8px;
          position: relative;

          &:nth-child(1) {
            display: none;
          }

          .header-right-item-content {
            display: flex;
            align-items: center;
            justify-content: center;
            flex-direction: column;
            width: auto;
            min-width: 32px;

            .header-right-item-overplay {
              // background-color: #e7e7ec;
              background: transparent;
              border-radius: 72px;
              display: flex;
              height: 24px;
              align-items: center;
              justify-content: center;
              width: 24px;
              position: relative;

              .notice-badge {
                position: absolute;
                top: -5px;
                right: -9px;
                min-width: 14px;
                height: 14px;
                padding: 0 4px;
                border-radius: 7px;
                background: #fe2c55;
                color: #fff;
                font-size: 10px;
                font-weight: 500;
                line-height: 14px;
                text-align: center;
                box-sizing: border-box;
                pointer-events: none;
                white-space: nowrap;
                transform: scale(0.9);
                transform-origin: top right;
              }

              .message-dot {
                position: absolute;
                top: -1px;
                right: -1px;
                width: 8px;
                height: 8px;
                border-radius: 50%;
                background: #fe2c55;
                pointer-events: none;
              }
            }

            p {
              font-size: 10px;
              font-weight: 500;
              line-height: 20px;
              text-align: center;
              word-break: keep-all;
              color: var(--color-text-t3);
              user-select: none;
            }

            .icon {
              // opacity: 0.6;
              path {
                fill: var(--color-text-t3);
              }
            }

            & .icon {
              width: 24px;
              height: 24px;
            }

            & .icon.message-icon {
              width: 22px;
              height: 22px;
            }

            & .icon.expand {
              width: 12.44px;
              height: 12.44px;
            }

            &:hover {
              .header-right-item-overplay {
                // background-color: #e7e7ec;
                background-color: transparent;
                cursor: pointer;
              }

              p {
                color: var(--color-text-t0);
              }

              .icon {
                opacity: 1;

                path {
                  fill: var(--color-text-t0) !important;
                }
              }
            }
          }

          &.active {
            .header-right-item-content {
              p {
                color: var(--color-text-t0);
              }

              .icon path {
                fill: var(--color-text-t0) !important;
              }
            }
          }
        }

        .header-right-item:first-child {
          margin-left: 4.5px;
          margin-right: 4.5px !important;
        }
      }
    }

    @media (min-width: 0) {
      .header-right {
        width: auto;
      }
    }

    @media (min-width: 869px) {
      .header-content {
        justify-content: flex-end;
      }
    }

    @media (min-width: 1032px) {
      .header-content {
        padding-right: 0 !important;
        // padding-right: 40px;
      }
    }
  }

  .exit-btn {
    width: auto;
    user-select: none;
    height: 40px;
    color: var(--color-text-t0);
    cursor: pointer;
    opacity: 0;
    pointer-events: none;
    background-color: var(--color-fill-hover);
    justify-content: space-between;
    align-items: center;
    font-size: 14px;
    font-weight: 600;
    display: flex;
    position: fixed;
    white-space: nowrap;
    border-radius: 12px;
    gap: 8px;
    padding: 0px 16px 0px 8px;
    transition: all 0.3s ease 0s;
    &.active {
      opacity: 1;
      z-index: 1;
      pointer-events: auto;
    }
  }
}

.main.user {
  .header-right-item {
    .icon {
      color: var(--color-text-t2);
      fill-opacity: 1;
    }

    &:hover {
      .icon,
      p {
        color: var(--color-text-t0) !important;
      }
    }

    // }
  }

  .header.scrolled {
    .header-right-item {
      .icon {
        // color: rgba(22, 24, 35, 0.6);
        color: var(--color-text-t3);
        fill-opacity: 1;
      }

      p {
        color: var(--color-text-t3) !important;
      }

      &:hover {
        .icon,
        p {
          color: var(--color-text-t0) !important;
        }
      }
    }
  }
}

@media screen and (max-width: 840px) {
  .header {
    .header-main {
      .header-content {
        .header-right {
          .header-right-item:nth-child(1) {
            display: flex;
          }

          .header-right-item:nth-child(2),
          .header-right-item:nth-child(3),
          .header-right-item:nth-child(4) {
            display: none;
          }
        }
      }
    }
  }
}
</style>

<style lang="scss">
.login-pannel.el-dialog {
  width: 726px;
  max-width: calc(100vw - 32px);
  padding: 0;
  border-radius: 24px;
  overflow: hidden;
  background: #fff;
  box-shadow: none;

  .el-dialog__header {
    display: none;
  }

  .el-dialog__body {
    padding: 0;
  }
}
</style>
