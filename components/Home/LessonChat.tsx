'use client';

import Image from 'next/image';
import Markdown from 'react-markdown';
import {ArrowRight, ArrowUp, ChevronDown, FileText, Pencil, RotateCcw} from 'lucide-react';
import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import AccountLoginDialog from '@/components/Account/AccountLoginDialog';
import {useAccountSession} from '@/components/Account/AccountSession';
import BookStatus from '@/components/Textbook/BookStatus';
import {Button} from '@/components/ui/button';
import {createSession, sendMessage} from '@/services/textbookService';
import {forgetCurrentBook, saveCurrentBook} from '@/services/bookIndex';
import {historyTurns, readView, saveView, type ChatView, type Turn} from '@/services/chatHistory';
import {useTextbook} from '@/stores/useTextbook';
import type {AccountMessages, HomeMessages, TrialMessages} from '@/i18n/messages';
import type {Plan} from '@/types/textbook';

type Props = {
  copy: HomeMessages['lessonBuilder']; trial: TrialMessages; account: AccountMessages; locale: string;
};

export default function LessonChat({copy, trial, account, locale}: Props) {
  const t = copy.advisor;
  const {user, phase} = useAccountSession();
  const [loginMessage, setLoginMessage] = useState('');
  const [pending, setPending] = useState<{owner: string; message: string}>();
  const input = useRef<HTMLTextAreaElement>(null);

  // 账号变化时销毁旧会话。仅将本次登录前用户主动发送的那条草稿交给新会话。
  return <>
    <AccountLoginDialog open={!!loginMessage} onOpenChange={open => {if (!open) setLoginMessage('');}} title={t.login} description={t.loginHint}
      account={account} locale={locale} closeLabel={trial.close} onCloseFocus={() => input.current?.focus()}
      onAuthenticated={account => {
        setPending({owner: account.id, message: loginMessage});
        setLoginMessage('');
      }}/>
    <Conversation key={user?.id} owner={user?.id} checking={phase === 'checking'} copy={copy} trial={trial}
      input={input} onLogin={setLoginMessage} initial={pending?.owner === user?.id ? pending?.message : undefined}
      consumed={() => setPending(undefined)}/>
  </>;
}

function Conversation({copy, trial, owner, checking, input, onLogin, initial, consumed}: Pick<Props, 'copy' | 'trial'> & {
  owner?: string; checking: boolean; input: React.RefObject<HTMLTextAreaElement | null>;
  onLogin: (message: string) => void; initial?: string; consumed: () => void;
}) {
  const t = copy.advisor;
  const labels = copy.advanced;
  // 登录后已有新消息时直接开始新对话，避免旧任务的恢复响应覆盖这次输入。
  const [startFresh] = useState(Boolean(initial));
  const book = useTextbook({owner, source: 'chat', startFresh});
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  const session = useRef('');
  const log = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const [draft, setDraft] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [proposal, setProposal] = useState<Plan>();
  const pendingText = useRef('');
  const restoreTop = useRef<number | undefined>(undefined);
  const view = useRef<ChatView | undefined>(undefined);
  const [streaming, setStreaming] = useState(false);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const sending = useRef(false);
  const plan = proposal?.requirements;
  const planId = session.current;
  const submitted = Boolean(book.job || book.error || book.busy);
  const busy = streaming || book.busy || checking;
  const retry = book.job?.status === 'failed' || book.error === 'submit';

  useEffect(() => {
    if (startFresh) saveView(undefined, undefined);
    else {
      const saved = readView(owner);
      setDraft(saved?.pending || saved?.draft || '');
    }
  }, [owner, startFresh]);

  useEffect(() => {
    const history = book.history;
    if (!history) return;
    session.current = history.id;
    const saved = readView(owner, history.id);
    const restored = historyTurns(history.messages);
    const sameTurn = saved?.count === restored.length;
    // 切换语言可能打断流。仅在服务端还没收到这一轮时还原为草稿，绝不自动重发。
    const unsent = sameTurn ? saved.pending : undefined;
    setDraft(unsent ?? saved?.draft ?? '');
    setFailed(Boolean(unsent));
    setTurns(restored);
    setProposal(history.status === 'ready' && !unsent
      ? {requirements: history.requirements, estimate: sameTurn ? saved.estimate : undefined}
      : undefined);
    setExpanded(sameTurn ? saved.expanded ?? true : history.status === 'ready');
    restoreTop.current = sameTurn ? saved.top : undefined;
  }, [book.history, owner]);

  function alignLog() {
    const area = log.current;
    if (!area?.clientHeight) return;
    if (restoreTop.current !== undefined) {
      area.scrollTop = restoreTop.current;
      restoreTop.current = undefined;
      follow.current = area.scrollHeight - area.scrollTop - area.clientHeight < 48;
    } else if (follow.current) area.scrollTop = area.scrollHeight;
  }

  // 面板可能在表单标签后方完成恢复，等它真正可见时再定位阅读位置。
  useLayoutEffect(() => {
    const area = log.current;
    if (!area) return;
    const observer = new ResizeObserver(alignLog);
    observer.observe(area);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (turns.length) alignLog();
  }, [turns]);

  // 只更新内存快照，避免每个流式片段都同步写存储。
  useLayoutEffect(() => {
    view.current = {
      draft, expanded, estimate: proposal?.estimate,
      count: turns.length - (streaming ? 1 : 0),
    };
  });

  // 刷新走 pagehide，客户端跳转走布局清理。用离开前的位置，避免挂载时覆盖旧草稿。
  useLayoutEffect(() => {
    const area = log.current;
    function remember() {
      if (!view.current) return;
      if (!session.current && !view.current.draft && !pendingText.current) {
        saveView(owner, undefined);
        return;
      }
      saveView(owner, session.current || undefined, {
        ...view.current, pending: pendingText.current || undefined,
        top: restoreTop.current ?? (follow.current ? undefined : area?.scrollTop),
      });
    }
    window.addEventListener('pagehide', remember);
    return () => {
      window.removeEventListener('pagehide', remember);
      remember();
    };
  }, [owner]);

  async function send(message: string) {
    if (!message || sending.current || busy || submitted) return;
    if (!owner) {onLogin(message); return;}
    sending.current = true;
    pendingText.current = message;
    follow.current = true;
    const controller = new AbortController();
    active.current = controller;
    setStreaming(true);
    // 修改期间隐藏旧方案。中途断流时也不能确认一份可能已过期的方案。
    setProposal(undefined);
    setFailed(false);
    setEditing(false);
    setExpanded(false);
    setDraft('');
    setTurns(previous => [...previous, {question: message, answer: ''}]);
    function show(answer: string) {
      setTurns(previous => [...previous.slice(0, -1), {question: message, answer}]);
    }
    try {
      if (!session.current) {
        const {id} = await createSession(controller.signal);
        controller.signal.throwIfAborted();
        session.current = id;
        // 首条消息发送前就保存编号，收集需求阶段刷新也可找回对话。
        saveCurrentBook(owner, 'chat', {id});
        saveView(owner, undefined);
      }
      let partial = '';
      const result = await sendMessage(session.current, t.instruction + '\n' + message, delta => {
        partial += delta;
        show(partial);
      }, controller.signal);
      // 只有 done 返回的结构化需求可用于生成。对话内的 confirmed 不代替页面确认。
      show(result.reply);
      setProposal(result.ready ? result : undefined);
      setExpanded(result.ready);
    } catch {
      setTurns(previous => previous.slice(0, -1));
      setDraft(message);
      setFailed(true);
    } finally {
      pendingText.current = '';
      sending.current = false;
      setStreaming(false);
    }
  }

  useEffect(() => {
    if (!initial || busy) return;
    consumed();
    void send(initial);
  }, [initial, busy]);

  function restart() {
    if ((turns.length || draft) && !submitted && !window.confirm(t.clear)) return;
    if (owner && session.current) forgetCurrentBook(owner, 'chat', session.current);
    saveView(owner, session.current || undefined);
    session.current = '';
    restoreTop.current = undefined;
    book.reset();
    setTurns([]);
    setProposal(undefined);
    setExpanded(false);
    setEditing(false);
    setFailed(false);
    follow.current = true;
    setDraft('');
  }

  function compose(value: string) {
    setDraft(value);
    input.current?.focus();
  }

  const estimate = proposal?.estimate;
  const schedule = plan && [
    plan.chapter_count + ' ' + (plan.chapter_count === 1 ? labels.lesson : labels.lessons),
    plan.lesson_minutes && t.duration.replace('{minutes}', String(plan.lesson_minutes)),
  ].filter(Boolean).join(' · ');

  return <div className="grid min-w-0 overflow-hidden rounded-xl bg-brand-panel shadow-[0_8px_32px_var(--brand-shadow)] lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
    <div className="flex min-w-0 flex-col gap-4 p-4 sm:p-6 lg:p-7">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-lg font-bold"><Image src="/logo.png" width={42} height={42} alt=""/>Popcorn</h3>
        {(turns.length > 0 || submitted || failed) && <button type="button" disabled={busy}
          className="inline-flex min-h-10 items-center gap-2 text-sm text-brand-muted hover:text-brand-accent disabled:opacity-50"
          onClick={restart}><RotateCcw size={15}/>{t.restart}</button>}
      </div>
      <div ref={log} role="log" aria-label={t.chat} aria-busy={streaming} tabIndex={0}
        onScroll={event => {
          const area = event.currentTarget;
          follow.current = area.scrollHeight - area.scrollTop - area.clientHeight < 48;
        }}
        className={'space-y-5 pe-2 text-[15px] leading-7 wrap-anywhere ' + (turns.length
          ? 'h-[clamp(16rem,40svh,24rem)] grow overflow-y-auto overscroll-contain' : 'my-auto py-2')}>
        {!turns.length && !submitted && <div className="grid gap-3">
          <h4 className="text-xl font-bold">{t.welcome}</h4>
          <p className="text-brand-muted">{t.hint}</p>
          {[t.child, t.travel, t.work].map(example => <button key={example} type="button" onClick={() => compose(example)}
            className="flex items-center justify-between gap-3 rounded-xl border border-brand-line px-4 py-3 text-start text-sm leading-5 transition-colors hover:border-brand-accent hover:bg-brand-action/10">
            {example}<ArrowUp size={16} className="shrink-0 rotate-45 text-brand-accent"/>
          </button>)}
        </div>}
        {!turns.length && submitted && <div className="grid gap-3">
          {!book.checking && <h4 className="text-xl font-semibold">{book.job?.title || plan?.topic || t.submitted}</h4>}
          <BookStatus book={book} copy={trial.textbook}/>
        </div>}
        {turns.map(({question, answer}, index) => <div key={index} className="grid gap-4">
          <p className="ms-auto max-w-[88%] rounded-2xl rounded-br-sm bg-brand-action/30 px-4 py-2 whitespace-pre-wrap">{question}</p>
          <div className="flex items-start gap-2">
            <Image src="/logo.png" width={32} height={32} alt="" className="shrink-0"/>
            <div className="min-w-0 space-y-2 [&_li]:ms-5 [&_ol]:list-decimal [&_ul]:list-disc">
              {answer ? <Markdown skipHtml allowedElements={['p','strong','em','ul','ol','li','br','code','blockquote']} unwrapDisallowed>{answer}</Markdown>
                : streaming && index === turns.length - 1 && <span className="text-brand-muted motion-safe:animate-pulse">{t.thinking}</span>}
            </div>
          </div>
        </div>)}
      </div>
      {failed && <p role="alert" className="text-sm text-destructive">{t.failed}</p>}
      {editing && !submitted && <p role="status" className="text-sm text-brand-accent">{t.editHint}</p>}
      {!submitted && <form className="flex items-end gap-2 rounded-2xl border border-brand-line bg-background p-2 focus-within:border-brand-accent"
        onSubmit={event => {event.preventDefault(); void send(draft.trim());}}>
        <textarea ref={input} rows={1} maxLength={7600} value={draft} readOnly={streaming}
          aria-label={t.input} placeholder={plan ? t.revise : t.input} onChange={event => setDraft(event.target.value)}
          className="max-h-32 min-h-11 min-w-0 grow resize-none px-2 py-2.5 leading-6 outline-none field-sizing-content placeholder:text-brand-muted"
          onKeyDown={event => {
            // 中文输入法确认候选词时也会触发回车，不能提前发送。
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && event.keyCode !== 229) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}/>
        <button aria-label={trial.send} disabled={busy || !draft.trim()} className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-action text-brand-on-action hover:bg-brand-action-hover disabled:opacity-50"><ArrowUp size={21}/></button>
      </form>}
    </div>
    {/* 不模拟教材封面或进度。方案只取服务端确认的需求，预估和实际任务状态分开展示。 */}
    <aside hidden={submitted && !plan && !turns.length} className="flex min-w-0 flex-col gap-5 border-t border-brand-line bg-brand-soft/70 p-4 sm:p-6 lg:border-t-0 lg:p-7">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-lg font-semibold">
          <span className={plan ? 'max-lg:hidden' : ''}>{t.plan}</span>
          {plan && <button type="button" className="flex min-h-10 items-center gap-2 text-start lg:hidden"
            aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? t.plan : t.review}<ChevronDown size={18} className={expanded ? 'rotate-180' : ''}/>
          </button>}
        </h3>
        {plan && !submitted && <button type="button" disabled={busy} className="inline-flex items-center gap-2 py-2 text-sm text-brand-accent"
          onClick={() => {setEditing(true); input.current?.focus(); input.current?.scrollIntoView({block: 'nearest'});}}><Pencil size={15}/>{t.edit}</button>}
      </div>
      {!plan && !submitted && <div className="my-auto grid justify-items-center gap-3 py-6 text-center max-lg:hidden">
        <span className="grid size-14 place-items-center rounded-2xl bg-brand-action/25 text-brand-accent"><FileText size={26}/></span>
        <h4 className="text-xl font-semibold">{t.empty}</h4>
        <p className="max-w-xs text-sm leading-6 text-brand-muted">{t.explain}</p>
      </div>}
      {!plan && !submitted && <p className="text-sm leading-6 text-brand-muted lg:hidden">{t.explain}</p>}
      {plan && <>
        <div className={expanded ? 'grid gap-4' : 'hidden gap-4 lg:grid'}>
          <h4 className="text-xl font-bold wrap-anywhere">{plan.topic}</h4>
          <dl className="divide-y divide-brand-line text-sm">
            {[[copy.levelLabel, [plan.audience, plan.level].filter(Boolean).join(' · ')],
              [copy.goalLabel, plan.goals.join(' · ')], [labels.schedule, schedule],
              [labels.language, plan.language], [labels.points, plan.key_points?.join(' · ')]]
              .map(([label, value]) => value && <div key={label} className="grid grid-cols-[34%_1fr] gap-3 py-3">
                <dt className="text-brand-muted">{label}</dt><dd className="wrap-anywhere">{value}</dd>
              </div>)}
          </dl>
          {!submitted && estimate && <p className="flex items-center gap-2 text-sm text-brand-muted">
            <FileText size={16}/>{t.estimate.replace('{pages}', String(estimate.pages)).replace('{minutes}', String(estimate.generation_minutes))}
          </p>}
        </div>
      </>}
      {!!turns.length && submitted && <BookStatus book={book} copy={trial.textbook}/>}
      {owner && plan && planId && (!submitted || retry) && <Button type="button" size="lg"
        className={'mt-auto h-12 w-full rounded-xl font-semibold ' + (!expanded ? 'max-lg:hidden' : '')}
        disabled={busy || failed || (!submitted && !!draft.trim())}
        onClick={() => void book.generate(owner, {id: planId, title: plan.topic})}>
        {retry ? trial.retry : t.confirm}<ArrowRight size={17}/>
      </Button>}
    </aside>
  </div>;
}
