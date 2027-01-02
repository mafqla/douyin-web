# Douyin Web

抖音网页版复刻项目，使用 pnpm monorepo 管理。重点维护的用户端 `douyin-portal` 基于 Vue 3、TypeScript 与 Vite，播放器基于 xgplayer，后端接口由独立仓库 [douyin-api](https://github.com/mafqla/douyin-api) 提供。

[![douyin-portal 功能演示](docs/images/portal-demo-poster.png)](docs/videos/douyin-portal-demo.mp4)

## 功能特性

- 内容频道：推荐、精选、AI 抖音、关注、朋友、热点、频道、直播、放映厅、短剧、小游戏
- 视频播放：清晰度切换、倍速、自动连播、清屏、迷你窗口、章节、弹幕与直播预览
- 视频详情：点赞、评论、表情、作者合集、相关推荐与侧栏
- 其他：搜索、个人主页、登录弹窗、深浅色主题、全局快捷键

## 仓库结构

| 目录 | 说明 |
| --- | --- |
| `packages/douyin-portal` | 用户端 Web 应用（重点维护） |
| `packages/douyin-creator` | 创作者平台（早期阶段） |
| `packages/douyin-admin` | 管理后台（早期阶段） |
| `packages/api-docs` | 接口文档站 |
| `docs` | 项目截图与演示视频 |

```text
.
├── packages/
│   ├── douyin-portal/
│   ├── douyin-creator/
│   ├── douyin-admin/
│   └── api-docs/
├── docs/
│   ├── images/
│   └── videos/
├── package.json
└── pnpm-workspace.yaml
```

## 快速开始

环境要求：Node.js 20+、pnpm，以及已启动的后端服务 [douyin-api](https://github.com/mafqla/douyin-api)（默认 `http://localhost:3010`）。

```bash
pnpm install
pnpm portal
```

启动后访问 `http://localhost:3000`。用户端开发模式通过 Vite 将 `/api` 代理至 `VITE_API_PROXY_TARGET`（默认 `http://127.0.0.1:3010`）。

## 常用脚本

| 命令 | 说明 |
| --- | --- |
| `pnpm portal` | 启动用户端开发服务 |
| `pnpm creator` | 启动创作者平台开发服务 |
| `pnpm admin` | 启动管理后台开发服务 |
| `pnpm api-docs` | 启动接口文档站 |
| `pnpm build:portal` | 构建用户端生产版本 |
| `pnpm build:creator` | 构建创作者平台 |
| `pnpm build:admin` | 构建管理后台 |
| `pnpm build:api-docs` | 构建接口文档站 |
| `pnpm preview:portal` | 预览用户端构建产物 |

## 文档

- [使用与部署指南](docs/USAGE.md)
- [功能更新日志](CHANGELOG.md)
- [douyin-portal 使用与开发说明](packages/douyin-portal/README.md)
- [功能演示视频](docs/videos/douyin-portal-demo.mp4)

## 部署与发布

- Docker：`bash scripts/docker-build.sh latest`，构建后可参照 [使用与部署指南](docs/USAGE.md) 运行容器并配置 `API_UPSTREAM`。
- GitHub Release：推送 `v*` 标签（如 `v1.0.0`）会触发 `.github/workflows/release.yml` 自动构建并上传版本包。

## 说明

- 本项目仅用于学习与交流，不得用于商业用途。
- 页面样式与内容版权归原平台及原作者所有。
- 部分写操作依赖后端接口与当前登录态。

## License

本项目采用 [MIT + No Capture License (MITNC-1.1)](https://github.com/the-shop/mitnc)，基于 MIT 宽松条款，但禁止 Anthropic、Claude 及其关联方等 Excluded Party 使用、抓取、训练或分发本项目代码及衍生内容。该许可属于 source-available，并非 OSI 开源许可；完整条款见 [LICENSE](LICENSE)。
