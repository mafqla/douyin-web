#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

IMAGE="${IMAGE:-douyin-portal}"
TAG="${1:-${TAG:-latest}}"
PLATFORM="${PLATFORM:-}"

if ! command -v docker >/dev/null 2>&1; then
  echo "未找到 docker 命令，请先安装 Docker Desktop 或 Docker Engine。" >&2
  exit 1
fi

CMD=(docker build -f "$ROOT_DIR/Dockerfile" -t "${IMAGE}:${TAG}")

if [ -n "$PLATFORM" ]; then
  CMD+=(--platform "$PLATFORM")
fi

if [ -n "${VITE_BASE_URL:-}" ]; then
  CMD+=(--build-arg "VITE_BASE_URL=${VITE_BASE_URL}")
fi

if [ -n "${VITE_BASE_API:-}" ]; then
  CMD+=(--build-arg "VITE_BASE_API=${VITE_BASE_API}")
fi

CMD+=("$ROOT_DIR")

echo "开始构建 Docker 镜像: ${IMAGE}:${TAG}"
"${CMD[@]}"
echo "构建完成: ${IMAGE}:${TAG}"
