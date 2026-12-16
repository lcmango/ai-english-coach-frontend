import {readInitialAccountSession} from '@/services/serverAccountSession';
import {validSchedule} from '@/lib/textbook';
import type {Job, Session} from '@/types/textbook';

import zh from '@/i18n/locales/zh/home.json';
import en from '@/i18n/locales/en/home.json';

// 同一个会话可能跨语言。只移除前端实际附加的指令，保留用户自己输入的换行。
const prefixes = [zh, en].map(copy => copy.lessonBuilder.advisor.instruction + '\n');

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
  if (!user) return fail(401);
  const base = process.env.TEXTBOOK_API_BASE_URL;
  const key = process.env.TEXTBOOK_API_KEY;
  if (!base || !key) return fail(503);
  const input = await request.json().catch(() => null);
  if (!input) return fail(400);
  const {action, id, content, jobId} = input;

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
      const result = await upstream('sessions', {user_id: user.id});
      return Response.json({id: (await result.json()).session_id});
    }
    if (!validId(id)) return fail(400);
    const path = 'sessions/' + id;
    // 上游密钥可访问所有用户的会话，不能信任浏览器保存的编号。
    const session: Session = await (await upstream(path)).json();
    if (session.user_id !== user.id) return fail(403);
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
      const stream = await upstream(path + '/messages/stream', {content});
      return new Response(stream.body, {headers: {
        'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store, no-transform',
        'X-Accel-Buffering': 'no',
      }});
    }
    if (action === 'poll' && validId(jobId)) {
      const job: Job = await (await upstream('jobs/' + jobId)).json();
      return job.session_id === id ? Response.json(job) : fail(403);
    }
    if (action !== 'restore' && action !== 'generate') return fail(400);
    const jobsPath = path + '/textbooks';
    const jobs: Job[] = await (await upstream(jobsPath)).json();
    const job = jobs[0] ?? null;
    // 只有对话入口需要历史。已验证会话归属，只返回可展示的角色和正文。
    if (action === 'restore') {
      const history = input.history === true ? {
        status: session.status,
        messages: session.messages.filter(item => item.role === 'user' || item.role === 'assistant')
          .map(({role, content}) => {
            const prefix = role === 'user' ? prefixes.find(value => content.startsWith(value)) : undefined;
            return {role, content: prefix ? content.slice(prefix.length) : content};
          }),
      } : undefined;
      return Response.json({job, requirements: session.requirements, history});
    }
    // 提交超时后再次点击时优先复用已有任务，只有失败才重新计费。
    if (job && job.status !== 'failed') return Response.json(job);
    if (session.status !== 'ready') return fail(409);
    // 试听对话沿用服务端默认模式。首页显式选择排版或整页彩图，页数取已保存的需求。
    const mode = input.mode;
    if (mode !== undefined && mode !== 'html' && mode !== 'image_pages') return fail(422);
    const target_pages = session.requirements?.target_pages ?? undefined;
    return Response.json(await (await upstream(jobsPath, {mode, target_pages})).json());
  } catch (error) {
    return error instanceof Response ? error : fail(502);
  }
}
