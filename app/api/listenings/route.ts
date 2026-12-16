import {readInitialAccountSession} from '@/services/serverAccountSession';
import {creationBody, grade, issueTicket, publicResult, readTicket, type Material} from './material';

const fail = (status: number) => new Response(null, {status});
const json = (data: object) => Response.json(data, {headers: {'Cache-Control': 'private, no-store'}});

export async function POST(request: Request) {
  const url = new URL(request.url);
  if (request.headers.get('origin') !== url.protocol + '//' + (request.headers.get('host') ?? url.host)) return fail(403);
  const {user, phase} = await readInitialAccountSession();
  const base = process.env.TEXTBOOK_API_BASE_URL;
  const key = process.env.TEXTBOOK_API_KEY;
  if (phase === 'failed' || !base || !key) return fail(503);
  if (!user) return fail(401);

  const input = await request.json().catch(() => null);
  if (!input || !['create', 'query', 'grade'].includes(input.action)) return fail(400);
  const creating = input.action === 'create';
  const body = creating ? creationBody(input, user.id) : null;
  if (creating && !body) return fail(422);
  const id = creating ? null : readTicket(input.ticket, user.id, key);
  if (!creating && !id) return fail(403);

  try {
    // 创建会产生费用，网络错误时不自动重发。判分时重新读取权威答案。
    const response = await fetch(new URL('/v1/listenings' + (id ? '/' + id : ''), base), {
      method: creating ? 'POST' : 'GET', body: body ? JSON.stringify(body) : undefined,
      headers: {'X-API-Key': key, 'Content-Type': 'application/json'},
      cache: 'no-store', redirect: 'error',
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(20000)]),
    });
    if (!response.ok) return fail([404, 422, 429].includes(response.status) ? response.status : 502);
    const data = await response.json();
    if (creating) {
      if (typeof data.id !== 'string') return fail(502);
      return json({ticket: issueTicket(data.id, user.id, key)});
    }
    const job: Material = data;
    if (input.action === 'query') return json(publicResult(job));
    const review = grade(job, input.answers);
    return review ? json(review) : fail(422);
  } catch {
    return fail(502);
  }
}
