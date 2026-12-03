import {type NextRequest, NextResponse} from 'next/server';
import createMiddleware from 'next-intl/middleware';
import {API_BASE} from './lib/constants';
import {routing} from './i18n/routing';

const localeMiddleware = createMiddleware(routing);

// 站点代理先检查写请求确实来自当前站点，再适配 FastAPI 对上游同源的校验。
function protectApiOrigin(request: NextRequest) {
  const origin = request.headers.get('origin');
  if (!origin || ['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return NextResponse.next();

  const host = request.headers.get('host');
  const siteOrigin = host ? request.nextUrl.protocol + '//' + host : request.nextUrl.origin;
  if (origin !== siteOrigin) {
    return NextResponse.json({detail: 'Cross-origin API requests are not allowed'}, {
      status: 403, headers: {'Cache-Control': 'no-store'},
    });
  }

  // Next rewrite 会将 Host 改成后台地址。同步协议，供信任本机代理的 FastAPI 正确构造 base_url。
  const backendOrigin = process.env.NEXT_PUBLIC_BACKEND_URL;
  if (!backendOrigin) {
    return NextResponse.json({detail: 'API service is not configured'}, {
      status: 503, headers: {'Cache-Control': 'no-store'},
    });
  }
  const backend = new URL(backendOrigin);
  const headers = new Headers(request.headers);
  headers.set('origin', backend.origin);
  headers.set('x-forwarded-proto', backend.protocol.slice(0, -1));
  return NextResponse.next({request: {headers}});
}

export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith(API_BASE + '/')) return protectApiOrigin(request);
  return localeMiddleware(request);
}

// matcher 必须为静态字面量，供 Next.js 构建时分析。
export const config = {matcher: ['/', '/zh', '/en', '/api/v1/:path*']};
