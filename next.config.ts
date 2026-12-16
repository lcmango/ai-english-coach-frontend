import type {NextConfig} from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import {API_BASE} from './lib/constants';

const config: NextConfig = {
  // Docker 仅打包生产运行所需依赖，保留本地 next start 的默认行为。
  ...(process.env.DOCKER_BUILD === '1' ? {output: 'standalone' as const} : {}),
  // 与 trade 保持一致，避免开发模式额外重跑 Effect。
  reactStrictMode: false,

  // 与 trade 项目相同，浏览器走同源路径，Next.js 将原路径转交后台。
  // 外部 rewrite 负责转发请求、响应及 Set-Cookie，API 业务逻辑仍在 FastAPI。
  async rewrites() {
    const backendOrigin = process.env.NEXT_PUBLIC_BACKEND_URL;
    if (!backendOrigin) throw new Error('请在 .env 或 .env.local 中配置 NEXT_PUBLIC_BACKEND_URL');
    const {origin} = new URL(backendOrigin);
    // 只代理版本化 API，保留前端自己的 /api/textbook 等路由。
    // Swagger 会从同源根路径加载 OpenAPI 定义，OAuth 回调位于 /docs 下。
    return [API_BASE + '/:path*', '/docs/:path*', '/openapi.json', '/health'].map(source => ({
      source,
      destination: origin + source,
    }));
  },
};

// 让服务端组件通过统一入口读取当前语言的文案。
export default createNextIntlPlugin('./i18n/request.ts')(config);
