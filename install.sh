#!/usr/bin/env bash
# NexoTerm macOS 一键安装 / 升级脚本
# 自动拉取最新 GitHub Release DMG、安装至 Applications 并清除 macOS 下载隔离标记 (Gatekeeper quarantine)

set -euo pipefail

REPO="kiorffen/nexoterm"
APP_NAME="NexoTerm.app"

if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "❌ 当前脚本仅支持 macOS。请前往 https://github.com/${REPO}/releases 下载对应平台版本。"
  exit 1
fi

ARCH="$(uname -m)"
if [[ "$ARCH" != "arm64" ]]; then
  echo "⚠️  检测到当前芯片架构为 ${ARCH}，目前预编译包主要面向 Apple Silicon (arm64)。"
fi

TMP_DIR="$(mktemp -d)"
MOUNT_POINT="${TMP_DIR}/mnt"
mkdir -p "$MOUNT_POINT"

cleanup() {
  if mount | grep -q "$MOUNT_POINT" 2>/dev/null; then
    hdiutil detach "$MOUNT_POINT" -quiet -force >/dev/null 2>&1 || true
  fi
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

echo "🔍 正在获取 ${REPO} 最新版本..."
RELEASE_JSON="$(curl -fsSL "https://api.github.com/repos/${REPO}/releases/latest")"
DMG_URL="$(printf '%s' "$RELEASE_JSON" | grep -oE "https://github\.com/${REPO}/releases/download/[^\"]+\.dmg" | head -n 1 || true)"
TAG_NAME="$(printf '%s' "$RELEASE_JSON" | grep -oE '"tag_name"[[:space:]]*:[[:space:]]*"[^"]+"' | head -n 1 | sed -E 's/.*"([^"]+)"$/\1/' || true)"

if [[ -z "$DMG_URL" ]]; then
  echo "❌ 未能解析到最新 DMG 下载地址，请手动访问：https://github.com/${REPO}/releases"
  exit 1
fi

DMG_FILE="${TMP_DIR}/NexoTerm.dmg"
echo "⬇️  正在下载 NexoTerm ${TAG_NAME:-latest}..."
curl -fL --progress-bar "$DMG_URL" -o "$DMG_FILE"

echo "📦 正在挂载安装包..."
hdiutil attach "$DMG_FILE" -nobrowse -quiet -mountpoint "$MOUNT_POINT"

if [[ ! -d "${MOUNT_POINT}/${APP_NAME}" ]]; then
  echo "❌ 挂载镜像中未找到 ${APP_NAME}"
  exit 1
fi

TARGET_DIR="/Applications"
if [[ ! -w "$TARGET_DIR" ]]; then
  TARGET_DIR="${HOME}/Applications"
  mkdir -p "$TARGET_DIR"
fi
TARGET_APP="${TARGET_DIR}/${APP_NAME}"

# 如正在运行旧版 NexoTerm，温和提示但不强制杀死用户当前会话
echo "🚀 正在安装到 ${TARGET_APP}..."
rm -rf "$TARGET_APP"
cp -R "${MOUNT_POINT}/${APP_NAME}" "$TARGET_APP"

echo "🔓 正在移除 macOS 网络下载隔离属性 (com.apple.quarantine)..."
xattr -cr "$TARGET_APP"

echo ""
echo "✅ NexoTerm ${TAG_NAME:-} 已成功安装至 ${TARGET_APP}！"
echo "   现在可以直接从「应用程序 / 聚焦搜索」打开，不会再弹出“已损坏”提示。"
echo "   也可以直接运行：open -a NexoTerm"
