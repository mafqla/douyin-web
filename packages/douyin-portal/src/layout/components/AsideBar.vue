<script lang="ts" setup>
import { settingStore } from '@/stores/setting'
import { sidebarStatusStore } from '@/stores/sidebarStatus'
import { userStore } from '@/stores/user'
import { videosCtrolStore } from '@/stores/videosControl'
import { computed, toRef, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { menuRoutes } from '@/router/routes'
import CoopPanel from './CoopPanel.vue'
import FooterDropdown, { type FooterMenuItem } from './FooterDropdown.vue'

// 菜单项类型
interface MenuItem {
  id: string
  title: string
  path: string
  iconOffset: string
  groupId?: number
}

const router = useRouter()
const currentRoute = useRoute()
const currentTheme = toRef(settingStore(), 'theme')
const user = userStore()
const videosControl = videosCtrolStore()
const sidebarStatus = sidebarStatusStore()
// 版权年份自动跟随当前年份
const currentYear = new Date().getFullYear()

// 底部按钮面板（设置 / 业务合作 / 帮助）
type FooterPanelKey = 'settings' | 'cooperation' | 'help'
const activeFooterPanel = ref<FooterPanelKey | null>(null)
const footerPanelLocked = ref(false)
let footerPanelTimer: ReturnType<typeof setTimeout> | null = null

const cancelCloseFooterPanel = () => {
  if (footerPanelTimer) {
    clearTimeout(footerPanelTimer)
    footerPanelTimer = null
  }
}
const openFooterPanel = (key: FooterPanelKey) => {
  cancelCloseFooterPanel()
  activeFooterPanel.value = key
}
const scheduleCloseFooterPanel = () => {
  if (footerPanelLocked.value) return
  cancelCloseFooterPanel()
  footerPanelTimer = setTimeout(() => {
    activeFooterPanel.value = null
    footerPanelTimer = null
  }, 120)
}
const toggleFooterPanel = (key: FooterPanelKey) => {
  if (activeFooterPanel.value === key) {
    activeFooterPanel.value = null
  } else {
    openFooterPanel(key)
  }
}
const closeFooterPanel = () => {
  cancelCloseFooterPanel()
  if (footerPanelLocked.value) return
  activeFooterPanel.value = null
}
const onFooterDialogOpen = () => {
  footerPanelLocked.value = true
  cancelCloseFooterPanel()
}
const onFooterDialogClose = () => {
  footerPanelLocked.value = false
  cancelCloseFooterPanel()
  activeFooterPanel.value = null
}
const openCoopHome = () => {
  window.open('https://www.douyin.com/home', '_blank', 'noopener')
}

// 反馈入口（feelgood）：与网页端一致点击后移除红点
const feelgoodRedDot = ref(localStorage.getItem('fgEntryClicked') !== '1')
const onFeelgoodClick = () => {
  feelgoodRedDot.value = false
  localStorage.setItem('fgEntryClicked', '1')
}

// 业务合作下拉菜单（对应网页端 cooperationDropdownItemsV2）
const cooperationItems: FooterMenuItem[] = [
  {
    key: 'about_douyin',
    text: '关于抖音',
    subMenu: [
      { key: 'home_site', text: '官方网站', url: 'https://www.douyin.com/home' },
      { key: 'about_us', text: '关于我们', url: 'https://www.douyin.com/aboutus/#culture' },
      { key: 'join_us', text: '加入我们', url: 'https://www.douyin.com/aboutus/#join' },
      { key: 'contact_us', text: '联系我们', url: 'https://www.douyin.com/aboutus/#contact' },
      { key: 'rule_center', text: '规则中心', url: 'https://www.douyin.com/rule/main' }
    ]
  },
  {
    key: 'creator_service',
    text: '创作服务',
    subMenu: [
      { key: 'creator_center', text: '创作者中心', url: 'https://creator.douyin.com/creator-micro/home?enter_from=dou_web' },
      { key: 'certification', text: '身份认证', url: 'https://creator.douyin.com/creator-micro/certification' },
      { key: 'mcn', text: 'MCN入驻', url: 'https://creator.douyin.com' },
      { key: 'institution', text: '社会机构入驻', url: 'https://creator.douyin.com/creator-micro/cert_progress' }
    ]
  },
  { key: 'douyin_trust', text: '安全与信任中心', url: 'https://95152.douyin.com/' },
  { key: 'live_pal', text: '抖音直播伴侣', url: 'https://streamingtool.douyin.com/?enterfrom=douyin_web_open_livepro' },
  { key: 'ecommerce', text: '抖音电商', url: 'https://douyinec.com/' },
  { key: 'life_service', text: '生活服务', url: 'https://life.douyin.com/partner' },
  { key: 'ad_serving', text: '广告投放', url: 'https://www.oceanengine.com/resource/douyin?source=douyin-pc' },
  { key: 'open_platform', text: '开放平台', url: 'https://developer.open-douyin.com/?source=douyin_web' }
]

// 帮助下拉菜单
const helpItems: FooterMenuItem[] = [
  { key: 'common_problem', text: '常见问题', url: 'https://www.douyin.com/help' },
  { key: 'feedback_online', text: '我的客服', url: 'https://www.douyin.com/help' }
]

// 与抖音网页端一致：登录后以及切换侧边栏路由时刷新关注直播头像、朋友徽标和我的红点
watch(
  () => [user.isLogin, currentRoute.path] as const,
  ([isLogin]) => {
    if (isLogin) {
      sidebarStatus.refresh()
    } else {
      sidebarStatus.reset()
    }
  },
  { immediate: true }
)

// 朋友菜单项更新数量展示
const friendBadgeText = computed(() => {
  return sidebarStatus.friendUpdateCount > 99
    ? '99+'
    : String(sidebarStatus.friendUpdateCount)
})

// 关注菜单项更新数量展示
const followBadgeText = computed(() => {
  return sidebarStatus.followUpdateCount > 99
    ? '99+'
    : String(sidebarStatus.followUpdateCount)
})

// 刷新按钮状态
const isRefreshing = ref(false)
const hoveredMenuPath = ref<string | null>(null)

// 下载卡片关闭状态（只在本地生效）
const isDownloadCardClosed = ref(
  localStorage.getItem('sidebar-download-card-closed') === '1'
)

// 从路由配置生成菜单列表
const navMenuList = computed<MenuItem[]>(() => {
  return menuRoutes
    .filter((route) => !route.meta?.hidden)
    .map((route, idx) => ({
      id: String(idx + 1),
      title: route.meta?.title || '',
      path: route.path as string,
      iconOffset: route.meta?.icon || '0',
      groupId: route.meta?.group
    }))
})

// 当前页面所属的可刷新侧边栏入口
const refreshableMenuPath = computed(() => {
  const path = currentRoute.path
  if (path === '/') return '/'
  if (path === '/discover') return '/discover'
  if (path === '/live' || path.startsWith('/categorynew/')) return '/live'
  if (path === '/vs' || path.startsWith('/vschannel/')) return '/vs'
  if (path === '/series') return '/series'
  if (path === '/microgame' || path === '/channel/300205') return '/microgame'
  return ''
})

// 当前激活的菜单ID
const activeMenuId = computed(() => {
  const currentPath = refreshableMenuPath.value || currentRoute.path
  const matchedIndex = navMenuList.value.findIndex((menu) => {
    const firstSegment = `/${currentPath.split('/')[1]}`
    const twoSegments = `/${currentPath.split('/').slice(1, 3).join('/')}`
    return (
      menu.path === currentPath ||
      menu.path === firstSegment ||
      menu.path === twoSegments
    )
  })
  return matchedIndex >= 0 ? String(matchedIndex + 1) : ''
})

// 是否在搜索页面
const isSearchPage = computed(() => currentRoute.path.includes('search'))

// 判断是否显示分组分隔线
const shouldShowDivider = (index: number): boolean => {
  const currentItem = navMenuList.value[index]
  const nextItem = navMenuList.value[index + 1]
  return !!nextItem && currentItem.groupId !== nextItem.groupId
}

// 判断分隔线是否仅展开时显示（抖音网页版收起状态下不显示 AI 抖音后的分隔线）
const shouldShowExpandOnlyDivider = (index: number): boolean => {
  return navMenuList.value[index]?.groupId === 1
}

// 处理菜单点击
const handleMenuClick = (menu: MenuItem) => {
  const targetPath =
    menu.path === '/user/self' ? `${menu.path}?showTab=like` : menu.path
  if (menu.path === '/user/self') {
    sidebarStatus.clearMyUpdate()
  }
  router.push(targetPath)
}

// 计算图标背景位置
const getIconPosition = (menu: MenuItem): string => {
  const activeOffset = activeMenuId.value === menu.id ? -24 : 0
  const positionX = parseInt(menu.iconOffset) + activeOffset
  return `${positionX}px 0px`
}

// 处理刷新按钮点击
const handleRefreshClick = (event: Event) => {
  event.stopPropagation()
  if (isRefreshing.value) return

  isRefreshing.value = true
  videosControl.refreshPage()

  // 1.5秒后恢复按钮状态
  setTimeout(() => {
    isRefreshing.value = false
  }, 1500)
}

// 处理菜单项鼠标进入
const handleMenuMouseEnter = (path: string) => {
  hoveredMenuPath.value = path
}

// 处理菜单项鼠标离开
const handleMenuMouseLeave = () => {
  hoveredMenuPath.value = null
}

// 判断是否显示刷新按钮：当前频道的侧边栏入口触碰时显示
const shouldShowRefreshBtn = (menu: MenuItem): boolean => {
  return (
    refreshableMenuPath.value === menu.path &&
    hoveredMenuPath.value === menu.path
  )
}

// 关闭下载卡片
const closeDownloadCard = () => {
  isDownloadCardClosed.value = true
  localStorage.setItem('sidebar-download-card-closed', '1')
}

// 打开客户端下载页
const openDownloadPage = () => {
  window.open('https://www.douyin.com/downloadpage/pc', '_blank')
}
</script>

<template>
  <div
    class="sidebar"
    :class="currentTheme === 'dark' ? 'sidebar--dark' : 'sidebar--light'"
  >
    <div
      class="sidebar__container"
      :style="isSearchPage ? { background: 'unset' } : {}"
    >
      <div class="sidebar__header">
        <div class="sidebar__logo">
          <a href="/" class="sidebar__logo-link"></a>
        </div>
      </div>

      <div class="sidebar__content">
        <div class="douyin-navigation">
          <div class="nav-menu">
            <template v-for="(menu, index) in navMenuList" :key="menu.path">
              <div
                class="nav-menu__item"
                :class="{ 'nav-menu__item--active': activeMenuId === menu.id }"
                @click="handleMenuClick(menu)"
                @mouseenter="handleMenuMouseEnter(menu.path)"
                @mouseleave="handleMenuMouseLeave"
              >
                <div class="nav-menu__item-inner">
                  <!-- AI抖音使用官方内联图标，其余使用官方雪碧图 -->
                  <svg
                    v-if="menu.path === '/ai'"
                    width="24"
                    height="24"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    class="nav-menu__ai-icon"
                    viewBox="0 0 24 24"
                  >
                    <path
                      d="M12.1 4.94c-.995-.058-1.857.675-1.953 1.647v.007l-.355 5.737a.035.035 0 0 1-.04.03l-.01-.002-.124-.048-1.619-.625c.128-.214.215-.46.239-.743l.004-.07a1.839 1.839 0 0 0-.95-1.698l-.063-.032-.08-.037a1.868 1.868 0 0 0-1.135-.116l-.078.018c-.557.14-1.04.53-1.267 1.1-.367.917.078 1.95.986 2.34l.007.002 5.434 2.105c.024.01.028.037.016.052l-.086.102-1.104 1.324a1.757 1.757 0 0 0-.595-.432l-.051-.022-.066-.025a1.899 1.899 0 0 0-1.931.364l-.051.05a1.812 1.812 0 0 0 .141 2.698 1.875 1.875 0 0 0 2.562-.202l.002-.003.003-.002 3.713-4.436a.039.039 0 0 1 .03-.013c.01 0 .018.003.024.01l.005.006.07.111.936 1.441c-.215.093-.42.23-.598.423l-.037.04c-.49.564-.609 1.375-.258 2.04.216.415.566.706.964.86.534.209 1.16.173 1.682-.157a1.811 1.811 0 0 0 .598-2.464v-.003l-.004-.004-3.139-4.847-.003-.007a.032.032 0 0 1 .024-.042l.13-.033 1.684-.433c.024.247.103.497.251.74.391.635 1.14.994 1.888.872l.087-.016c.427-.09.786-.317 1.041-.622l.223-.336c.192-.369.259-.8.158-1.233l-.014-.056c-.251-.955-1.226-1.532-2.193-1.32h-.007l-5.654 1.442h-.002c-.01.003-.02 0-.03-.007a.035.035 0 0 1-.013-.028l.01-.155.102-1.684c.247.053.514.059.794-.006.733-.171 1.31-.758 1.426-1.5a1.783 1.783 0 0 0-.227-1.187l-.042-.069a1.85 1.85 0 0 0-1.397-.841L12.1 4.94z"
                      fill="transparent"
                    ></path>
                    <path
                      fill-rule="evenodd"
                      clip-rule="evenodd"
                      d="M8.595 6.628c.11-1.843 1.692-3.294 3.56-3.206l.093.006c.956.07 1.793.527 2.363 1.206.513.608.808 1.395.778 2.242l-.003.082a3.235 3.235 0 0 1-.098.624l-.088.336 1.478-.38.086-.02c1.79-.413 3.631.616 4.114 2.361l.038.139c.2.87.034 1.742-.403 2.457l-.045.073a3.386 3.386 0 0 1-1.93 1.422l-.08.022a3.361 3.361 0 0 1-.634.102l-.352.022.826 1.27.047.073c.936 1.523.54 3.52-.94 4.53l-.072.049a3.43 3.43 0 0 1-2.627.46l-.084-.02a3.382 3.382 0 0 1-1.971-1.366l-.046-.068-.043-.069a3.384 3.384 0 0 1-.25-.494l-.13-.32-.97 1.162c-1.174 1.406-3.272 1.678-4.728.589l-.07-.054a3.32 3.32 0 0 1-1.255-2.316l-.007-.084A3.299 3.299 0 0 1 6.37 14.68l.27-.223-1.424-.549c-1.75-.673-2.662-2.603-2-4.32a3.368 3.368 0 0 1 1.93-1.924 3.445 3.445 0 0 1 3.064.28l.295.184.091-1.502h-.001zm3.506-1.688c-.996-.058-1.858.675-1.954 1.647v.007l-.355 5.737a.035.035 0 0 1-.04.03l-.01-.002-.124-.048-1.619-.625c.128-.214.215-.46.239-.743l.004-.07a1.839 1.839 0 0 0-.95-1.698l-.063-.032-.08-.037a1.868 1.868 0 0 0-1.135-.116l-.078.018c-.557.14-1.04.53-1.267 1.1-.367.917.078 1.95.986 2.34l.007.002 5.434 2.105c.024.01.028.037.016.052l-.086.102-1.104 1.324a1.757 1.757 0 0 0-.595-.432l-.051-.022-.066-.025a1.899 1.899 0 0 0-1.931.364l-.051.05a1.812 1.812 0 0 0 .141 2.698 1.875 1.875 0 0 0 2.562-.202l.002-.003.003-.002 3.713-4.436a.039.039 0 0 1 .03-.013c.01 0 .018.003.024.01l.005.006.07.111.936 1.441c-.215.093-.42.23-.598.423l-.037.04c-.49.564-.609 1.375-.258 2.04.216.415.566.706.964.86.534.209 1.16.173 1.682-.157a1.811 1.811 0 0 0 .598-2.464v-.003l-.004-.004-3.139-4.847-.003-.007a.032.032 0 0 1 .024-.042l.13-.033 1.684-.433c.024.247.103.497.251.74.391.635 1.14.994 1.888.872l.087-.016c.427-.09.786-.317 1.041-.622l.223-.336c.192-.369.259-.8.158-1.233l-.014-.056c-.251-.955-1.226-1.532-2.193-1.32h-.007l-5.654 1.442h-.002c-.01.003-.02 0-.03-.007a.035.035 0 0 1-.013-.028l.01-.155.102-1.684c.247.053.514.059.794-.006.733-.171 1.31-.758 1.426-1.5a1.783 1.783 0 0 0-.227-1.187l-.042-.069a1.85 1.85 0 0 0-1.397-.841L12.1 4.94z"
                      fill="currentColor"
                    ></path>
                  </svg>
                  <div v-else class="nav-menu__icon-box">
                    <div
                      class="nav-menu__icon nav-menu__icon--dark"
                      :style="{
                        'background-position': getIconPosition(menu),
                        'background-size': '1152px auto'
                      }"
                      v-show="currentTheme === 'dark'"
                    ></div>
                    <div
                      class="nav-menu__icon nav-menu__icon--light"
                      :style="{
                        'background-position': getIconPosition(menu),
                        'background-size': '1152px auto'
                      }"
                      v-show="currentTheme === 'light'"
                    ></div>
                  </div>
                  <div class="nav-menu__title-wrapper">
                    <span class="nav-menu__title">{{ menu.title }}</span>
                  </div>
                  <div class="nav-menu__suffix">
                    <!-- 关注：正在直播的关注用户头像 -->
                    <div
                      class="nav-menu__live-avatar"
                      v-if="
                        menu.path === '/follow' &&
                        sidebarStatus.liveAvatarUrl
                      "
                    >
                      <img
                        :src="sidebarStatus.liveAvatarUrl"
                        alt=""
                        draggable="false"
                      />
                    </div>
                    <!-- 关注：更新数量徽标（无数量时显示红点） -->
                    <div
                      class="nav-menu__count-badge"
                      :class="{
                        'nav-menu__count-badge--wide':
                          sidebarStatus.followUpdateCount > 9
                      }"
                      v-else-if="
                        menu.path === '/follow' &&
                        sidebarStatus.hasFollowUpdate &&
                        sidebarStatus.followUpdateCount > 0
                      "
                    >
                      {{ followBadgeText }}
                    </div>
                    <span
                      class="nav-menu__status-dot"
                      v-else-if="
                        menu.path === '/follow' &&
                        sidebarStatus.hasFollowUpdate
                      "
                    ></span>
                    <!-- 朋友：更新数量徽标 -->
                    <div
                      class="nav-menu__count-badge"
                      :class="{
                        'nav-menu__count-badge--wide':
                          sidebarStatus.friendUpdateCount > 9
                      }"
                      v-else-if="
                        menu.path === '/friend' &&
                        sidebarStatus.friendUpdateCount > 0
                      "
                    >
                      {{ friendBadgeText }}
                    </div>
                    <!-- 我的：更新通知红点 -->
                    <span
                      class="nav-menu__status-dot"
                      v-else-if="
                        menu.path === '/user/self' && sidebarStatus.hasMyUpdate
                      "
                    ></span>
                    <!-- 推荐页刷新按钮 -->
                    <div
                      class="nav-menu__refresh-btn"
                      :class="{
                        'nav-menu__refresh-btn--refreshing': isRefreshing
                      }"
                      v-if="shouldShowRefreshBtn(menu)"
                      @click="handleRefreshClick"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="16"
                        height="16"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <path
                          d="M17.745 8a7 7 0 1 0 .746 6.625 1 1 0 1 1 1.854.75A9.003 9.003 0 0 1 3 12a9 9 0 0 1 16-5.657V5a1 1 0 1 1 2 0v4a1 1 0 0 1-1 1h-4a1 1 0 1 1 0-2h1.745z"
                          fill="currentColor"
                          fill-opacity="1"
                        ></path>
                      </svg>
                    </div>
                  </div>
                                  </div>
              </div>
              <div v-if="shouldShowDivider(index)" class="nav-menu__divider" :class="{ 'nav-menu__divider--expand-only': shouldShowExpandOnlyDivider(index) }"></div>
            </template>
          </div>
        </div>

        <!-- 客户端下载入口（仅展开状态显示） -->
        <div
          class="sidebar__download"
          v-if="!isDownloadCardClosed && !isSearchPage"
        >
          <div class="download-weak" @click="openDownloadPage">
            <div class="download-weak__header">
              <img
                class="download-weak__logo"
                src="@/assets/sidebar-download-qr.png"
                alt=""
                draggable="false"
              />
              <div class="download-weak__title">下载抖音精选</div>
            </div>
            <div class="download-weak__close" @click.stop="closeDownloadCard">
              <svg
                v-if="currentTheme === 'dark'"
                width="18"
                height="18"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 18 18"
              >
                <circle
                  cx="9"
                  cy="9"
                  r="8.75"
                  fill="#191E28"
                  stroke="url(#closeWeakDark)"
                  stroke-width=".5"
                />
                <path
                  d="M11.98 6.648a.444.444 0 1 0-.628-.629L9 8.371 6.648 6.02a.444.444 0 1 0-.629.629L8.371 9 6.02 11.352a.445.445 0 0 0 .629.629L9 9.629l2.352 2.352a.445.445 0 0 0 .629-.629L9.628 9l2.353-2.352z"
                  fill="#fff"
                  fill-opacity=".5"
                />
                <defs>
                  <linearGradient
                    id="closeWeakDark"
                    x1="0"
                    y1="0"
                    x2="11.984"
                    y2="18.883"
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop stop-color="#2D5979" />
                    <stop offset=".572" stop-color="#23445B" />
                    <stop offset="1" stop-color="#282C3F" />
                  </linearGradient>
                </defs>
              </svg>
              <svg
                v-else
                width="18"
                height="18"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 18 18"
              >
                <circle cx="9" cy="9" r="9" fill="#EDF5F8" />
                <circle
                  cx="9"
                  cy="9"
                  r="8.75"
                  stroke="url(#closeWeakLight)"
                  stroke-opacity=".4"
                  stroke-width=".5"
                />
                <path
                  d="M11.98 6.648a.444.444 0 1 0-.628-.629L9 8.371 6.648 6.02a.444.444 0 1 0-.629.629L8.371 9 6.02 11.352a.445.445 0 0 0 .629.629L9 9.629l2.352 2.352a.445.445 0 0 0 .629-.629L9.628 9l2.353-2.352z"
                  fill="#161823"
                  fill-opacity=".6"
                />
                <defs>
                  <linearGradient
                    id="closeWeakLight"
                    x1="1.059"
                    y1="0"
                    x2="15.86"
                    y2="24.109"
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop stop-color="#47B2FF" />
                    <stop offset=".572" stop-color="#35D7FF" stop-opacity=".18" />
                    <stop offset="1" stop-color="#A0A5FF" stop-opacity=".7" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
          </div>
        </div>

        <!-- 底部版权与工具栏 -->
        <div class="sidebar__footer">
          <div class="sidebar__compliance">
            <span>{{ currentYear }} © 抖音</span>
            <a
              href="https://beian.miit.gov.cn/"
              target="_blank"
              rel="noopener noreferrer"
              >京ICP备16016397号-3</a
            >
          </div>
          <div class="footer-actions footer-actions--feelgood">
            <div
              class="XXWRlaaY footer-action-wrap"
              @mouseenter="openFooterPanel('settings')"
              @mouseleave="scheduleCloseFooterPanel"
            >
              <div
                class="UgsDQUDw ww9n8F95 footer-action"
                :class="{ ML_awFAF: activeFooterPanel === 'settings' }"
                title="设置"
                @click="toggleFooterPanel('settings')"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  width="24"
                  height="24"
                  focusable="false"
                >
                  <path
                    fill-rule="evenodd"
                    clip-rule="evenodd"
                    d="M13.6032 3.57455L13.6012 3.5734C13.1238 3.29458 12.5424 3.17798 12.003 3.17798C11.4626 3.17798 10.8801 3.29506 10.4003 3.57252L10.4002 3.57256L5.91125 6.16801C5.8962 6.17671 5.88145 6.18593 5.86705 6.19566L5.84354 6.21152C5.45545 6.47347 5.12936 6.69357 4.8772 6.89334C4.615 7.10106 4.37899 7.32726 4.20899 7.62136C4.03466 7.92295 3.96491 8.23437 3.93338 8.55508C3.90423 8.8515 3.90425 9.20597 3.90427 9.6083V9.60833L3.90427 9.64131V14.3507L3.90427 14.3836V14.3837C3.90425 14.7881 3.90423 15.144 3.93334 15.4414C3.96481 15.7628 4.03439 16.0749 4.20852 16.377C4.37847 16.6719 4.61457 16.8985 4.877 17.1066C5.12925 17.3066 5.45543 17.5267 5.84343 17.7886L5.86705 17.8046C5.88145 17.8143 5.8962 17.8235 5.91125 17.8322L10.4002 20.4276C10.8801 20.7051 11.4625 20.8222 12.003 20.8222C12.5424 20.8222 13.1239 20.7056 13.6013 20.4267L13.6032 20.4257L18.0887 17.8322C18.1038 17.8235 18.1185 17.8143 18.1329 17.8046L18.1565 17.7887C18.5445 17.5267 18.8706 17.3066 19.1228 17.1069C19.385 16.8991 19.621 16.6729 19.791 16.3789C19.9653 16.0773 20.0351 15.7658 20.0666 15.4451C20.0957 15.1487 20.0957 14.7942 20.0957 14.3919V14.3919L20.0957 14.3589V9.64131L20.0957 9.60833V9.60831C20.0957 9.20598 20.0957 8.8515 20.0666 8.55508C20.0351 8.23437 19.9653 7.92295 19.791 7.62136C19.621 7.32726 19.385 7.10106 19.1228 6.89334C18.8706 6.69357 18.5445 6.47347 18.1564 6.21153L18.1329 6.19566C18.1185 6.18593 18.1038 6.17671 18.0887 6.16801L13.6032 3.57455ZM11.1512 4.87106C11.3488 4.75678 11.656 4.67798 12.003 4.67798C12.3506 4.67798 12.6538 4.75694 12.8454 4.86907L12.8454 4.86908L12.8489 4.87109L17.3153 7.45352C17.7211 7.72744 17.9929 7.91194 18.1913 8.06909C18.3882 8.22508 18.4583 8.31311 18.4923 8.37202C18.522 8.42343 18.5543 8.50378 18.5738 8.70186C18.5949 8.91616 18.5957 9.1962 18.5957 9.64131V14.3589C18.5957 14.804 18.5949 15.0841 18.5738 15.2983C18.5543 15.4964 18.522 15.5768 18.4923 15.6282C18.4583 15.6871 18.3882 15.7751 18.1913 15.9311C17.9929 16.0883 17.7211 16.2728 17.3153 16.5467L12.8489 19.1291L12.8489 19.1291L12.8454 19.1311C12.6538 19.2433 12.3506 19.3222 12.003 19.3222C11.656 19.3222 11.3488 19.2434 11.1512 19.1292L11.1511 19.1291L6.68465 16.5467C6.27885 16.2727 6.00712 16.0883 5.80886 15.9311C5.61219 15.7752 5.54221 15.6871 5.50811 15.628C5.47819 15.5761 5.44575 15.4948 5.42621 15.2952C5.4051 15.0796 5.40427 14.7978 5.40427 14.3507V9.64131C5.40427 9.1962 5.40511 8.91616 5.42618 8.70186C5.44565 8.50378 5.47793 8.42343 5.50764 8.37202C5.54169 8.31311 5.61175 8.22508 5.80866 8.06909C6.00703 7.91194 6.27888 7.72744 6.68464 7.45352L11.1511 4.87109L11.1512 4.87106ZM10.029 12C10.029 10.9114 10.9114 10.0289 12 10.0289C13.0886 10.0289 13.9711 10.9114 13.9711 12C13.9711 13.0886 13.0886 13.971 12 13.971C10.9114 13.971 10.029 13.0886 10.029 12ZM12 8.52893C10.083 8.52893 8.52896 10.083 8.52896 12C8.52896 13.917 10.083 15.471 12 15.471C13.917 15.471 15.4711 13.917 15.4711 12C15.4711 10.083 13.917 8.52893 12 8.52893Z"
                    fill="currentColor"
                  ></path>
                </svg>
              </div>
              <CoopPanel
                v-if="activeFooterPanel === 'settings'"
                @close="closeFooterPanel"
                @dialog-open="onFooterDialogOpen"
                @dialog-close="onFooterDialogClose"
                @mouseenter="cancelCloseFooterPanel"
                @mouseleave="scheduleCloseFooterPanel"
              />
            </div>
            <div
              class="XXWRlaaY footer-action-wrap"
              @mouseenter="openFooterPanel('cooperation')"
              @mouseleave="scheduleCloseFooterPanel"
            >
              <div
                class="UgsDQUDw ww9n8F95 footer-action"
                :class="{ ML_awFAF: activeFooterPanel === 'cooperation' }"
                title="业务合作"
                @click="openCoopHome"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  width="24"
                  height="24"
                  focusable="false"
                >
                  <path
                    fill-rule="evenodd"
                    clip-rule="evenodd"
                    d="M5.68365 7.62549C5.68365 6.55301 6.55307 5.68359 7.62555 5.68359C8.69803 5.68359 9.56744 6.55301 9.56744 7.62549C9.56744 8.69797 8.69803 9.56738 7.62555 9.56738C6.55307 9.56738 5.68365 8.69797 5.68365 7.62549ZM7.62555 4.18359C5.72464 4.18359 4.18365 5.72458 4.18365 7.62549C4.18365 9.52639 5.72464 11.0674 7.62555 11.0674C9.52645 11.0674 11.0674 9.52639 11.0674 7.62549C11.0674 5.72458 9.52645 4.18359 7.62555 4.18359ZM5.68365 16.3741C5.68365 15.3017 6.55307 14.4322 7.62555 14.4322C8.69803 14.4322 9.56744 15.3017 9.56744 16.3741C9.56744 17.4466 8.69803 18.316 7.62555 18.316C6.55307 18.316 5.68365 17.4466 5.68365 16.3741ZM7.62555 12.9322C5.72464 12.9322 4.18365 14.4732 4.18365 16.3741C4.18365 18.275 5.72464 19.816 7.62555 19.816C9.52646 19.816 11.0674 18.275 11.0674 16.3741C11.0674 14.4732 9.52646 12.9322 7.62555 12.9322ZM16.3741 5.68359C15.3017 5.68359 14.4322 6.55301 14.4322 7.62549C14.4322 8.69797 15.3017 9.56738 16.3741 9.56738C17.4466 9.56738 18.316 8.69797 18.316 7.62549C18.316 6.55301 17.4466 5.68359 16.3741 5.68359ZM12.9322 7.62549C12.9322 5.72458 14.4732 4.18359 16.3741 4.18359C18.275 4.18359 19.816 5.72458 19.816 7.62549C19.816 9.52639 18.275 11.0674 16.3741 11.0674C14.4732 11.0674 12.9322 9.52639 12.9322 7.62549ZM14.4322 16.3741C14.4322 15.3017 15.3017 14.4322 16.3741 14.4322C17.4466 14.4322 18.316 15.3017 18.316 16.3741C18.316 17.4466 17.4466 18.316 16.3741 18.316C15.3017 18.316 14.4322 17.4466 14.4322 16.3741ZM16.3741 12.9322C14.4732 12.9322 12.9322 14.4732 12.9322 16.3741C12.9322 18.275 14.4732 19.816 16.3741 19.816C18.275 19.816 19.816 18.275 19.816 16.3741C19.816 14.4732 18.275 12.9322 16.3741 12.9322Z"
                    fill="currentColor"
                  ></path>
                </svg>
              </div>
              <FooterDropdown
                v-if="activeFooterPanel === 'cooperation'"
                :items="cooperationItems"
                @close="closeFooterPanel"
                @mouseenter="cancelCloseFooterPanel"
                @mouseleave="scheduleCloseFooterPanel"
              />
            </div>
            <div
              class="XXWRlaaY footer-action-wrap"
              @mouseenter="openFooterPanel('help')"
              @mouseleave="scheduleCloseFooterPanel"
            >
              <div
                class="UgsDQUDw ww9n8F95 footer-action"
                :class="{ ML_awFAF: activeFooterPanel === 'help' }"
                title="帮助"
                @click="toggleFooterPanel('help')"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  width="24"
                  height="24"
                  focusable="false"
                  id="douyin-sidebar-new"
                >
                  <path
                    fill-rule="evenodd"
                    clip-rule="evenodd"
                    d="M11.9999 4.75C7.99575 4.75 4.74976 7.99599 4.74976 12.0001C4.74976 16.0043 7.99575 19.2502 11.9999 19.2502C16.004 19.2502 19.25 16.0043 19.25 12.0001C19.25 10.5774 18.841 9.2525 18.1344 8.13394C16.8488 6.0989 14.5816 4.75 11.9999 4.75ZM3.24976 12.0001C3.24976 7.16756 7.16732 3.25 11.9999 3.25C15.1176 3.25 17.8537 4.88105 19.4025 7.33284C20.2561 8.68408 20.75 10.2856 20.75 12.0001C20.75 16.8327 16.8324 20.7502 11.9999 20.7502C7.16732 20.7502 3.24976 16.8327 3.24976 12.0001ZM8.25 10C8.25 7.92894 9.92894 6.25 12 6.25C14.0711 6.25 15.75 7.92894 15.75 10C15.75 11.8142 14.4617 13.3275 12.75 13.675V14.5H11.25V13C11.25 12.5858 11.5858 12.25 12 12.25C13.2426 12.25 14.25 11.2426 14.25 10C14.25 8.75736 13.2426 7.75 12 7.75C10.7574 7.75 9.75 8.75736 9.75 10H8.25ZM13.25 16.5625C13.25 17.2528 12.6903 17.8125 12 17.8125C11.3097 17.8125 10.75 17.2528 10.75 16.5625C10.75 15.8722 11.3097 15.3125 12 15.3125C12.6903 15.3125 13.25 15.8722 13.25 16.5625Z"
                    fill="currentColor"
                  ></path>
                </svg>
              </div>
              <FooterDropdown
                v-if="activeFooterPanel === 'help'"
                :items="helpItems"
                @close="closeFooterPanel"
                @mouseenter="cancelCloseFooterPanel"
                @mouseleave="scheduleCloseFooterPanel"
              />
            </div>
            <div
              class="FErLRYP4 footer-action footer-action--feelgood"
              :class="{ redDot: feelgoodRedDot }"
              id="btn-feelgood"
              data-fg_entry_style_display=""
              title="意见反馈"
              @click="onFeelgoodClick"
            >
              <span role="img" class="semi-icon semi-icon-default">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  width="1em"
                  height="1em"
                  focusable="false"
                  style="font-size: 24px"
                >
                  <path
                    fill-rule="evenodd"
                    clip-rule="evenodd"
                    d="M8.01614 5.35657C6.7735 5.35657 5.76614 6.36392 5.76614 7.60656V16.3935C5.76614 17.6362 6.7735 18.6435 8.01614 18.6435H12H13.329V16.4887C13.329 14.9699 14.5602 13.7387 16.079 13.7387H18.2339V12.0001V7.60657C18.2339 6.36393 17.2265 5.35657 15.9839 5.35657H12H8.01614ZM15.8346 17.9386C15.5574 18.232 15.2093 18.4426 14.829 18.5535V16.4887C14.829 15.7983 15.3886 15.2387 16.079 15.2387H18.1105C18.0071 15.5379 17.8408 15.8147 17.6195 16.049L15.8346 17.9386ZM4.26614 7.60656C4.26614 5.5355 5.94508 3.85657 8.01614 3.85657H12H15.9839C18.0549 3.85657 19.7339 5.5355 19.7339 7.60657V12.0001V14.5039C19.7339 15.4615 19.3675 16.3828 18.7099 17.079L16.925 18.9686C16.2166 19.7185 15.2306 20.1435 14.1989 20.1435H12H8.01614C5.94508 20.1435 4.26614 18.4646 4.26614 16.3935V7.60656ZM8.25 8.42126C8.25 8.00705 8.58579 7.67126 9 7.67126H15C15.4142 7.67126 15.75 8.00705 15.75 8.42126C15.75 8.83548 15.4142 9.17126 15 9.17126H9C8.58579 9.17126 8.25 8.83548 8.25 8.42126ZM8.25 11.8199C8.25 11.4057 8.58579 11.0699 9 11.0699H12C12.4142 11.0699 12.75 11.4057 12.75 11.8199C12.75 12.2342 12.4142 12.5699 12 12.5699H9C8.58579 12.5699 8.25 12.2342 8.25 11.8199Z"
                    fill="currentColor"
                  ></path>
                </svg>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.sidebar {
  flex-basis: $sidebar-width-min;
  flex-shrink: 0;
  position: relative;
  background: var(--color-bg-b0);
  font-family: 'PingFang SC', 'DFPKingGothicGB-Regular', sans-serif;
  z-index: 200;

  &__container {
    width: $sidebar-width-min;
    // background: no-repeat url(@/assets/test.png) var(--color-bg-b0);
    background: no-repeat var(--color-bg-b0);
    height: 100vh;
    position: fixed;
    z-index: 100;
  }

  &__header {
    height: 56px;
    width: 100%;
    position: relative;
    user-select: none;
  }

  &__logo {
    flex-shrink: 0;
    height: 100%;
    left: 0;
    position: absolute;
    top: 0;
    width: 100%;
    z-index: 2;

    &-link {
      -webkit-app-region: no-drag;
      background: url(@/assets/logo-jx-horizontal-small.svg) no-repeat;
      background-size: auto;
      display: block;
      height: 56px;
      opacity: 1;
      position: relative;
      top: -5px;
      transition: opacity 0.3s;
      width: 72px;
    }
  }

  &__content {
    z-index: 20;
    height: calc(100vh - 56px);
    position: relative;
    overflow: hidden;
  }

  &__footer {
    width: var(--navigation-width);
    flex-direction: column;
    justify-content: center;
    align-items: center;
    gap: 8px;
    padding: 12px 0;
    display: flex;
    z-index: 2;
    background: var(--color-bg-b0-unique, var(--color-bg-b0));
    position: fixed;
    bottom: 0;
  }

  &__compliance {
    display: none;
  }
}

.douyin-navigation {
  height: calc(100vh - 56px - 136px);
  outline: none;
  width: $sidebar-width-min;
  z-index: 20;
  background: transparent !important;
  overflow-x: hidden;
  overflow-y: auto;
  -ms-overflow-style: none;
  overscroll-behavior: contain;
  scrollbar-color: transparent transparent !important;
  position: fixed;
  scrollbar-width: none !important;

  &::-webkit-scrollbar {
    display: none;
  }
}

.nav-menu {
  display: flex;
  flex-direction: column;
  user-select: none;

  .nav-menu__item {
    cursor: pointer;
    display: flex;
    flex-direction: column;
    justify-content: flex-start;
    margin: 8px 10px 0;
    border-radius: 12px;

    &--active,
    &:hover {
      background: var(--color-fill-hover-alpha10);

      .nav-menu__title {
        color: var(--color-text-t0);
      }

      .nav-menu__icon {
        opacity: 1;
      }

      .nav-menu__ai-icon {
        color: var(--color-text-t0);
      }
    }
  }

  .nav-menu__item-inner {
    align-items: center;
    display: flex;
    flex-direction: column;
    justify-content: center;
    height: 100%;
    padding: 6px 8px;
    width: 100%;
    position: relative;
  }

  .nav-menu__icon-box {
    width: 24px;
    height: 24px;
    position: relative;
    flex-shrink: 0;
  }

  .nav-menu__icon {
    position: absolute;
    inset: 0;
    height: 24px;
    width: 24px;
    opacity: 0.75;
    background-repeat: no-repeat;

    &--light {
      background-image: url(@/assets/nav_light-new1.png);
    }

    &--dark {
      background-image: url(@/assets/nav_dark-new1.png);
    }
  }

  .nav-menu__ai-icon {
    width: 24px;
    height: 24px;
    flex-shrink: 0;
    color: var(--color-text-t1);
  }

  .nav-menu__title-wrapper {
    display: flex;
    align-self: center;
    line-height: 1;
    position: relative;
  }

  .nav-menu__title {
    color: var(--color-text-t2);
    font-size: 12px;
    font-weight: 500;
    line-height: 20px;
    margin-top: -4px;
    max-width: 70px;
    white-space: nowrap;
  }

  .nav-menu__suffix {
    display: none;
  }

  .nav-menu__live-avatar {
    width: 24px;
    height: 24px;
    padding: 1px;
    box-sizing: border-box;
    border: 1px solid #fe2c55;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;

    img {
      width: 100%;
      height: 100%;
      display: block;
      border-radius: 50%;
      object-fit: cover;
    }
  }

  .nav-menu__count-badge {
    width: 17px;
    height: 17px;
    box-sizing: border-box;
    border-radius: 8.5px;
    background: #fe2c55;
    color: #fff;
    font-family: 'PingFang SC', 'DFPKingGothicGB-Regular', sans-serif;
    font-size: 11px;
    font-weight: 400;
    line-height: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;

    &--wide {
      width: auto;
      min-width: 17px;
      padding: 0 5.5px;
    }
  }

  .nav-menu__status-dot {
    width: 8px;
    height: 8px;
    border-radius: 4px;
    background: #fe2c55;
    display: block;
    flex-shrink: 0;
  }

  .nav-menu__refresh-btn {
    width: 16px;
    height: 16px;
    padding: 0;
    border: none;
    background: transparent;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: opacity 0.2s, transform 0.2s;
    flex-shrink: 0;

    svg {
      width: 100%;
      height: 100%;
      path {
        fill: var(--color-text-t2);
      }
    }

    &:hover {
      opacity: 1;
    }

    &:active {
      transform: scale(0.9);
    }

    &--refreshing {
      animation: spin 1s linear infinite;
      opacity: 1;
    }
  }


  .nav-menu__divider {
    height: 9px;
    border-bottom: 1px solid var(--color-secondary-hover);
    margin: 8px 18px 0;

    &--expand-only {
      display: none;
    }
  }
}

.sidebar__download {
  display: none;
}

.download-weak {
  width: 136px;
  height: 44px;
  position: relative;
  cursor: pointer;
  background-repeat: no-repeat;
  background-position: center;
  background-size: 100% 100%;

  &__header {
    cursor: pointer;
    height: 100%;
    justify-content: center;
    align-items: center;
    gap: 4px;
    display: flex;
    position: relative;
  }

  &__logo {
    width: 20px;
    height: 20px;
    flex-shrink: 0;
  }

  &__title {
    color: var(--color-text-t2);
    font-size: 14px;
    font-weight: 600;
    line-height: 1.15;
  }

  &__close {
    cursor: pointer;
    display: none;
    position: absolute;
    top: -6px;
    right: -6px;
    line-height: 0;

    svg {
      display: block;
    }
  }

  &:hover {
    .download-weak__title {
      color: var(--color-text-t0);
    }

    .download-weak__close {
      display: block;
    }
  }
}

.sidebar--dark .download-weak {
  background-image: url(@/assets/sidebar-download-weak-dark.png);

  &:hover {
    background-image: url(@/assets/sidebar-download-weak-dark-hover.png);
  }
}

.sidebar--light .download-weak {
  background-image: url(@/assets/sidebar-download-weak-light.png);

  &:hover {
    background-image: url(@/assets/sidebar-download-weak-light-hover.png);
  }
}

.footer-actions {
  display: contents;
}

.footer-action-wrap {
  position: relative;
}

.footer-action {
  width: 32px;
  height: 32px;
  box-sizing: border-box;
  color: var(--color-text-t3);
  cursor: pointer;
  border-radius: 12px;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  margin: 0;
  padding: 0;
  display: flex;
  position: relative;

  svg {
    width: 24px;
    height: 24px;
    font-size: 24px;
    color: currentColor;
    fill: currentColor;
  }

  svg path {
    fill: currentColor;
    fill-opacity: 1;
  }

  &:hover,
  &.ML_awFAF {
    color: var(--color-text-t0);
    background: var(--color-fill-hover);
    transition: background 0.2s ease-in;
  }
}

.footer-action--feelgood {
  margin-bottom: 8px;

  .semi-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: inherit;
  }

  svg {
    width: 1em;
    height: 1em;
    font-size: 24px;
  }

  &.redDot::before {
    content: '';
    height: 4px;
    width: 4px;
    background-color: var(--color-primary);
    border-radius: 50%;
    position: absolute;
    top: 4px;
    right: 4px;
  }
}

@media (min-width: 1240px) {
  .sidebar {
    flex-basis: $sidebar-width;

    .sidebar__container {
      width: $sidebar-width;
    }

    .sidebar__logo {
      flex-basis: $sidebar-width !important;

      &-link {
        margin-left: 4px;
        width: 160px;
      }
    }

    .sidebar__content {
      height: calc(100vh - 56px);
    }

    .sidebar__footer {
      width: var(--navigation-expend-width);
      height: 102px;
      gap: 0;
      justify-content: flex-start;
      align-items: stretch;
      flex-direction: column;
      padding: 8px 0 0;
    }

    .footer-actions {
      box-sizing: border-box;
      width: 100%;
      height: 60px;
      flex: 0 0 60px;
      gap: 8px;
      padding: 14px 0 14px 24px;
      display: flex;
      flex-direction: row;
      align-items: center;
    }

    .footer-actions--feelgood {
      gap: 0;
      padding-left: 12px;
    }

    .footer-action {
      flex-direction: row;
      padding: 4px;
    }

    .footer-action--feelgood {
      margin-bottom: 0;
    }

    .sidebar__compliance {
      display: flex;
      flex-direction: column;
      justify-content: center;
      width: 128px;
      height: 42px;
      margin-left: 24px;
      color: var(--color-text-t4);
      font-size: 12px;
      line-height: 21px;
      font-weight: 400;
      word-break: keep-all;

      a:hover {
        color: var(--color-text-t0);
      }
    }

    .sidebar__download {
      display: flex;
      justify-content: center;
      width: var(--navigation-expend-width);
      position: fixed;
      bottom: 101px;
      left: 0;
      z-index: 3;
    }
  }

  .sidebar--dark .sidebar__logo-link {
    background-image: url(@/assets/logo-jx-horizontal-dark.svg);
  }

  .sidebar--light .sidebar__logo-link {
    background-image: url(@/assets/logo-jx-horizontal-light.svg);
  }

  .douyin-navigation {
    width: $sidebar-width !important;
    height: calc(100vh - 56px - 60px);
  }

  .nav-menu {
    .nav-menu__item {
      height: 40px;
      margin: 2px 16px 0;
      align-items: flex-end;
      flex-direction: row;
    }

    .nav-menu__item-inner {
      padding: 8px 0 8px 16px;
      display: flex;
      flex-direction: row;
      justify-content: flex-start;
    }

    .nav-menu__icon-box {
      margin-right: 12px;
    }

    .nav-menu__ai-icon {
      margin-right: 12px;
    }

    .nav-menu__title-wrapper {
      display: block;
      align-self: flex-start;
      position: relative;
      word-break: keep-all;
    }

    .nav-menu__title {
      font-size: 16px;
      line-height: 26px;
      margin-top: -4px;
    }

    .nav-menu__suffix {
      display: flex;
      width: 34px;
      height: 100%;
      align-items: center;
      justify-content: center;
      margin: 0 4px 0 auto;
      flex-shrink: 0;
    }


    .nav-menu__divider {
      height: 1px;
      border-bottom: 1px solid var(--color-line-l3);
      margin: 12px 24px 10px;

      &--expand-only {
        display: block;
      }
    }
  }
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
</style>
