import {cookies} from 'next/headers';
import {API_BASE} from '@/lib/constants';
import type {AuthUser, InitialAccountSession} from '@/types/auth';

// 与 FastAPI 认证路由的 Cookie 名一致。Cookie 只用于查会话，不能据此认定已登录。
const SESSION_COOKIE = 'peiyu_session';

export async function readInitialAccountSession(): Promise<InitialAccountSession> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return {phase: 'ready', user: null};

  try {
    const backendOrigin = process.env.NEXT_PUBLIC_BACKEND_URL;
    if (!backendOrigin) return {phase: 'failed', user: null};
    const url = new URL(API_BASE + '/auth/me', backendOrigin);
    // 只转发认证 Cookie。从配置的后端读取当前请求的会话，禁止缓存和跨地址重定向。
    const response = await fetch(url, {
      headers: {Cookie: SESSION_COOKIE + '=' + encodeURIComponent(token)},
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(3000),
    });
    if (response.status === 401) return {phase: 'ready', user: null};
    if (!response.ok) return {phase: 'failed', user: null};
    const user = await response.json() as AuthUser | null;
    if (typeof user?.id !== 'string' || !user.id) return {phase: 'failed', user: null};
    return {phase: 'ready', user};
  } catch {
    // 接口超时或不可达时保留未知状态，由账户页提供重试入口。
    return {phase: 'failed', user: null};
  }
}
