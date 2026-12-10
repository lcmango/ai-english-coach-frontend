import type {NextConfig} from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import {API_BASE} from './lib/constants';

const config: NextConfig = {
  // 与 trade 保持一致，避免开发模式额外重跑 Effect。
  reactStrictMode: false,

  // 与 trade 项目相同，浏览器走同源路径，Next.js 将原路径转交后台。
  // 外部 rewrite 负责转发请求、响应及 Set-Cookie，API 业务逻辑仍在 FastAPI。
  async rewrites() {
    const backendOrigin = process.env.NEXT_PUBLIC_BACKEND_URL;
    if (!backendOrigin) throw new Error('请在 .env 或 .env.local 中配置 NEXT_PUBLIC_BACKEND_URL');
    const {origin} = new URL(backendOrigin);
    return [
      // 认证、老师与排期、试听预约分别按模块转发，具体端点由 FastAPI 路由处理。
      {source: API_BASE + '/auth/:path*', destination: origin + API_BASE + '/auth/:path*'},
      {source: API_BASE + '/tutors/:path*', destination: origin + API_BASE + '/tutors/:path*'},
      {source: API_BASE + '/tutor/me/bookings', destination: origin + API_BASE + '/tutor/me/bookings'},
      {source: API_BASE + '/tutor/me/trial-bookings', destination: origin + API_BASE + '/tutor/me/trial-bookings'},
      {source: API_BASE + '/tutor/me/trial-slots/:path*', destination: origin + API_BASE + '/tutor/me/trial-slots/:path*'},
      {source: API_BASE + '/trial-bookings/:path*', destination: origin + API_BASE + '/trial-bookings/:path*'},
      {source: API_BASE + '/lesson-credits', destination: origin + API_BASE + '/lesson-credits'},
      {source: API_BASE + '/lesson-bookings/:path*', destination: origin + API_BASE + '/lesson-bookings/:path*'},
    ];
  },
};

// 让服务端组件通过统一入口读取当前语言的文案。
export default createNextIntlPlugin('./i18n/request.ts')(config);
