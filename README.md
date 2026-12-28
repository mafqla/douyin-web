# 抖音全栈项目（douyin-web）

一个以抖音网页版为参考的全栈项目，采用 pnpm monorepo 管理。仓库包含用户端 `douyin-portal`、创作者平台 `douyin-creator`、管理后台 `douyin-admin` 与接口文档站 `api-docs`，后端接口由独立的 [douyin-api](https://github.com/mafqla/douyin-api) 仓库提供。

目前项目重点是 **`douyin-portal` 用户端**：基于 Vue 3 + TypeScript + Vite 实现桌面端抖音网页版的主要页面、视频播放、评论表情、消息通知、个人中心与深浅色主题，并持续对齐抖音网页版的结构和交互。

## 仓库组成

| 子包 | 说明 | 技术栈 |
| --- | --- | --- |
| `packages/douyin-portal` | 用户端 Web（重点维护） | Vue 3、TypeScript、Vite、Pinia、Vue Router、Element Plus、xgplayer |
| `packages/douyin-creator` | 创作者平台（早期阶段） | React 18、TypeScript、Vite、Semi UI、React Router、zustand |
| `packages/douyin-admin` | 管理后台（早期阶段） | React 18、TypeScript、Vite、Arco Design、React Router、Redux |
| `packages/api-docs` | 接口文档站 | Vite 文档站，汇总后端接口说明 |

后端项目：[mafqla/douyin-api](https://github.com/mafqla/douyin-api)，默认运行在 `http://localhost:3010`。

## 项目结构

```text
douyin/
├── packages/
│   ├── douyin-portal/       # 用户端 Vue 3 应用
│   │   ├── src/
│   │   │   ├── api/         # 接口封装、URL 列表、请求/响应类型
│   │   │   ├── assets/      # 样式、图标、静态资源
│   │   │   ├── components/  # 通用组件、业务组件、播放器插件
│   │   │   ├── composables/ # 组合式逻辑
│   │   │   ├── directives/  # 自定义指令
│   │   │   ├── hooks/       # 主题、滚动、快捷键等 hooks
│   │   │   ├── layout/      # 侧边栏、顶部导航、页面布局
│   │   │   ├── router/      # 路由配置
│   │   │   ├── stores/      # Pinia 状态
│   │   │   ├── utils/       # 评论解析、缓存、视频源等工具
│   │   │   └── views/       # 页面视图
│   │   ├── public/
│   │   ├── vite.config.ts
│   │   └── package.json
│   ├── douyin-creator/      # 创作者平台
│   ├── douyin-admin/        # 管理后台
│   └── api-docs/            # 接口文档
├── docs/images/             # 项目截图
├── package.json             # 根脚本
└── pnpm-workspace.yaml
```

---

# douyin-portal 详解

## 定位

`douyin-portal` 是一个桌面端抖音网页版复刻项目，目标是尽量贴近抖音网页版的页面结构、视觉样式与交互方式，同时作为 Vue 3 工程实践项目。它不是简单的静态页面集合，而是包含真实接口请求、登录态管理、视频播放器、评论与表情、私信、通知、个人中心等完整业务模块的前端应用。

## 页面路由

| 路由 | 页面 | 说明 |
| --- | --- | --- |
| `/` | 推荐 | 推荐视频流 |
| `/discover` | 精选 | 精选页、频道分类与瀑布流内容 |
| `/ai` | AI 抖音 | 复用推荐流 |
| `/follow` | 关注 | 关注作者动态与直播 |
| `/friend` | 朋友 | 朋友动态 |
| `/user/self` | 我的 | 个人主页、作品、喜欢、收藏、历史、稍后再看 |
| `/live` | 直播 | 直播列表与预览 |
| `/vs` | 放映厅 | 影视/剧场内容 |
| `/drama` | 短剧 | 短剧内容 |
| `/hot` | 热点 | 热榜与热点视频 |
| `/channel/:channelId` | 频道 | 娱乐、知识、二次元、游戏、美食、体育、时尚、音乐 |
| `/video/:id` | 视频详情 | 单视频播放页、评论、相关推荐 |
| `/note/:id` | 图文详情 | 图文作品详情 |
| `/search/:keyword` | 搜索结果 | 综合搜索、视频、用户、话题等结果 |
| `/user/:id` | 用户主页 | 其他用户主页 |

未匹配路由会进入 `src/views/404.vue`。

## 核心功能

### 1. 布局与导航

- 左侧侧边栏 `layout/AsideBar.vue`：主菜单、分组、计数与折叠交互。
- 顶部导航 `layout/HeaderNav.vue`：搜索框、快捷入口、消息/通知入口、用户头像与登录入口。
- 页面滚动时顶栏自动变化背景/显示状态，并对用户页、搜索页、视频页做布局适配。
- 全局快捷键与快捷键说明弹窗（`shortcut-keys`、`shortcut-keys-dialog`）。
- 支持亮色/暗色主题，主题状态保存在 `localStorage`，通过 `html[dark="true"]` 切换样式变量。

### 2. 视频播放

播放器基于 `xgplayer` 封装，位于 `src/components/video-player/`：

- `base-player.vue`：基础播放器容器。
- `swiper-player.vue`：推荐流上下切换播放。
- `mini-player.vue`：迷你小窗播放。
- `live-preview-player.vue`：直播预览播放。
- `ImageGalleryPlyer.vue`：图文轮播播放。

自定义插件包括：

- 清晰度切换 `clarity-switch`
- 倍速与播放设置 `playbackSetting`
- 自动连播 `automatic-continuous`
- 清屏/沉浸模式 `immersive-switch`
- 迷你窗口 `miniWin`
- 直播刷新 `live-refresh`
- 稍后再看 `watch-later`

播放设置（音量、静音、清晰度、倍速、自动连播、沉浸模式）由 `stores/player-setting.ts` 管理并持久化到本地存储。

### 3. 视频信息与互动

`src/components/video-components/` 提供视频详情相关组件：

- 视频操作栏：点赞、评论、收藏、分享等入口。
- 评论面板：评论列表、回复、展开更多、评论标签、@ 用户。
- 评论输入框：支持普通表情、GIF/贴纸、收藏/喜爱表情与表情搜索；评论表情面板按抖音网页版结构实现。
- 视频信息：作者、文案、话题、合集、共创作者、相关视频。
- 右侧视频列表/合集/相关推荐侧栏。

> 说明：部分写操作（点赞、收藏、关注等）目前以前端交互为主，是否真正写入账号数据取决于后端接口和当前登录态。

### 4. 推荐、精选与频道

- 推荐页视频流与自动切换播放。
- 精选页频道标签、分类导航、推荐卡片与虚拟瀑布流（`virtual-waterfall`）。
- 热点、直播、放映厅、短剧及娱乐/知识/二次元/游戏/美食/体育/时尚/音乐频道页面。
- 支持视频流分页加载、骨架屏（`dy-skeleton`）与下拉到底部提示。

### 5. 搜索

- 顶部搜索框：搜索历史、热搜榜、搜索建议。
- 搜索结果页：综合结果、视频结果、用户结果、话题/挑战。
- 搜索建议与热搜接口封装在 `api/apis.ts` 和 `api/urls.ts`。

### 6. 用户与个人中心

- 登录方式：扫码登录、短信验证码登录、密码登录（`components/auth/login/`）。
- 个人主页 `views/my/index.vue`：
  - 作品、合集、私密作品
  - 喜欢
  - 收藏（收藏夹、视频、合集、音乐）
  - 观看记录（视频、直播、放映厅）
  - 稍后再看
- 批量管理：作品、喜欢、收藏、稍后再看支持批量操作栏。
- 编辑资料弹窗 `user-modal.vue`。
- 关注/粉丝列表、访客记录、用户页搜索。
- 其他用户主页 `views/user/index.vue`。

### 7. 消息与通知

顶部导航右侧的消息入口对齐抖音网页版交互：

- 点击打开消息面板，面板在视频区域右侧展开，而不是旧版的简单触点/浮层。
- 会话列表、会话搜索、历史消息加载、发送消息、发起群聊、选择联系人。
- 消息输入框内置消息表情面板（表情、常用、喜爱、GIF 分类）。
- 互动消息通知面板：全部消息、粉丝、@我的、评论、赞、弹幕等分组，支持未读数汇总、重新加载和通知条目操作。
- 未读数请求做了防重复轮询/去抖处理，避免页面反复调用 `/aweme/v1/web/notice/count/`。

相关代码：

- `src/components/header/message-box/`
- `src/components/header/notification-box/`
- `src/components/common/dy-input/message-emoji-box.vue`
- `src/stores/notice.ts`

### 8. 评论与表情

- 评论输入框 `components/common/dy-input/index.vue` 支持表情选择、@ 用户、发送。
- 评论表情面板 `emoji-box.vue`：按抖音网页版评论区样式实现，支持默认表情、GIF/热门贴纸、喜爱/自定义表情与搜索。
- 消息框表情面板独立为 `message-emoji-box.vue`，布局与评论区一致但适配消息输入场景。
- 表情数据对应接口：
  - `/aweme/v1/web/emoji/list/`
  - `/aweme/v1/web/im/resources/emoticon/trending`
  - `/aweme/v1/web/im/resource/list/aggregation`
  - `/aweme/v1/web/im/resource/emoticon/search`
- 评论文本解析与安全净化在 `src/utils/commentParser.ts`、`src/utils/html.ts` 中处理。

### 9. 接口层

- `src/api/request.ts`：axios 实例，统一 `baseURL`、`withCredentials`、POST 表单序列化和响应预处理。
- `src/api/urls.ts`：集中维护抖音 Web 接口路径，覆盖登录、推荐流、视频详情、搜索、用户、评论、通知、私信、表情、直播等。
- `src/api/apis.ts`：接口方法封装。
- `src/api/tyeps/`：请求/响应类型定义。

开发环境通过 Vite 代理转发：

```text
前端 /api/*  ->  VITE_BASE_URL（默认 http://localhost:3010）/*
前端 /douyin/* -> https://www.douyin.com/*
```

后端实现请参考 [douyin-api](https://github.com/mafqla/douyin-api)。

## 状态管理

| Store | 作用 |
| --- | --- |
| `user.ts` | 用户信息、登录态、退出登录、登录态刷新 |
| `videos.ts` | 视频列表与播放数据 |
| `current-video.ts` | 当前播放视频 |
| `videos-control.ts` | 视频控制状态 |
| `video-interaction.ts` | 点赞/收藏/评论等交互状态 |
| `comment.ts` | 评论状态 |
| `notice.ts` | 通知未读数与通知状态 |
| `discover.ts` | 精选页状态 |
| `player-setting.ts` | 播放器设置持久化 |
| `setting.ts` | 主题等全局设置 |
| `sidebar.ts` | 侧边栏状态 |

## 目录说明

```text
packages/douyin-portal/
├── src/
│   ├── api/                  # 请求封装与接口定义
│   ├── assets/
│   │   ├── icons/            # SVG 图标（由 vite-plugin-svg-icons 注册）
│   │   └── styles/           # 全局样式、主题变量、mixin
│   ├── components/
│   │   ├── auth/             # 登录弹窗与扫码/验证码/密码登录
│   │   ├── common/           # 通用基础组件与输入框/表情/瀑布流/搜索
│   │   ├── discover/         # 精选页组件
│   │   ├── header/           # 顶栏、消息面板、通知面板、用户弹层
│   │   ├── swiper/           # 视频流滑动容器
│   │   ├── ui/               # 自定义 UI 基础组件
│   │   ├── user/             # 用户主页/作品/喜欢/收藏/历史/稍后再看
│   │   ├── video-components/ # 视频信息、评论、操作栏、视频列表
│   │   └── video-player/     # 播放器与插件
│   ├── hooks/                # useTheme、useScroll、快捷键等
│   ├── layout/               # 全局布局
│   ├── router/               # 路由配置
│   ├── stores/               # Pinia stores
│   ├── utils/                # 工具函数
│   └── views/                # 页面
├── vite.config.ts            # 代理、自动导入、SVG 图标、依赖预构建
└── package.json
```

## 本地开发

### 1. 环境要求

- Node.js：`^20.19.0 || >=22.12.0`（Vite 8 要求）
- pnpm：建议 9/10（仓库使用 pnpm workspace / lockfile v9）
- 后端 API：启动 [douyin-api](https://github.com/mafqla/douyin-api)，默认监听 `http://localhost:3010`

### 2. 安装依赖

```bash
pnpm install
```

### 3. 配置环境变量

`packages/douyin-portal` 已提供多个环境文件：

- `.env.staging`：开发默认环境，`VITE_BASE_URL=http://localhost:3010`
- `.env.dev`：开发/联调环境
- `.env.prod`：生产环境

如需连接自己的后端，修改对应环境文件中的 `VITE_BASE_URL` 和 `VITE_BASE_API` 即可。

### 4. 启动 douyin-portal

```bash
# 根目录启动
pnpm portal

# 或进入子包启动
cd packages/douyin-portal
pnpm dev
```

默认访问 `http://127.0.0.1:3000`。

### 5. 类型检查、构建与测试

```bash
# 类型检查
cd packages/douyin-portal
pnpm type-check

# 生产构建
pnpm build:prod
# 或根目录
pnpm build:portal

# 开发环境构建
pnpm build:dev

# 单元测试
pnpm test:unit
```

### 6. 首次打开某个动态路由报 `504 Outdated Optimize Dep`？

Vite 的依赖预构建缓存可能尚未包含动态路由里自动导入的 Element Plus 样式依赖。项目已在 `vite.config.ts` 的 `optimizeDeps.include` 中预置常用 Element Plus 样式依赖；如仍遇到旧缓存，可刷新页面，或停止 Vite 后重新执行 `pnpm --filter douyin-portal dev -- --force`。

## 其他子应用

### douyin-creator（创作者平台）

- 内容创作与管理：视频上传、内容编辑、合集、素材库
- 数据分析与可视化：粉丝、视频、互动数据、数据周报
- 直播管理、收益管理、创作辅助工具

当前处于早期 UI/功能阶段，尚未完整对接后端。

### douyin-admin（管理后台）

- 系统管理：RBAC 权限、用户/角色/菜单管理、系统设置
- 数据分析、监控中心、内容审核、运营管理
- 当前处于早期 UI/功能阶段，尚未完整对接后端。

### api-docs（接口文档）

根目录提供脚本：

```bash
pnpm api-docs
pnpm build:api-docs
pnpm preview:api-docs
```

## 根目录常用脚本

```bash
# 启动子应用
pnpm portal
pnpm creator
pnpm admin
pnpm api-docs

# 构建
pnpm build:portal-dev
pnpm build:portal
pnpm build:creator
pnpm build:admin
pnpm build:api-docs

# 预览构建结果
pnpm preview:portal
pnpm preview:creator
pnpm preview:admin
pnpm preview:api-docs
```

## 项目截图

### 用户端

![用户端首页](docs/images/portal-home.png)

- 推荐视频流
- 个人中心
- 消息与通知面板

### 创作者平台

![创作者平台](docs/images/creator-dashboard.png)

- 数据分析面板
- 视频管理页面
- 直播管理

## 开发约定

1. 提交信息使用英文 Conventional Commits 格式，例如：
   - `feat(douyin-portal): ...`
   - `fix(douyin-portal): ...`
   - `docs(api-docs): ...`
2. 前端依赖升级先更新 `package.json`，不要在仓库中直接提交 `node_modules`。
3. `douyin-portal` 组件和交互优先对齐抖音网页版的真实结构与样式。
4. 修改 Vite 配置或依赖后，检查动态路由能否正常加载，避免懒加载模块出现 504 缓存问题。

## 常见问题

### 1. pnpm 安装依赖失败

```bash
pnpm store prune
pnpm install
```

### 2. 端口被占用

```bash
# Windows
netstat -ano | findstr :3000
taskkill /PID <PID> /F

# Linux / macOS
lsof -i :3000
kill <PID>
```

### 3. 页面接口请求失败

- 确认 `douyin-api` 已启动并监听 `VITE_BASE_URL` 指定端口。
- 检查 `.env.staging` / `.env.dev` 的 `VITE_BASE_URL`。
- 部分接口依赖登录态 Cookie，需要先在页面上完成登录。

### 4. Vite 动态导入报错或页面白屏

- 确认 Node.js 版本满足 Vite 8 要求。
- 确认 `vite.config.ts` 中 `optimizeDeps.include` 未被误删。
- 清理 Vite 缓存后重启开发服务器：

```bash
rm -rf packages/douyin-portal/node_modules/.vite
pnpm portal
```

## 贡献指南

1. Fork 本仓库
2. 创建特性分支：`git checkout -b feature/amazing-feature`
3. 提交修改：`git commit -m 'feat(douyin-portal): add amazing feature'`
4. 推送到分支：`git push origin feature/amazing-feature`
5. 发起 Pull Request

## 许可证

MIT