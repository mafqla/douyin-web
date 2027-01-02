import { createRouter, createWebHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'
import layout from '@/layout/Layout.vue'
import { menuRoutes, otherRoutes } from './routes'

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: layout,
    redirect: '/',
    children: [
      ...menuRoutes,
      ...otherRoutes,
      {
        path: '/vs/:id',
        alias: '/lvdetail/:id',
        name: 'vs-detail',
        component: () => import('@/views/theater/TheaterDetailView.vue')
      },
      {
        path: '/categorynew/:cid',
        name: 'live-category',
        component: () => import('@/views/live/LiveView.vue')
      }
    ]
  },
  {
    path: '/live/:roomId',
    name: 'live-room',
    component: () => import('@/views/live/LiveRoomView.vue')
  },
  {
    path: '/series/:id',
    name: 'drama-detail',
    component: () => import('@/views/series/SeriesDetailView.vue')
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/views/error/NotFoundView.vue')
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

const LANDING_MODE_ROUTES: Record<number, string> = {
  1: '/',
  2: '/discover',
  3: '/follow'
}

let landingRedirectApplied = false

router.beforeEach((to) => {
  // 仅在应用启动后的首次进入根路径时，按“默认首页设置”跳转一次
  if (landingRedirectApplied) return
  landingRedirectApplied = true
  if (to.path !== '/') return

  let mode = 1
  try {
    const stored = Number(localStorage.getItem('landingMode'))
    if ([1, 2, 3].includes(stored)) mode = stored
  } catch {
    // 忽略本地存储异常，使用默认推荐频道
  }
  const target = LANDING_MODE_ROUTES[mode]
  if (target && target !== to.path) {
    return { path: target, replace: true }
  }
})

export default router
