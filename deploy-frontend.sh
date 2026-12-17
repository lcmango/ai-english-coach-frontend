#!/usr/bin/env bash
# Ubuntu 上将本脚本与镜像包放在同一目录，默认执行完整部署。
set -Eeuo pipefail
cd "$(dirname "$0")"
name=popcorn-frontend
network=popcorn-web
image=$name:latest
archive=$name.tar
backup=$name-previous
action=${1:-deploy}
SECONDS=0
phase=初始化
since=0
rollback=0
old_id=''
running=false
candidate=''

log() { printf '[%s] %s\n' "$(date '+%F %T')" "$*"; }
begin() { phase=$1; since=$SECONDS; log "开始：$phase"; }
done_phase() { log "成功：${phase}（耗时 $((SECONDS-since)) 秒）"; }
step() {
  begin "$1"
  shift
  "$@"
  done_phase
}
exists() { docker container inspect "$1" >/dev/null 2>&1; }

check_env() {
  local key
  for key in TEXTBOOK_API_BASE_URL TEXTBOOK_API_KEY; do
    if ! grep -Eq "^${key}=[^[:space:]]+" frontend.env; then
      log "请在脚本同目录的 frontend.env 配置 $key"
      return 1
    fi
  done
}

# 仅清理本次创建的容器。旧容器保留原先的端口、环境和镜像引用。
restore() {
  if [[ -n "$candidate" ]]; then docker rm -f "$candidate" || return 1; fi
  if [[ -n "$old_id" ]]; then
    if exists "$backup"; then docker rename "$old_id" "$name" || return 1; fi
    if [[ "$running" == true ]]; then docker start "$old_id" || return 1; fi
  fi
}
finish() {
  local code=$?
  trap - EXIT INT TERM
  if (( code != 0 )); then
    log "失败：${phase}（耗时 $((SECONDS-since)) 秒）"
    if (( rollback )); then
      begin "回滚到部署前的容器状态"
      if restore; then done_phase; else
        log "回滚失败（耗时 $((SECONDS-since)) 秒），请检查 $name 和 $backup"
      fi
    fi
    log "命令 $action 失败，总耗时 $SECONDS 秒"
  else
    log "命令 $action 成功，总耗时 $SECONDS 秒"
  fi
}
trap finish EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

load_image() {
  [[ -s "$archive" ]] || { log "镜像包不存在或为空：$archive"; return 1; }
  local result
  result=$(docker load -i "$archive")
  log "$result"
  # 防止误用本机遗留的同名旧镜像。
  grep -Fxq -e "Loaded image: $image" -e "Loaded image: docker.io/library/$image" <<< "$result"
  [[ $(docker image inspect -f '{{.Os}}/{{.Architecture}}' "$image") == linux/amd64 ]]
}

wait_healthy() {
  local state deadline=$((SECONDS+90))
  while (( SECONDS < deadline )); do
    state=$(docker inspect -f '{{.State.Status}}/{{if .State.Health}}{{.State.Health.Status}}{{end}}' "$1")
    case "$state" in
      running/healthy) return 0 ;;
      running/starting) sleep 2 ;;
      *) log "容器状态异常：$state"; break ;;
    esac
  done
  docker logs --tail 40 "$1" || true
  return 1
}

create_frontend() {
  # 两端独立部署，共用 Docker DNS。并发创建时再检查一次网络是否就绪。
  if ! docker network inspect "$network" >/dev/null 2>&1; then
    docker network create "$network" >/dev/null || docker network inspect "$network" >/dev/null
  fi
  # 先记录容器 ID，端口冲突导致启动失败时仍可精确清理。
  candidate=$(docker create --name "$name" --env-file frontend.env --restart unless-stopped --network "$network" -p 127.0.0.1:3000:3000 "$image")
  docker start "$candidate"
}

deploy() {
  begin "检查部署环境"
  check_env
  if exists "$backup"; then
    log "上次部署遗留 ${backup}，请先检查，避免覆盖可恢复的容器"
    return 1
  fi
  done_phase
  step 加载并核对镜像 load_image
  if exists "$name"; then
    begin "保留旧容器并释放 80 端口"
    old_id=$(docker inspect -f '{{.Id}}' "$name")
    running=$(docker inspect -f '{{.State.Running}}' "$old_id")
    rollback=1
    if [[ "$running" == true ]]; then docker stop "$old_id"; fi
    docker rename "$old_id" "$backup"
    done_phase
  fi
  rollback=1
  step 创建并启动新容器 create_frontend
  step 检查中文首页 wait_healthy "$candidate"
  # 新服务已可用，清理旧容器失败时仍保留新服务。
  rollback=0
  if [[ -n "$old_id" ]]; then step 删除旧容器 docker rm "$old_id"; fi
  log "前端已就绪：https://popcornai.im"
}

usage() {
  cat <<'HELP'
用法：sudo bash deploy-frontend.sh [命令]
新建容器需要同目录的 frontend.env，包含 TEXTBOOK_API_BASE_URL 和 TEXTBOOK_API_KEY，修改后执行 deploy。
  deploy   完整部署（默认），健康检查失败自动恢复原容器
  load     仅加载并核对镜像
  start    启动已有容器，不存在时从最新镜像创建
  stop     停止容器
  restart  重启已有容器，更新版本请使用 deploy
  rm       停止并删除前端容器
  rmi      删除前端 latest 镜像标签
  logs     显示最近 100 行日志并持续跟踪，Ctrl+C 退出
  status   查看容器、端口和健康状态
  help     查看帮助
HELP
}

case "$action" in
  help|-h|--help) step 查看帮助 usage; exit 0 ;;
  status|logs) ;;
  deploy|load|start|stop|restart|rm|rmi)
    # 互斥执行变更，避免两个部署同时操作前端容器。
    begin 获取部署锁
    exec 9>/run/lock/popcorn-frontend.lock
    flock -n 9 || { log "已有前端操作正在执行"; exit 1; }
    done_phase ;;
  *) usage; exit 2 ;;
esac
case "$action" in
  deploy) deploy ;;
  load) step 加载并核对镜像 load_image ;;
  start)
    if exists "$name"; then step 启动容器 docker start "$name"
    else
      check_env
      step 创建并启动容器 create_frontend
    fi ;;
  stop) step 停止容器 docker stop "$name" ;;
  restart) step 重启容器 docker restart "$name" ;;
  rm) step 删除容器 docker rm -f "$name" ;;
  rmi) step 删除镜像 docker rmi "$image" ;;
  logs) step 查看日志 docker logs --tail 100 -f "$name" ;;
  status) step 查看状态 docker ps -a --filter "name=^/$name$" ;;
esac
