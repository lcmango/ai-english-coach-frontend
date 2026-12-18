import zh from '@/i18n/locales/zh/home.json';
import en from '@/i18n/locales/en/home.json';
import apiClient, {ApiHttpError} from './api';
import type {ChatHistory, Job, Reply, BookInput} from '@/types/textbook';

// 对话与其他业务共用 /api/v1 代理，由 proxy.ts 先校验浏览器来源再转发。
const advisor = '/advisor';

// 历史对话包含发送时的语言指令。只移除已知前缀，保留用户原话及换行。
const instructions = [zh, en].map(home => home.lessonBuilder.advisor.instruction + '\n');
async function history(id: string, signal: AbortSignal, trial = false): Promise<ChatHistory> {
  const data = await apiClient.post<ChatHistory>(advisor, {action: 'history', id, trial}, {signal});
  for (const message of data.messages) {
    if (message.role !== 'user') continue;
    if (message.content.startsWith('[trial-advisor-v1] ')) {
      message.content = message.content.split('\n').slice(2).join('\n');
    } else {
      const prefix = instructions.find(value => message.content.startsWith(value));
      if (prefix) message.content = message.content.slice(prefix.length);
    }
  }
  return data;
}

export async function createSession(signal?: AbortSignal): Promise<{id: string}> {
  return apiClient.post(advisor, {action: 'create'}, {signal});
}

// 需求写入和生成分开执行。写入失败时不得提交付费任务。
export async function saveRequirements(id: string, fields: BookInput) {
  await apiClient.post<void>(advisor, {action: 'requirements', id, fields: fields.requirements});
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
  return apiClient.post(advisor, {action: 'create', trial: true}, {signal});
}

export async function trialHistory(id: string, signal: AbortSignal): Promise<ChatHistory> {
  try {
    return await history(id, signal, true);
  } catch (error) {
    // 旧游客凭据只发往旧路径。仅恢复历史被拒时尝试迁移一次，绝不自动重发消息。
    if (!(error instanceof ApiHttpError) || error.status !== 403) throw error;
    const moved = await fetch('/api/textbook', {method: 'POST', signal});
    if (!moved.ok) throw error;
    return history(id, signal, true);
  }
}

// 恢复教材只查询已有任务，不提交生成。
export async function restoreSession(id: string, signal: AbortSignal): Promise<ChatHistory & {job: Job | null}> {
  const [session, page] = await Promise.all([
    history(id, signal),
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
  const stream = await apiClient.streamPost(advisor, {action: 'message', id, content, trial: Boolean(trial), ...trial}, {signal});
  const reader = stream.pipeThrough(new TextDecoderStream()).getReader();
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
