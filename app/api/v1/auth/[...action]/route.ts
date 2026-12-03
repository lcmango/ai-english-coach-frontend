import type {NextRequest} from 'next/server';
import {API_BASE} from '@/config/api';

export const dynamic = 'force-dynamic';

const methods: Readonly<Record<string, string>> = {
  register: 'POST',
  'password/login': 'POST',
  me: 'GET',
  'me/contact': 'PUT',
  logout: 'POST',
};

const jsonError = (status: number, detail: string) =>
  Response.json({detail}, {status, headers: {'Cache-Control': 'no-store'}});

async function proxy(request: NextRequest, context: {params: Promise<{action: string[]}>}) {
  const path = (await context.params).action.join('/');
  if (!Object.hasOwn(methods, path)) return jsonError(404, 'Unknown account endpoint');
  if (methods[path] !== request.method) return jsonError(405, 'Method not allowed');

  // 代理前校验浏览器 Origin。验证通过后才转换到后端来源，保留后端的同源防护。
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  const publicOrigin = host ? request.nextUrl.protocol + '//' + host : request.nextUrl.origin;
  if (request.method !== 'GET' && origin && origin !== publicOrigin) {
    return jsonError(403, 'Cross-origin account requests are not allowed');
  }

  try {
    // 后端地址只在服务端读取。浏览器始终使用网站自身的相对路径。
    const backend = new URL(process.env.POPCORN_API_ORIGIN || 'http://127.0.0.1:8000');
    const upstream = new URL(API_BASE + '/auth/' + path, backend);
    const headers = new Headers();
    const cookie = request.headers.get('cookie');
    const contentType = request.headers.get('content-type');
    if (cookie) headers.set('Cookie', cookie);
    if (contentType) headers.set('Content-Type', contentType);
    if (origin) headers.set('Origin', upstream.origin);

    const reply = await fetch(upstream, {
      method: request.method,
      headers,
      body: request.method === 'GET' ? undefined : await request.arrayBuffer(),
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(10000),
    });

    // 浏览器负责保存 HttpOnly Cookie。逐条透传，也覆盖退出时的清理指令。
    const outgoing = new Headers({'Cache-Control': 'no-store'});
    for (const key of ['content-type', 'retry-after']) {
      const value = reply.headers.get(key);
      if (value) outgoing.set(key, value);
    }
    for (const value of reply.headers.getSetCookie()) outgoing.append('Set-Cookie', value);
    return new Response(reply.status === 204 ? null : reply.body, {status: reply.status, headers: outgoing});
  } catch {
    return jsonError(502, 'Account service unavailable');
  }
}

export {proxy as GET, proxy as POST, proxy as PUT};
