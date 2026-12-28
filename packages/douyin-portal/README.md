# douyin-portal

抖音网页版复刻用户端，基于 Vue 3 + TypeScript + Vite 构建，使用 Pinia 管理状态、Vue Router 管理路由、Element Plus 提供部分基础 UI，视频播放基于 xgplayer。

项目目标是尽量对齐抖音网页版的结构、视觉样式与交互，覆盖推荐流、视频播放、搜索、评论与表情、消息通知、个人中心、用户主页、登录和深浅色主题等主要场景。

## 技术栈

- Vue 3（`<script setup>`）
- TypeScript
- Vite 8
- Vue Router 5
- Pinia + `pinia-plugin-persistedstate`
- Element Plus（按需组件 + 自动导入）
- xgplayer / xgplayer-hls / xgplayer-flv
- axios
- sass
- Vitest + jsdom

## 目录结构

```text
src/
├── api/
│   ├── apis.ts              # 接口方法封装
│   ├── request.ts           # axios 实例与拦截器
│   ├── urls.ts              # 抖音 Web 接口路径目录
│   └── tyeps/               # 请求/响应 TypeScript 类型
├── assets/
│   ├── icons/               # SVG 图标（vite-plugin-svg-icons 注册）
│   └── styles/              # 全局样式、主题变量、mixin
├── components/
│   ├── auth/                # 登录弹窗：扫码 / 验证码 / 密码
│   ├── common/              # 通用组件、输入框、表情面板、瀑布流、搜索、弹窗
│   ├── discover/            # 精选页组件
│   ├── header/              # 顶栏、消息面板、通知面板、用户弹层
│   ├── swiper/              # 视频流滑动组件
│   ├── ui/                  # 自定义按钮、popover、toast
│   ├── user/                # 用户主页、作品、喜欢、收藏、历史、稍后再看
│   ├── video-components/    # 视频操作栏、评论、视频信息、侧边栏
│   └── video-player/        # 播放器与插件
├── composables/             # 虚拟网格等组合式逻辑
├── directives/              # 自定义指令
├── hooks/                   # 主题、滚动、快捷键等 hooks
├── layout/                  # 全局布局：侧边栏、顶栏、页脚
├── router/                  # 路由定义
├── stores/                  # Pinia stores
├── utils/                   # 评论解析、HTML 净化、缓存、视频源等工具
└── views/                   # 页面视图
```

## 页面路由

| 路由 | 页面 | 说明 |
| --- | --- | --- |
| `/` | 推荐 | 推荐视频流 |
| `/discover` | 精选 | 精选页、频道与内容流 |
| `/ai` | AI 抖音 | 复用推荐流 |
| `/follow` | 关注 | 关注作者动态 |
| `/friend` | 朋友 | 朋友动态 |
| `/user/self` | 我的 | 当前用户个人主页 |
| `/live` | 直播 | 直播列表与预览 |
| `/vs` | 放映厅 | 影视/剧场内容 |
| `/drama` | 短剧 | 短剧内容 |
| `/hot` | 热点 | 热榜与热点视频 |
| `/channel/:id` | 频道 | 娱乐、知识、二次元、游戏、美食、体育、时尚、音乐 |
| `/video/:id` | 视频详情 | 视频播放、评论、相关推荐 |
| `/note/:id` | 图文详情 | 图文作品详情 |
| `/search/:keyword` | 搜索结果 | 搜索综合结果 |
| `/user/:id` | 用户主页 | 其他用户主页 |

未匹配路由由 `src/views/404.vue` 兜底。

## 功能模块

### 视频播放

- `components/video-player/base-player.vue`：基础播放器。
- `swiper-player.vue`：推荐流上下切换播放。
- `mini-player.vue`：小窗播放。
- `live-preview-player.vue`：直播预览。
- `ImageGalleryPlyer.vue`：图文轮播。

插件位于 `components/video-player/plugin/`：

- 清晰度切换
- 倍速与播放设置
- 自动连播
- 清屏 / 沉浸模式
- 迷你窗口
- 直播刷新
- 稍后再看

播放设置由 `stores/player-setting.ts` 管理，并持久化到 `localStorage`（音量、静音、清晰度、倍速、自动连播、沉浸模式）。

### 推荐、精选与分类

- 首页推荐流、视频切换播放。
- 精选页频道标签与虚拟瀑布流。
- 热点、直播、放映厅、短剧及娱乐/知识/二次元/游戏/美食/体育/时尚/音乐频道。
- 通用虚拟滚动、骨架屏与加载底部状态。

### 搜索

- 顶部搜索框支持搜索历史、热搜榜和搜索建议。
- 搜索结果页展示综合结果、视频、用户、话题/挑战等。
- 相关接口集中在 `api/apis.ts` 与 `api/urls.ts`。

### 登录与用户系统

- 登录弹窗支持扫码登录、短信验证码登录、密码登录。
- `stores/user.ts` 管理用户信息、登录态和退出登录。
- 个人主页 `/user/self`：
  - 作品 / 合集 / 私密作品
  - 喜欢
  - 收藏（收藏夹、视频、合集、音乐）
  - 观看记录（视频、直播、放映厅）
  - 稍后再看
  - 批量管理
  - 编辑资料
- 其他用户主页 `/user/:id`、关注/粉丝列表、访客记录。

### 评论与表情

- 评论组件：评论列表、回复、展开、评论标签、@ 用户。
- 评论输入框：`components/common/dy-input/index.vue`。
- 评论区表情面板：`emoji-box.vue`，对齐抖音网页版评论区样式，支持默认表情、GIF/热门贴纸、喜爱/收藏表情和搜索。
- 消息表情面板：`message-emoji-box.vue`，支持表情、常用、喜爱、GIF 分类。
- 表情接口：
  - `/aweme/v1/web/emoji/list/`
  - `/aweme/v1/web/im/resources/emoticon/trending`
  - `/aweme/v1/web/im/resource/list/aggregation`
  - `/aweme/v1/web/im/resource/emoticon/search`
- 评论文本解析与安全净化：`utils/commentParser.ts`、`utils/html.ts`。

### 消息与通知

- 顶栏消息入口点击后在视频区域右侧展开消息面板。
- 支持会话列表、会话搜索、消息历史、发送消息、发起群聊、联系人选择。
- 互动消息通知面板：全部消息、粉丝、@我的、评论、赞、弹幕等分组。
- 未读数请求做了防重复轮询处理，避免反复请求 `/aweme/v1/web/notice/count/`。

相关文件：

- `components/header/message-box/`
- `components/header/notification-box/`
- `stores/notice.ts`

### 主题与快捷键

- 亮色 / 暗色主题，持久化到 `localStorage`，通过 `html[dark="true"]` 切换主题样式。
- 全局快捷键及快捷键说明弹窗。

## 状态管理

| Store | 说明 |
| --- | --- |
| `user.ts` | 用户信息、登录态、退出登录 |
| `videos.ts` | 视频数据 |
| `current-video.ts` | 当前视频 |
| `videos-control.ts` | 播放控制状态 |
| `video-interaction.ts` | 视频互动状态 |
| `comment.ts` | 评论状态 |
| `notice.ts` | 通知与未读数 |
| `discover.ts` | 精选页状态 |
| `player-setting.ts` | 播放器设置 |
| `setting.ts` | 全局设置（主题等） |
| `sidebar.ts` | 侧边栏状态 |

## 接口层

`src/api/request.ts` 使用 axios：

- `baseURL` 来自 `VITE_BASE_URL`
- 默认携带 `withCredentials`
- POST 普通对象自动序列化为 `application/x-www-form-urlencoded`
- 响应统一返回 `response.data`，并对常用列表字段补默认值

开发代理配置位于 `vite.config.ts`：

- `/api` -> `VITE_BASE_URL`（默认 `http://localhost:3010`）
- `/douyin` -> `https://www.douyin.com`

后端服务请参考 [douyin-api](https://github.com/mafqla/douyin-api)。

## 环境变量

`packages/douyin-portal` 提供：

| 文件 | 用途 |
| --- | --- |
| `.env.staging` | 开发默认环境（`VITE_BASE_URL=http://localhost:3010`） |
| `.env.dev` | 开发/联调环境 |
| `.env.prod` | 生产环境 |

常用变量：

```bash
VITE_BASE_API='/api'
VITE_BASE_URL='http://localhost:3010'
VITE_TIME_OUT=5000
```

## 本地运行

### 环境要求

- Node.js `^20.19.0 || >=22.12.0`
- pnpm（workspace / lockfile v9）
- 已启动的 `douyin-api` 后端

### 安装与启动

```bash
# 仓库根目录
pnpm install

# 启动用户端
pnpm portal

# 或
cd packages/douyin-portal
pnpm dev
```

默认访问地址：`http://127.0.0.1:3000`。

### 脚本

```bash
pnpm dev          # 启动 Vite 开发服务器（staging 模式）
pnpm build:dev    # 开发环境构建
pnpm build:prod   # 生产环境构建
pnpm preview      # 预览构建结果
pnpm type-check   # vue-tsc 类型检查
pnpm lint         # ESLint 自动修复
pnpm format       # Prettier 格式化
pnpm test:unit    # Vitest 单元测试
```

## Vite 配置说明

`vite.config.ts` 包含：

- Vue 插件
- Element Plus 按需样式与自动导入
- `unplugin-auto-import`
- `unplugin-vue-components`
- `vite-plugin-svg-icons`（`src/assets/icons`）
- `@` 指向 `src`
- SCSS 全局注入 `mixin.scss` 和 `variables.scss`
- 生产构建分包：Vue 核心、Element Plus、工具库、xgplayer 等
- `optimizeDeps.include`：预先纳入项目用到的 Element Plus 样式依赖

> 动态路由首次打开时报 `504 Outdated Optimize Dep` 或 `Failed to fetch dynamically imported module`，通常是 Vite 预构建缓存未包含按需注入的 Element Plus 样式依赖导致。若已包含仍出现旧缓存，可刷新页面，或清理缓存后重启：
>
> ```bash
> rm -rf node_modules/.vite
> pnpm dev
> ```

## 开发注意

1. 组件和交互优先参考抖音网页版的真实结构和样式。
2. 修改接口路径时同步更新 `api/urls.ts`、`api/apis.ts` 和类型定义。
3. 评论、消息等富文本/HTML 内容必须经过净化，避免 XSS。
4. 提交信息使用英文 Conventional Commits，例如 `feat(douyin-portal): ...`、`fix(douyin-portal): ...`。
5. 升级依赖时先修改 `package.json`，不要提交 `node_modules`。