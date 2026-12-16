#!/usr/bin/env bash
set -Eeuo pipefail
cd "$(dirname "$0")"
image=popcorn-frontend:latest
archive=popcorn-frontend.tar
tmp=''
SECONDS=0
log() { printf '[%s] %s（已用 %ds）\n' "$(date '+%F %T')" "$*" "$SECONDS"; }
cleanup() {
  local code=$?
  if [[ -n "$tmp" ]]; then rm -f -- "$tmp"; fi
  if (( code != 0 )); then log "构建失败，原有包保持不变"; fi
}
trap cleanup EXIT

# 将跨平台构建结果载入本地 Docker，供 save 导出。
log "开始构建 ${image}（linux/amd64）"
docker buildx build --platform linux/amd64 --load -t "$image" .
log "镜像构建成功，开始导出"
# 在目标目录创建临时文件，同一文件系统内重命名可原子替换旧包。
tmp=$(mktemp "./$archive.XXXXXX")
docker save -o "$tmp" "$image"
[[ -s "$tmp" ]]
mv -f "$tmp" "$archive"
tmp=''
log "导出成功：$PWD/$archive"
