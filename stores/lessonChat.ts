'use client';

import {useEffect, useSyncExternalStore} from 'react';
import {useSearchParams} from 'next/navigation';
import {createSession, restoreSession, sendMessage} from '@/services/textbookService';
import type {BookState} from './useTextbook';
import type {Plan} from '@/types/textbook';

type Chat = {
  book: BookState;
  owner?: string;
  sessionId?: string;
  recovery?: 'pending' | 'failed';
  turns: {question: string; answer: string}[];
  draft: string;
  proposal?: Plan;
  streaming: boolean;
  failed: boolean;
  expanded: boolean;
};

// 语言路由会重建页面。请求归当前标签页的会话所有，组件卸载只退订，不中断回复。
// 服务端渲染始终读取空快照，聊天内容不写入浏览器存储。
const empty: Chat = {book: {job: null, busy: false}, turns: [], draft: '', streaming: false, failed: false, expanded: false};
const recovering: Chat = {...empty, recovery: 'pending'};
const validSessionId = (id: string | null) => id && /^[\w-]{1,128}$/.test(id) ? id : undefined;
let chat = empty;
let active: AbortController | undefined;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {listeners.delete(listener);};
}

function publish(next: Chat) {
  chat = next;
  listeners.forEach(listener => listener());
}

// 仅修改首页的会话参数，保留其他查询参数。创建会话不增加浏览器后退步骤，
// 也不触发页面跳转。创建请求晚于离开首页返回时，不能改写其他页面的地址。
function writeChatUrl(id?: string) {
  const url = new URL(location.href);
  if (!/^\/(zh|en)\/?$/.test(url.pathname)) return;
  if (id) {
    url.searchParams.set('chat', id);
    if (!url.hash) url.hash = 'materials';
  } else {
    url.searchParams.delete('chat');
  }
  if (url.href !== location.href) history.replaceState(null, '', url.href);
}

function replaceChat(owner?: string, sessionId?: string) {
  active?.abort();
  active = undefined;
  publish({...empty, owner, sessionId, recovery: sessionId ? 'pending' : undefined});
}

export function resetChat(owner?: string) {
  writeChatUrl();
  replaceChat(owner);
}

export function syncChatOwner(owner?: string) {
  if (chat.owner === owner) return;
  // 首次登录保留用户打开的链接；退出或切换账号时移除旧账号的编号。
  if (chat.owner) writeChatUrl();
  replaceChat(owner);
}

// 旧版只在标签页保存编号。首次进入时迁移一次，显式打开的链接优先。
function consumeLegacyId(owner: string) {
  try {
    const key = 'lesson-chat:' + owner;
    const id = sessionStorage.getItem(key);
    if (id) sessionStorage.removeItem(key);
    return id;
  } catch {
    return null;
  }
}

// 只在首页对话挂载后读取历史。切换语言时复用在途请求，重新开始或换账号才取消。
export async function recoverChat(owner: string) {
  const id = chat.sessionId;
  if (owner !== chat.owner || !id || !chat.recovery || active) return;
  const controller = new AbortController();
  active = controller;
  const {signal} = controller;
  publish({...chat, recovery: 'pending'});
  try {
    const {messages, requirements, estimate, job} = await restoreSession(id, 'history', signal);
    signal.throwIfAborted();
    const turns: Chat['turns'] = [];
    for (const {role, content} of messages) {
      const last = turns.at(-1);
      if (role === 'user') turns.push({question: content, answer: ''});
      else if (last && !last.answer) last.answer = content;
      else turns.push({question: '', answer: content});
    }
    // 硬刷新会断开流。若只保存了问题，交还给用户检查，不能自动重发。
    const draft = turns.at(-1)?.answer === '' ? turns.pop()!.question : '';
    publish({...chat, turns, draft, failed: !!draft, recovery: undefined,
      proposal: requirements ? {requirements, estimate} : undefined, expanded: !!requirements,
      book: {job, busy: false}});
  } catch {
    if (!signal.aborted) publish({...chat, recovery: 'failed'});
  } finally {
    if (active === controller) active = undefined;
  }
}

export function useLessonChat(owner?: string) {
  const linkId = useSearchParams().get('chat');
  const target = owner && validSessionId(linkId);
  const snapshot = useSyncExternalStore(subscribe, () => chat.owner === owner ? chat : empty, () => empty);

  // 服务端首屏和客户端首次渲染都能读取 URL。目标会话尚未就绪时直接显示恢复态，
  // 避免先显示欢迎页或上一段对话。已有同一会话时保留流式回复，不重复加载。
  const state = target && target !== snapshot.sessionId ? recovering : snapshot;

  // 副作用只负责同步地址和请求数据，首屏展示无需等待它执行。
  useEffect(() => {
    if (!owner || owner !== chat.owner) return;
    // 前进、后退和切换语言都会触发路由更新。按当前地址核对，避免旧渲染覆盖刚创建的会话。
    const legacy = consumeLegacyId(owner);
    const current = new URL(location.href).searchParams.get('chat');
    const id = current ?? legacy;
    const valid = validSessionId(id);
    if (id !== null && valid !== current) writeChatUrl(valid);
    if (valid !== chat.sessionId) replaceChat(owner, valid);
    if (chat.recovery === 'pending') void recoverChat(owner);
  }, [owner, linkId]);
  return {
    ...state,
    updateBook(patch: Partial<BookState>) {
      // 提交可能晚于退出或重新开始才返回，只允许更新发起请求的会话。
      if (owner === chat.owner && state.sessionId && state.sessionId === chat.sessionId) {
        publish({...chat, book: {...chat.book, ...patch}});
      }
    },
    setDraft(draft: string) {
      if (chat.owner === owner) publish({...chat, draft});
    },
    setExpanded(expanded: boolean) {
      if (chat.owner === owner) publish({...chat, expanded});
    },
  };
}

export async function sendChat(owner: string, message: string, instruction: string) {
  if (owner !== chat.owner || chat.recovery || active) return;
  const controller = new AbortController();
  active = controller;
  const {signal} = controller;
  const previous = chat.turns;
  const turns = (answer: string) => [...previous, {question: message, answer}];
  // 普通追问与生成方案共用同一条流。等待期间保留已有方案，禁止确认。
  publish({...chat, turns: turns(''), draft: '', streaming: true, failed: false});
  try {
    let id = chat.sessionId;
    if (!id) {
      id = (await createSession(signal)).id;
      signal.throwIfAborted();
      writeChatUrl(id);
      publish({...chat, sessionId: id});
    }
    let answer = '';
    const result = await sendMessage(id, instruction + '\n' + message, delta => {
      if (signal.aborted) return;
      answer += delta;
      publish({...chat, turns: turns(answer)});
    }, signal);
    // 只有 done 能确认本轮是否有可用方案，不能根据回复文本猜测生成阶段。
    signal.throwIfAborted();
    publish({...chat, turns: turns(result.reply), streaming: false,
      proposal: result.ready ? result : undefined, expanded: result.ready});
  } catch {
    // 取消后的回调不能覆盖新账号或新会话。断流时保留草稿，旧方案不可提交。
    if (!signal.aborted) publish({...chat, turns: previous, draft: message, streaming: false, failed: true});
  } finally {
    if (active === controller) active = undefined;
  }
}
