import {NextRequest, NextResponse} from 'next/server';

// 旧 HttpOnly Cookie 只有在原路径才能读取。此处仅迁移凭据，不转发任何业务请求。
// 旧版停止签发满 7 天后，可连同 trialHistory 中的兼容分支一起移除。
export function POST(request: NextRequest) {
  const {protocol} = request.nextUrl;
  const secret = request.cookies.get('trial_advisor')?.value;
  if (!secret || request.headers.get('origin') !== protocol + '//' + request.headers.get('host')) {
    return new Response(null, {status: 403});
  }
  const response = new NextResponse(null, {status: 204});
  const options = {httpOnly: true, sameSite: 'strict', secure: protocol === 'https:'} as const;
  response.cookies.set('trial_advisor', secret, {...options, path: '/api/v1/advisor', maxAge: 604800});
  response.headers.append('Set-Cookie', 'trial_advisor=; Path=/api/textbook; Max-Age=0; HttpOnly; SameSite=Strict');
  return response;
}
