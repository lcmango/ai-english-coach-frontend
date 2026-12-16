import apiClient from './api';
import type {Job, Reply, BookInput, Plan, ChatHistory} from '@/types/textbook';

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

export async function restoreSession(id: string, history = false): Promise<Pick<Plan, 'requirements'> & {
  job: Job | null; history?: Omit<ChatHistory, 'requirements'>;
}> {
  return (await request({action: 'restore', id, history})).json();
}

export async function generate(id: string, mode?: BookInput['options']['mode']): Promise<Job> {
  return (await request({action: 'generate', id, mode})).json();
}

export async function poll(id: string, jobId: string, signal: AbortSignal): Promise<Job> {
  return (await request({action: 'poll', id, jobId}, signal)).json();
}

// 网络分块可能截断汉字或事件。保留最后一个不完整事件，只有 done 表示本轮已保存。
export async function sendMessage(id: string, content: string, append: (text: string) => void, signal?: AbortSignal): Promise<Reply> {
  const response = await request({action: 'message', id, content}, signal);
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
