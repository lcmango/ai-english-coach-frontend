# Popcorn

双语英语学习首页。使用 Node.js 22.13 或更高版本及 pnpm 11。

```sh
nvm use
corepack enable
pnpm install
cp -n .env.example .env.local
pnpm dev
```

访问 http://localhost:3000。根路径默认进入 `/zh`，英文页面为 `/en`。点击「预约免费试听」进入 `/zh/trial` 或 `/en/trial`。

```sh
pnpm typecheck
pnpm build
pnpm start
```

正式部署前设置 `NEXT_PUBLIC_SITE_URL` 为正式站点地址，再运行构建。该地址用于 canonical、hreflang、Open Graph、结构化数据及站点地图。本地预览默认禁止索引。

教材生成使用本地示例。首屏使用静态地形图，师资卡通过老师列表接口展示已上架老师及其公开头像。地形图、教材封面与肖像素材存放在 `public/images`，页面中保留了背景和人像的替换位置。

试听页通过同源代理读取已上架老师和可约时段，按浏览器时区显示。访客先和顾问聊学习需求并选择老师，再进入独立预约步骤，通过快捷时段或月历选时间。确认时需要登录，登录后会保留已选择的时段。预约成功后可在「我的预约」查询后端回执及上课链接。联调需要先在后端执行数据库迁移并录入老师和时段。

## 学员账号联调

在首页点击「学员账号」，或打开 `/zh/account`、`/en/account`。前端通过同源 `/api/v1/auth` 代理访问 FastAPI。本地在 `.env` 或 `.env.local` 配置后台地址 `NEXT_PUBLIC_BACKEND_URL`，例如 `http://127.0.0.1:8000`。两个文件都存在时，`.env.local` 中的同名变量优先。生产环境在构建前配置后台地址，并在运行时使用相同值。纯 HTTP 本地联调在后端配置 `AUTH_COOKIE_SECURE=false`。部署时通过 HTTPS 使用默认安全 Cookie。

API 路径在 `next.config.ts` 集中列出并通过 `rewrites` 转发。`proxy.ts` 在转发前校验写请求的来源，认证和预约接口继续使用 HttpOnly Cookie。

`NEXT_PUBLIC_` 用于可公开的配置。Token、数据库密码和服务端密钥应放在所属服务的环境配置里，变量名不要加该前缀。只提交不含密钥的 `.env.example`。
