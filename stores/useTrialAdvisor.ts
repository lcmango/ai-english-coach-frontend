import {useEffect, useRef, useState} from 'react';
import {useSearchParams} from 'next/navigation';
import {createTrialSession, sendMessage, trialHistory} from '@/services/textbookService';
import {emptyNeeds, parseNeeds, type TrialCopy} from '@/components/Trial/trialUtils';
import {trialReply} from '@/lib/trialReply';
import type {ChatHistory, Requirements} from '@/types/textbook';
import type {TrialDraft} from '@/types/trial';

type Exchange = {user: string; advisor: string};

function replaceSession(id?: string) {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set('sessionId', id);
  else url.searchParams.delete('sessionId');
  // 只替换当前历史项，不重挂载预约面板，也不把聊天内容写到地址栏。
  window.history.replaceState(null, '', url);
}

function exchanges(messages: ChatHistory['messages'], fallback: string) {
  const turns: Exchange[] = [];
  for (const message of messages) {
    if (message.role === 'user') turns.push({user: message.content, advisor: ''});
    // 创建会话时的默认欢迎语由页面提供，不把它当作对用户的回答。
    else if (turns.length) turns[turns.length - 1].advisor += message.content;
  }
  // 恢复历史时使用和实时回复相同的过滤规则。没有助手回复代表请求可能中断，
  // 保留空值给重试逻辑，不能用兜底文案把未完成的对话标记为已完成。
  for (const turn of turns) {
    if (turn.advisor) turn.advisor = trialReply(turn.advisor) || fallback;
  }
  return turns;
}

// 刷新与实时对话共用同一套预约枚举。用户明确表达的需求优先，模型只补缺失项。
function collectNeeds(turns: Exchange[], req?: Requirements | null): TrialDraft {
  const inferred = req ? parseNeeds([req.audience, req.level, ...req.goals, req.topic].join(' ')) : {};
  const needs = {...emptyNeeds, ...inferred};
  for (const {user} of turns) Object.assign(needs, parseNeeds(user));
  return needs;
}

export function useTrialAdvisor(copy: TrialCopy, locale: string) {
  const id = useSearchParams().get('sessionId') || '';
  const session = useRef('');
  const request = useRef<AbortController | null>(null);
  const [history, setHistory] = useState<Exchange[]>([]);
  // 试听只借用结构化需求辅助匹配，不接入教材任务、估价、轮询或自动生成。
  // 即使共享接口返回 ready / confirmed，也不代表用户确认了预约。
  const [requirements, setRequirements] = useState<Requirements | null>();
  const [restore, setRestore] = useState<'loading' | 'failed' | 'ready'>(id ? 'loading' : 'ready');
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState<string>();
  const [streaming, setStreaming] = useState(false);
  useEffect(() => () => request.current?.abort(), []);

  useEffect(() => {
    // 首条消息创建会话也会改变 URL，此时流式回复仍在进行，不能用空历史覆盖。
    if (id === session.current) return;
    request.current?.abort();
    setStreaming(false);
    setHistory([]);
    setRequirements(undefined);
    setFailed(undefined);
    session.current = '';
    if (!id) {setRestore('ready'); return;}
    const controller = new AbortController();
    request.current = controller;
    setRestore('loading');
    trialHistory(id, controller.signal).then(data => {
      if (controller.signal.aborted) return;
      const turns = exchanges(data.messages, copy.chatRedirect);
      session.current = id;
      setHistory(turns);
      setRequirements(data.requirements);
      const last = turns.at(-1);
      if (last && !last.advisor) setFailed(last.user);
      setRestore('ready');
    }).catch(() => {
      if (!controller.signal.aborted) setRestore('failed');
    });
    return () => controller.abort();
  }, [id, attempt, copy.chatRedirect]);

  async function ask(text: string, context: string[], retry = false) {
    if (streaming || restore !== 'ready') return;
    const controller = new AbortController();
    request.current = controller;
    const {signal} = controller;
    setStreaming(true);
    setFailed(undefined);
    const previous = retry ? history.slice(0, -1) : history;
    function show(advisor: string) {
      if (!signal.aborted) setHistory([...previous, {user: text, advisor}]);
    }
    // 先显示用户消息，等待状态由 ChatTurn 渲染，避免将占位文案写入回复正文。
    show('');
    try {
      if (!session.current) {
        const created = await createTrialSession(signal);
        if (signal.aborted) return;
        session.current = created.id;
        replaceSession(created.id);
      }
      let partial = '';
      let displayed = '';
      const result = await sendMessage(session.current, text, delta => {
        partial += delta;
        const visible = trialReply(partial, true);
        if (visible && visible !== displayed) {
          displayed = visible;
          show(visible);
        }
      }, signal, {locale, context});
      if (signal.aborted) return;
      // done 才是本轮保存成功的信号。整段都是教材推广时，给出可继续咨询的本地化提示。
      show(trialReply(result.reply) || copy.chatRedirect);
      setRequirements(result.requirements);
    } catch (error) {
      if (signal.aborted) return;
      show(error instanceof Error && error.message === '429' ? copy.chatRateLimit : copy.textbook.error);
      setFailed(text);
    } finally {
      if (!signal.aborted) setStreaming(false);
    }
  }

  function reset() {
    request.current?.abort();
    session.current = '';
    replaceSession();
    setRequirements(undefined);
    setHistory([]);
    setFailed(undefined);
    setStreaming(false);
    setRestore('ready');
  }

  const answered = !streaming && !failed && Boolean(history.at(-1)?.advisor);
  return {history, needs: collectNeeds(history, requirements), answered, id, ask, reset, failed,
    restore, retryRestore: () => setAttempt(value => value + 1), busy: streaming};
}
