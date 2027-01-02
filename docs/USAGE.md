# 使用与部署指南

本文档说明如何本地运行、构建、使用 Docker 部署以及发布版本包。项目整体介绍见 [根目录 README](../README.md)，功能更新见 [CHANGELOG](../CHANGELOG.md)。

## 1. 环境要求

- Node.js 20+，推荐 Node.js 22
- pnpm 10+（仓库使用 pnpm workspace，推荐 `10.28.2`）
- 后端服务 [douyin-api](https://github.com/mafqla/douyin-api)，默认地址 `http://localhost:3010`
- 可选：Docker 24+（构建和运行容器镜像）
- 浏览器推荐最新版 Edge / Chrome（选择保存文件夹、录播等功能需要 Chromium 内核）

## 2. 本地开发

在仓库根目录执行：

```bash
pnpm install
```

启动后端 `douyin-api`（默认监听 `3010`），然后启动用户端：

```bash
pnpm portal
```

访问 `http://localhost:3000`。开发模式使用 `packages/douyin-portal/.env.staging`，Vite 会把 `/api` 代理到 `VITE_API_PROXY_TARGET`（默认 `http://127.0.0.1:3010`）。

### 环境变量

配置文件位于 `packages/douyin-portal/`：

| 文件 | 用途 |
| --- | --- |
| `.env.dev` | 开发环境配置 |
| `.env.staging` | 本地开发默认配置（`pnpm dev`） |
| `.env.prod` | 生产构建配置（`pnpm build:portal`） |

常用变量：

| 变量 | 说明 | 默认值 |
| --- | --- | --- |
| `VITE_BASE_URL` | axios 请求基地址与媒体代理基地址 | 开发 `/api`，生产 `/` |
| `VITE_BASE_API` | 接口前缀配置 | `/api` |
| `VITE_API_PROXY_TARGET` | 开发模式 `/api` 代理目标 | `http://127.0.0.1:3010` |
| `VITE_TIME_OUT` | 请求超时时间（毫秒） | `5000` |
| `VITE_WS_URL` | 可选，消息推送 WebSocket 地址（默认当前域名 `/ws/push`） | 空 |

## 3. 生产构建与静态部署

```bash
pnpm build:portal
```

构建产物位于 `packages/douyin-portal/dist`。

部署到静态托管服务（例如 Vercel、Nginx、对象存储）时需要注意：

- SPA 路由需要回退到 `/index.html`，仓库中的 `packages/douyin-portal/vercel.json` 已配置 Vercel 回退规则。
- 生产环境前端请求后端接口默认使用同源反向代理；如果前端与后端不在同一域名，请通过环境变量配置正确的 `VITE_BASE_URL`，并确认后端允许跨域及携带登录 Cookie。
- 使用选择文件夹、录播等功能时，页面需要在 `localhost` 或 HTTPS 安全上下文中运行。

## 4. Docker 镜像

仓库提供 `Dockerfile`、Nginx 配置模板和构建脚本，镜像内使用 Nginx 托管静态页面并反向代理接口。

### 构建镜像

Linux / macOS / Git Bash：

```bash
bash scripts/docker-build.sh latest
# 或指定镜像名、标签
IMAGE=ghcr.io/mafqla/douyin-web bash scripts/docker-build.sh v1.0.0
```

Windows PowerShell 也可以直接执行：

```powershell
docker build -t douyin-portal:latest .
```

可选环境变量 / 构建参数：

| 参数 | 说明 | 默认值 |
| --- | --- | --- |
| `IMAGE` | 镜像名 | `douyin-portal` |
| `PLATFORM` | 目标平台，例如 `linux/amd64`、`linux/arm64` | 当前平台 |
| `VITE_BASE_URL` | 前端构建时注入的请求基地址 | `/` |
| `VITE_BASE_API` | 前端构建时注入的接口前缀 | `/api` |

### 运行容器

```bash
docker run -d \
  --name douyin-portal \
  -p 8080:80 \
  -e API_UPSTREAM=http://host.docker.internal:3010 \
  --add-host=host.docker.internal:host-gateway \
  douyin-portal:latest
```

访问 `http://localhost:8080`。

说明：

- `API_UPSTREAM` 是容器内 Nginx 转发后端接口的上游地址，不要在末尾加 `/`。
- 容器内 Nginx 会把 `/api/`（去掉 `/api` 前缀）、`/aweme/` 和 `/ws/` 转发到 `API_UPSTREAM`，并开启 SPA 路由回退。
- 如果后端运行在同一个 Docker 网络中，可直接填写后端容器名，例如 `API_UPSTREAM=http://douyin-api:3010`。
- 修改 `API_UPSTREAM` 后重新创建容器即可生效，无需重新构建镜像。

## 5. 发布版本包

仓库已配置 GitHub Actions 发布流程：推送 `v*` 标签时自动构建 `douyin-portal`、执行类型检查，并将生产构建产物打包为 `.tar.gz` 和 `.zip` 上传到 GitHub Release。

```bash
git tag v1.0.0
git push origin v1.0.0
```

工作流文件：`.github/workflows/release.yml`。

本地也可以生成发布包：

```bash
bash scripts/package-release.sh v1.0.0
```

脚本会先执行 `pnpm build:portal`，再打包到 `release/`；如果已经手动构建过，可设置 `SKIP_BUILD=1` 跳过构建。

生成的文件位于 `release/`，包含：

- `douyin-portal-v1.0.0.tar.gz`
- `douyin-portal-v1.0.0.zip`
- `SHA256SUMS.txt`

发布包为纯静态构建产物，解压后交给 Nginx 或其他静态服务器托管即可；同时仍需部署后端 `douyin-api`，并按第 3 节配置接口反代和 SPA 回退。

## 6. 功能使用说明

### 登录

- 登录弹窗、二维码登录与账号信息依赖后端 `douyin-api` 返回的登录态。
- 如果后端未启动或登录态失效，页面会展示错误页或提示重新登录。

### 视频播放与下载

- 播放器支持清晰度切换、倍速、自动连播、迷你窗口、章节、弹幕、网页全屏与全屏。
- 单视频下载：在分享/下载面板选择清晰度后，可直接下载到浏览器默认下载目录，或选择保存文件夹。
- 批量下载：在“我的喜欢”、收藏、收藏夹中选择批量下载后，弹窗会自动分页加载全部作品，并显示加载进度。
- 批量下载会跳过目标文件夹中已存在同名文件；下载过程中右上角显示任务进度，网络中断会从已下载位置自动续传。
- 使用“选择文件夹”需要 Chromium 内核浏览器，且页面运行在 `localhost` 或 HTTPS 下；非安全上下文会提示改用 `http://localhost` 访问或通过 HTTPS 部署。

### 直播与录播

- 直播首页、分类页和悬浮预览支持预览直播流；进入直播间可切换清晰度、线路、发送弹幕、查看观众榜。
- 离开直播间页面或页面切到后台后，播放器会停止拉流并暂停轮询；正在录播时切换后台会保留直播流，停止录播后自动停止。
- 直播间“录播”支持选择原画、1080P、720P、480P；录制过程中可暂停/继续，结束后自动保存到本地浏览器存储并下载一份到默认下载目录，可在“录播与回放”面板回放、再次下载或删除。
- 录播文件保存在当前浏览器本地（IndexedDB），清理浏览器数据或更换浏览器会丢失录播列表。

### AI 抖音与主题设置

- AI 页面支持切换服务商，API Key 保存在本地浏览器中，不会上传到项目服务器。
- 播放器设置、主题等状态保存在浏览器本地存储；可通过页面设置或快捷键切换深浅色主题。

## 7. 常见问题

### 页面提示网络错误或 502

确认后端 `douyin-api` 已启动且可访问。使用 Docker 时检查容器环境变量 `API_UPSTREAM` 是否正确，以及容器内是否能访问该地址。

### 无法选择保存文件夹

确认使用最新版 Edge / Chrome，并通过 `http://localhost` 或 HTTPS 访问；也可以直接下载到浏览器默认下载目录。

### GitHub Release 没有生成

确认推送的是 `v` 开头的标签，例如 `v1.0.0`，并检查仓库 Actions 的权限是否允许创建 Release（工作流已声明 `contents: write`）。

### Docker 构建时依赖安装失败

确保使用 `pnpm-lock.yaml` 对应的依赖版本并保持网络可访问 npm registry；如果本机缓存或代理异常，可以在 Docker 构建配置中添加对应代理或镜像源。
