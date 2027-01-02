#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

VERSION="${1:-${GITHUB_REF_NAME:-}}"
if [ -z "$VERSION" ]; then
  VERSION="v$(node -p "require('./package.json').version")"
fi

if [[ "$VERSION" != v* ]]; then
  VERSION="v$VERSION"
fi

DIST_DIR="$ROOT_DIR/packages/douyin-portal/dist"
OUT_DIR="$ROOT_DIR/release"

if [ "${SKIP_BUILD:-0}" != "1" ]; then
  echo "开始构建 douyin-portal..."
  pnpm build:portal
fi

if [ ! -d "$DIST_DIR" ]; then
  echo "构建产物不存在: $DIST_DIR" >&2
  echo "请执行 pnpm build:portal，或不要设置 SKIP_BUILD=1" >&2
  exit 1
fi

rm -rf "$OUT_DIR"
mkdir -p "$OUT_DIR"

STAGE_DIR="$(mktemp -d)"
trap 'rm -rf "$STAGE_DIR"' EXIT
PACKAGE_NAME="douyin-portal-${VERSION}"
STAGE_ROOT="$STAGE_DIR/$PACKAGE_NAME"
mkdir -p "$STAGE_ROOT"

cp -R "$DIST_DIR"/. "$STAGE_ROOT"/
cp "$ROOT_DIR/README.md" "$ROOT_DIR/CHANGELOG.md" "$ROOT_DIR/LICENSE" "$STAGE_ROOT"/

tar -C "$STAGE_DIR" -czf "$OUT_DIR/${PACKAGE_NAME}.tar.gz" "$PACKAGE_NAME"

if command -v zip >/dev/null 2>&1; then
  (cd "$STAGE_DIR" && zip -qr "$OUT_DIR/${PACKAGE_NAME}.zip" "$PACKAGE_NAME")
else
  echo "未找到 zip 命令，跳过 zip 包生成" >&2
fi

(
  cd "$OUT_DIR"
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum ./* > SHA256SUMS.txt
  elif command -v shasum >/dev/null 2>&1; then
    shasum -a 256 ./* > SHA256SUMS.txt
  else
    echo "未找到 sha256sum / shasum，跳过校验文件生成" >&2
  fi
)

echo "发布包已生成: $OUT_DIR"
ls -lh "$OUT_DIR"
