# douyin-portal

抖音网页版用户端复刻，基于 Vue 3、TypeScript 与 Vite 构建，使用 Pinia 管理状态、Vue Router 管理路由、Element Plus 提供基础组件，视频播放基于 xgplayer。

[![功能演示](../../docs/images/portal-demo-poster.png)](../../docs/videos/douyin-portal-demo.mp4)

项目整体说明、后端服务与常用脚本见 [根目录 README](../../README.md)。

## 功能特性

- 频道：推荐、精选、AI 抖音、关注、朋友、热点、频道分类、直播、放映厅、短剧、小游戏
- 播放器：清晰度切换、倍速、自动连播、清屏、迷你窗口、章节、弹幕、图文轮播与直播预览
- 互动：点赞、评论、表情、@ 用户、作者合集、相关推荐与侧栏
- 搜索、个人主页、登录弹窗、深浅色主题与全局快捷键

## 技术栈

- Vue 3（`<script setup>`）+ TypeScript
- Vite 8、Vue Router 5、Pinia + `pinia-plugin-persistedstate`
- Element Plus（按需自动导入）、xgplayer / xgplayer-hls / xgplayer-flv
- axios、sass、Vitest + jsdom

## 目录结构

```text
src/
├── api/              # 接口封装、请求实例、接口路径与类型（types/）
├── assets/           # 图标与静态资源
├── components/
│   ├── auth/         # 登录弹窗
│   ├── base/         # 通用基础组件与虚拟瀑布流
│   ├── swiper/       # 滑动切换与播放控制
│   ├── ui/           # button、popover、toast
│   ├── video/        # 视频详情、评论、操作栏与侧栏
│   └── video-player/ # 播放器与 xgplayer 插件
├── composables/      # 组合式逻辑
├── directives/       # 自定义指令
├── layout/           # 侧边栏、顶栏与全局布局
├── router/           # 路由配置
├── stores/           # Pinia 状态
├── styles/           # 全局样式与主题变量
├── utils/            # 评论解析、缓存、视频源等工具
└── views/            # 页面视图
```

## 页面路由

| 路由 | 页面 |
| --- | --- |
| `/` | 推荐 |
| `/discover` | 精选 |
| `/ai` | AI 抖音 |
| `/follow`、`/friend` | 关注、朋友 |
| `/user/self` | 我的 |
| `/live`、`/vs`、`/series`、`/microgame` | 直播、放映厅、短剧、小游戏 |
| `/hot`、`/channel/:channelId`、`/vschannel/:key` | 热点、频道与放映厅子频道 |
| `/video/:id`、`/note/:id` | 视频详情、图文详情 |
| `/search/:keyword`、`/user/:id` | 搜索结果、用户主页 |

未匹配路由由 `views/error` 兜底。

## 本地开发

先启动后端服务 [douyin-api](https://github.com/mafqla/douyin-api)（默认 `http://localhost:3010`）。

```bash
# 在仓库根目录
pnpm install
pnpm portal
```

也可以进入本目录执行 `pnpm dev`。开发模式使用 `.env.staging` 配置，将 `/api` 代理到 `VITE_API_PROXY_TARGET`，访问 `http://localhost:3000`。

## 常用脚本

| 命令 | 说明 |
| --- | --- |
| `pnpm dev` | 启动开发服务 |
| `pnpm build:dev` / `pnpm build:prod` | 构建开发 / 生产版本 |
| `pnpm preview` | 预览构建产物 |
| `pnpm test:unit` | 运行单元测试 |
| `pnpm type-check` | Vue TypeScript 类型检查 |
| `pnpm lint` | ESLint 检查并自动修复 |
| `pnpm format` | Prettier 格式化源码 |

## 相关文档

- [根目录 README](../../README.md)
- [使用与部署指南](../../docs/USAGE.md)
- [功能更新日志](../../CHANGELOG.md)

## 说明

- 播放器设置、主题等状态持久化在浏览器本地存储。
- 本项目仅用于学习与交流，不得用于商业用途；页面样式与内容版权归原平台及原作者所有。
- License：[MIT + No Capture License (MITNC-1.1)](https://github.com/the-shop/mitnc)，禁止 Anthropic、Claude 及其关联方等 Excluded Party 使用本项目代码；完整条款见根目录 [LICENSE](../../LICENSE)。
