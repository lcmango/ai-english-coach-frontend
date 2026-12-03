# Popcorn

双语英语学习首页。使用 Node.js 22.13 或更高版本及 pnpm 11。

```sh
nvm use
corepack enable
pnpm install
pnpm dev
```

访问 http://localhost:3000。根路径默认进入 `/zh`，英文页面为 `/en`。点击「预约免费试听」进入 `/zh/trial` 或 `/en/trial`。

```sh
pnpm typecheck
pnpm build
pnpm start
```

正式部署前设置 `SITE_URL` 为正式站点地址，再运行构建。该地址用于 canonical、hreflang、Open Graph、结构化数据及站点地图。本地预览默认禁止索引。

教材生成使用本地示例。首屏使用静态地形图，师资卡使用有标注的生成示意肖像。地形图、教材封面与肖像素材存放在 `public/images`，页面中保留了背景和人像的替换位置。

试听顾问使用本地规则推荐示例老师。课堂示例支持设备朗读，日历按本地时区显示示例时段。确认后，回执保存在当前浏览器会话，可复制到微信；正式课位、会议链接及微信推送需要接入相应服务。
