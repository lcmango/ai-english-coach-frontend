# 构建与运行使用相同的 Node 和 Debian 版本，确保原生依赖兼容。
# 固定已验证的镜像摘要，缓存命中时无需向 Docker Hub 查询浮动标签。升级 Node 时同步更新摘要。
FROM node:22-bookworm-slim@sha256:bb1bfa8eeb0ecbb463fc52f1b689d147b73f53cc57ab6cf0d22eb27504e27070 AS base
WORKDIR /app
# Next.js 构建时固化代理地址，服务端运行时也需要相同配置。
ENV NEXT_TELEMETRY_DISABLED=1 \
    NEXT_PUBLIC_BACKEND_URL=http://popcorn-backend:8000 \
    NEXT_PUBLIC_SITE_URL=https://popcornai.im

FROM base AS builder
# 先安装锁文件指定的依赖，源码变化时复用依赖层。
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN npm install -g pnpm@11.25.0 && pnpm install --frozen-lockfile
COPY . .
RUN DOCKER_BUILD=1 pnpm build

FROM base AS runner
# 只复制独立服务及静态资源，使用非特权用户运行。
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public
USER node
# 宿主机 Nginx 负责 HTTPS，只在回环地址发布前端端口。
EXPOSE 3000
# 直接检查中文首页，避开根路径重定向。
HEALTHCHECK --interval=10s --timeout=5s --start-period=15s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/zh',{redirect:'manual'}).then(r=>process.exit(r.status===200?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "server.js"]
