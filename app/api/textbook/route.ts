import {cookies} from 'next/headers';
import {createHash, randomUUID} from 'node:crypto';
import trialZh from '@/i18n/locales/zh/trial.json';
import trialEn from '@/i18n/locales/en/trial.json';
import {readInitialAccountSession} from '@/services/serverAccountSession';
import {validSchedule} from '@/lib/textbook';
import zh from '@/i18n/locales/zh/home.json';
import en from '@/i18n/locales/en/home.json';
import type {Session} from '@/types/textbook';

// 历史消息含发送时的语言指令。只去掉已知的完整前缀，保留用户自己的多行内容。
const trialPrefix = '[trial-advisor-v1] ';
const instructions = [zh, en].map(home => home.lessonBuilder.advisor.instruction + '\n');

// 单实例兜底限流：限制同一浏览器的连续请求，并给清除 Cookie 的情况设置进程总上限。
const windows = new Map<string, {until: number; count: number}>();
function allow(key: string, limit: number) {
  const now = Date.now();
  const previous = windows.get(key);
  if (previous && previous.until > now) return ++previous.count <= limit;
  for (const [id, entry] of windows) if (entry.until <= now) windows.delete(id);
  windows.set(key, {until: now + 60000, count: 1});
  return true;
}

export const maxDuration = 150;
const validId = (id: unknown): id is string => typeof id === 'string' && /^[\w-]{1,128}$/.test(id);
const fail = (status: number) => new Response(null, {status});

// 只开放教材页面需要的操作。路径、用户身份和生成参数都由服务端决定。
export async function POST(request: Request) {
  const origin = request.headers.get('origin');
  const host = request.headers.get('host') ?? new URL(request.url).host;
  if (!origin || origin !== new URL(request.url).protocol + '//' + host) return fail(403);
  const {user, phase} = await readInitialAccountSession();
  if (phase === 'failed') return fail(503);

  const base = process.env.TEXTBOOK_API_BASE_URL;
  const key = process.env.TEXTBOOK_API_KEY;
  if (!base || !key) return fail(503);
  const input = await request.json().catch(() => null);
  if (!input) return fail(400);
  const {action, id, content} = input;
  const trial = input.trial === true && ['create', 'history', 'message'].includes(action);
  if (!user && !trial) return fail(401);

  // URL 只负责定位。匿名会话以浏览器随机凭据的摘要为归属，登录后仍能继续原会话。
  // 不接受客户端指定 user_id，也不能用游客身份写入正式教材需求。
  const jar = await cookies();
  const cookie = 'trial_advisor';
  let token = trial ? jar.get(cookie)?.value : undefined;
  if (!user && !token && action === 'create') {
    token = randomUUID();
    jar.set(cookie, token, {httpOnly: true, sameSite: 'strict', path: '/api/textbook',
      secure: new URL(request.url).protocol === 'https:', maxAge: 7 * 86400});
  }
  const guest = token ? 'trial-' + createHash('sha256').update(token).digest('hex') : undefined;
  if (!user) {
    if (!guest) return fail(403);
    if (!allow('all', 240) || !allow(guest, 24)) return fail(429);
  }

  async function upstream(path: string, body?: object, method = 'POST') {
    const response = await fetch(new URL('/v1/' + path, base), {
      method: body ? method : 'GET', body: body && JSON.stringify(body),
      headers: {'X-API-Key': key!, 'Content-Type': 'application/json'},
      cache: 'no-store', redirect: 'error',
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(135000)]),
    });
    if (!response.ok) throw fail([404, 409, 422, 429].includes(response.status) ? response.status : 502);
    return response;
  }

  try {
    if (action === 'create') {
      const result = await upstream('sessions', {user_id: user?.id ?? guest});
      return Response.json({id: (await result.json()).session_id});
    }
    if (!validId(id)) return fail(400);
    const path = 'sessions/' + id;
    // 上游密钥可访问所有用户的会话，不能信任浏览器保存的编号。
    const session: Session = await (await upstream(path)).json();
    const guestSession = Boolean(guest && session.user_id === guest);
    if (!guestSession && (!user || session.user_id !== user.id)) return fail(403);
    if (action === 'requirements') {
      // 只转发文档声明的需求字段。即使绕过表单，也不允许注入回调地址或强制生成参数。
      const {audience, level, goals, topic, key_points, chapter_count, lesson_minutes, target_pages,
        language, style, include_exercises, figure_preference, proficiency, purpose, extra_notes} = input.fields ?? {};
      const text = (value: unknown) => typeof value === 'string' && value.trim().length > 0;
      if (![audience, level, topic, language, style, figure_preference].every(text)
        || !Array.isArray(goals) || !goals.length || !goals.every(text)
        || !Array.isArray(key_points) || !key_points.every(text)
        || !validSchedule(chapter_count, lesson_minutes, target_pages)
        || typeof include_exercises !== 'boolean'
        || ![proficiency, purpose, extra_notes].every(value => value == null || typeof value === 'string')) return fail(422);

      await upstream(path + '/requirements', {
        audience, level, goals, topic, key_points, chapter_count, lesson_minutes, target_pages,
        language, style, include_exercises, figure_preference, proficiency, purpose, extra_notes,
      }, 'PUT');
      return new Response(null, {status: 204});
    }
    if (action === 'message') {
      if (typeof content !== 'string' || !content.trim() || content.length > 8000) return fail(400);
      let message = content;
      if (trial) {
        if (content.length > 500) return fail(400);
        const instruction = (input.locale === 'en' ? trialEn : trialZh).textbook.instruction;
        // 将真实老师资料与用户原话分行存放，读取历史时可精确去掉顾问指令和资料。
        const context = JSON.stringify(input.context ?? []);
        if (context.length > 6000) return fail(400);
        message = trialPrefix + instruction + '\n' + context + '\n' + content;
      }
      const stream = await upstream(path + '/messages/stream', {content: message});
      return new Response(stream.body, {headers: {
        'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store, no-transform',
        'X-Accel-Buffering': 'no',
      }});
    }
    // 已在上方校验会话归属。仅返回对话需要的字段，收集中的部分需求不能用于确认。
    if (action === 'history') {
      const messages = session.messages
        .filter(({role}) => role === 'user' || role === 'assistant')
        .map(({role, content}) => {
          if (role === 'user' && content.startsWith(trialPrefix)) {
            return {role, content: content.split('\n').slice(2).join('\n')};
          }
          const prefix = role === 'user' && instructions.find(value => content.startsWith(value));
          return {role, content: prefix ? content.slice(prefix.length) : content};
        });
      return Response.json({messages, requirements: session.status === 'ready' ? session.requirements : null,
        estimate: session.estimate}, {headers: {'Cache-Control': 'private, no-store'}});
    }
    // 试听恢复只需教学需求，不向浏览器返回历史消息。
    if (action === 'restore') return Response.json({requirements: session.requirements});
    return fail(400);
  } catch (error) {
    return error instanceof Response ? error : fail(502);
  }
}
