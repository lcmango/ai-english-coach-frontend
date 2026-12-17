import apiClient from './api';
import type {ChatHistory, Job, Reply, BookInput, Plan} from '@/types/textbook';

async function request(body: object, signal?: AbortSignal) {
  const response = await fetch('/api/textbook', {
    method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body), signal,
  });
  if (!response.ok) throw new Error(String(response.status));
  return response;
}

export async function createSession(signal?: AbortSignal): Promise<{id: string}> {
  return (await request({action: 'create'}, signal)).json();
}

// 需求写入和生成分开执行。写入失败时不得提交付费任务。
export async function saveRequirements(id: string, fields: BookInput) {
  await request({action: 'requirements', id, fields: fields.requirements});
}

export type BookPage = {items: Job[]; total: number};

export function listBooks(page: number, size: number, query: string, signal: AbortSignal) {
  const params = new URLSearchParams({page: String(page), page_size: String(size)});
  if (query) params.set('q', query);
  return apiClient.get<BookPage>('/textbooks?' + params, {signal});
}

export function importBook(id: string, signal?: AbortSignal) {
  return apiClient.post<Job | null>('/textbooks/import', {session_id: id}, {signal});
}

// 游客聊天不查询需要账户权限的教材任务。
export async function createTrialSession(signal: AbortSignal): Promise<{id: string}> {
  return (await request({action: 'create', trial: true}, signal)).json();
}

export async function trialHistory(id: string, signal: AbortSignal): Promise<ChatHistory> {
  return (await request({action: 'history', trial: true, id}, signal)).json();
}

// 试听只取需求，首页聊天额外取历史消息。两者都只查询已有任务，恢复时绝不提交生成。
export function restoreSession(id: string): Promise<Pick<Plan, 'requirements'> & {job: Job | null}>;
export function restoreSession(id: string, history: 'history', signal: AbortSignal): Promise<ChatHistory & {job: Job | null}>;
export async function restoreSession(id: string, action = 'restore', signal?: AbortSignal) {
  const [session, page] = await Promise.all([
    request({action, id}, signal).then(response => response.json()),
    apiClient.get<BookPage>('/textbooks?page_size=1&session_id=' + encodeURIComponent(id), {signal}),
  ]);
  return {...session, job: page.items[0] ?? null};
}

export function generate(id: string, mode?: BookInput['mode']) {
  return apiClient.post<Job>('/textbooks', {session_id: id, mode});
}

export function poll(jobId: string, signal?: AbortSignal) {
  return apiClient.get<Job>('/textbooks/' + encodeURIComponent(jobId), {signal});
}

// 网络分块可能截断汉字或事件。保留最后一个不完整事件，只有 done 表示本轮已保存。
export async function sendMessage(id: string, content: string, append: (text: string) => void, signal?: AbortSignal,
  trial?: {locale: string; context: string[]}): Promise<Reply> {
  const response = await request({action: 'message', id, content, trial: Boolean(trial), ...trial}, signal);
  const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  try {
    while (true) {
      const {done, value} = await reader.read();
      const events = (buffer + (value ?? '')).split(/\r?\n\r?\n/);
      buffer = done ? '' : events.pop()!;
      for (const event of events) {
        const type = /^event:\s*(\w+)/m.exec(event)?.[1];
        if (type === 'error') throw new Error('stream');
        if (type !== 'delta' && type !== 'done') continue;
        const data = JSON.parse(/^data: *(.*)$/m.exec(event)![1]);
        if (type === 'done') return data;
        append(data.text);
      }
      if (done) throw new Error('incomplete');
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}
