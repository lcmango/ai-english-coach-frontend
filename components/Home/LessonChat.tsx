'use client';

import Link from 'next/link';
import Image from 'next/image';
import Markdown from 'react-markdown';
import {ArrowRight, ArrowUp, ChevronDown, FileText, Pencil, RotateCcw} from 'lucide-react';
import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import AccountLoginDialog from '@/components/Account/AccountLoginDialog';
import {useAccountSession} from '@/components/Account/AccountSession';
import BookStatus from '@/components/Textbook/BookStatus';
import {Button} from '@/components/ui/button';
import {recoverChat, resetChat, sendChat, useLessonChat} from '@/stores/lessonChat';
import {useMaterialsEntry} from './useMaterialsEntry';
import {useTextbook} from '@/stores/useTextbook';
import type {AccountMessages, HomeMessages, TrialMessages} from '@/i18n/messages';

type Props = {
  copy: HomeMessages['lessonBuilder']; trial: TrialMessages; account: AccountMessages; locale: string;
};

export default function LessonChat({copy, trial, account, locale}: Props) {
  const t = copy.advisor;
  const {user, phase} = useAccountSession();
  const [loginMessage, setLoginMessage] = useState('');
  const [pending, setPending] = useState<{owner: string; message: string}>();
  const input = useRef<HTMLTextAreaElement>(null);

  // 账号变化时重建输入界面。仅将本次登录前用户主动发送的那条草稿交给新会话。
  return <>
    <AccountLoginDialog open={!!loginMessage} onOpenChange={open => {if (!open) setLoginMessage('');}} title={t.login} description={t.loginHint}
      account={account} locale={locale} closeLabel={trial.close} onCloseFocus={() => input.current?.focus()}
      onAuthenticated={account => {
        setPending({owner: account.id, message: loginMessage});
        setLoginMessage('');
      }}/>
    <Conversation locale={locale} key={user?.id} owner={user?.id} checking={phase === 'checking'} copy={copy} trial={trial}
      input={input} onLogin={setLoginMessage} initial={pending?.owner === user?.id ? pending?.message : undefined}
      consumed={() => setPending(undefined)}/>
  </>;
}

function Conversation({copy, trial, locale, owner, checking, input, onLogin, initial, consumed}: Pick<Props, 'copy' | 'trial' | 'locale'> & {
  owner?: string; checking: boolean; input: React.RefObject<HTMLTextAreaElement | null>;
  onLogin: (message: string) => void; initial?: string; consumed: () => void;
}) {
  const t = copy.advisor;
  const labels = copy.advanced;
  const chat = useLessonChat(owner);
  const book = useTextbook({owner, source: 'chat', book: chat.book, updateBook: chat.updateBook});
  const log = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const [editing, setEditing] = useState(false);
  const {draft, setDraft, turns, proposal, streaming, failed, expanded, setExpanded, sessionId: planId} = chat;
  const plan = proposal?.requirements;
  const submitted = Boolean(book.job || book.error || book.busy);
  const busy = streaming || book.busy || checking || !!chat.recovery;
  const panel = useRef<HTMLElement>(null);
  const wasStreaming = useRef(false);

  // 只在本轮对话真正产出方案时逐项呈现。刷新恢复、语言切换和折叠展开都不重播。
  useLayoutEffect(() => {
    const reveal = wasStreaming.current && !streaming && plan && !failed;
    wasStreaming.current = streaming;
    if (!reveal || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rows = panel.current?.querySelectorAll('h4, dl > div, [data-plan-action]');
    const animations = Array.from(rows ?? [], (row, index) => row.animate(
      [{opacity: 0, transform: 'translateY(8px)'}, {opacity: 1, transform: 'translateY(0)'}],
      {duration: 320, delay: index * 85, easing: 'ease-out', fill: 'backwards'},
    ));
    return () => animations.forEach(animation => animation.cancel());
  }, [streaming, plan, failed]);
  const retry = book.job?.status === 'failed' || book.error === 'submit';

  // 切换标签保留当前输入。再次点击首页定制入口时，已入库的任务留在书架。
  useMaterialsEntry(() => {
    if (book.job && !busy && !retry) restart();
  });

  function alignLog() {
    const area = log.current;
    if (area?.clientHeight && follow.current) area.scrollTop = area.scrollHeight;
  }

  // 对话在表单背后继续接收回复，重新显示时仅在用户原本位于底部时跟随。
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

  function send(message: string) {
    if (!message || busy || submitted) return;
    if (!owner) {onLogin(message); return;}
    follow.current = true;
    setEditing(false);
    void sendChat(owner, message, t.instruction);
  }

  useEffect(() => {
    if (!initial || busy) return;
    consumed();
    send(initial);
  }, [initial, busy]);

  function restart() {
    if ((turns.length || draft || chat.recovery) && !submitted && !window.confirm(t.clear)) return;
    resetChat(owner);
    setEditing(false);
    follow.current = true;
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
        {(turns.length > 0 || submitted || failed || chat.recovery) && <button type="button" disabled={busy && chat.recovery !== 'failed'}
          className="inline-flex min-h-10 items-center gap-2 text-sm text-brand-muted hover:text-brand-accent disabled:opacity-50"
          onClick={restart}><RotateCcw size={15}/>{t.restart}</button>}
      </div>
      <div ref={log} role="log" aria-label={t.chat} aria-busy={streaming} tabIndex={0}
        onScroll={event => {
          const area = event.currentTarget;
          follow.current = area.scrollHeight - area.scrollTop - area.clientHeight < 48;
        }}
        className={'space-y-5 pe-2 text-[15px] leading-7 wrap-anywhere ' + (turns.length || chat.recovery
          ? 'h-[clamp(16rem,40svh,24rem)] grow overflow-y-auto overscroll-contain' : 'my-auto py-2')}>
        {/* 仅恢复历史时占位。普通聊天继续使用最后一条消息的回复提示。 */}
        {chat.recovery === 'pending' && <div className="h-full">
          <span role="status" className="sr-only">{t.restoring}</span>
          <div aria-hidden="true" className="flex h-full flex-col justify-around motion-safe:animate-pulse">
            {['w-1/2', 'w-1/3'].map(width => <div key={width} className="grid gap-4">
              <div className={`ms-auto h-10 rounded-2xl rounded-br-sm bg-brand-action/25 ${width}`}/>
              <div className="flex gap-2">
                <div className="size-8 shrink-0 rounded-full bg-brand-muted/15"/>
                <div className="grid flex-1 gap-3 py-2">
                  <div className="h-3 w-5/6 rounded-full bg-brand-muted/15"/>
                  <div className={`h-3 rounded-full bg-brand-muted/10 ${width}`}/>
                </div>
              </div>
            </div>)}
          </div>
        </div>}
        {chat.recovery === 'failed' && owner && <p role="alert" className="flex h-full flex-wrap content-center justify-center ps-2 text-center text-sm">
          {t.restoreFailed}
          <button type="button" className="ms-2 font-semibold text-brand-accent underline"
            onClick={() => void recoverChat(owner)}>{trial.retry}</button>
        </p>}
        {!chat.recovery && !turns.length && !submitted && <div className="grid gap-3">
          <h4 className="text-xl font-bold">{t.welcome}</h4>
          <p className="text-brand-muted">{t.hint}</p>
          {[t.child, t.travel, t.work].map(example => <button key={example} type="button" onClick={() => compose(example)}
            className="flex items-center justify-between gap-3 rounded-xl border border-brand-line px-4 py-3 text-start text-sm leading-5 transition-colors hover:border-brand-accent hover:bg-brand-action/10">
            {example}<ArrowUp size={16} className="shrink-0 rotate-45 text-brand-accent"/>
          </button>)}
        </div>}
        {turns.map(({question, answer}, index) => <div key={index} className="grid gap-4">
          {question && <p className="ms-auto max-w-[88%] rounded-2xl rounded-br-sm bg-brand-action/30 px-4 py-2 whitespace-pre-wrap">{question}</p>}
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
        onSubmit={event => {event.preventDefault(); send(draft.trim());}}>
        <textarea ref={input} rows={1} maxLength={7600} value={draft} readOnly={streaming || !!chat.recovery}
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
    <aside ref={panel} className="flex min-w-0 flex-col gap-5 border-t border-brand-line bg-brand-soft/70 p-4 sm:p-6 lg:border-t-0 lg:p-7">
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
      {chat.recovery === 'pending' && <div aria-hidden="true" className="grid gap-4 motion-safe:animate-pulse">
        <div className="h-6 w-2/3 rounded-lg bg-brand-muted/15"/>
        <div className="divide-y divide-brand-line">
          {['w-3/4', 'w-full', 'w-2/3', 'w-1/2', 'w-5/6'].map(width =>
            <div key={width} className="grid grid-cols-[34%_1fr] gap-3 py-4 max-lg:[&:nth-child(n+3)]:hidden">
              <div className="h-3 w-2/3 rounded-full bg-brand-muted/15"/>
              <div className={`h-3 rounded-full bg-brand-muted/10 ${width}`}/>
            </div>)}
        </div>
      </div>}
      {!chat.recovery && !plan && !submitted && <>
        <div className="my-auto grid justify-items-center gap-3 py-6 text-center max-lg:hidden">
          <span className="grid size-14 place-items-center rounded-2xl bg-brand-action/25 text-brand-accent"><FileText size={26}/></span>
          <h4 className="text-xl font-semibold">{t.empty}</h4>
          <p className="max-w-xs text-sm leading-6 text-brand-muted">{t.explain}</p>
        </div>
        <p className="text-sm leading-6 text-brand-muted lg:hidden">{t.explain}</p>
      </>}
      {plan && <div className={`gap-4 ${expanded ? 'grid' : 'hidden lg:grid'}`}>
        <h4 className="text-xl font-bold wrap-anywhere">{plan.topic}</h4>
        <dl className="divide-y divide-brand-line text-sm">
          {[[copy.levelLabel, [plan.audience, plan.level].filter(Boolean).join(' · ')],
            [copy.goalLabel, plan.goals.join(' · ')], [labels.schedule, schedule],
            [labels.language, plan.language], [labels.points, plan.key_points?.join(' · ')]]
            .map(([label, value]) => value && <div key={label} className="grid grid-cols-[34%_1fr] gap-3 py-3">
              <dt className="text-brand-muted">{label}</dt><dd className="wrap-anywhere">{value}</dd>
            </div>)}
        </dl>
        {!submitted && estimate && <p data-plan-action className="flex items-center gap-2 text-sm text-brand-muted">
          <FileText size={16}/>{t.estimate.replace('{pages}', String(estimate.pages)).replace('{minutes}', String(estimate.generation_minutes))}
        </p>}
      </div>}
      {submitted && <div className="mt-auto grid justify-items-start gap-3">
        {book.job?.status === 'succeeded' && <p role="status" className="font-semibold">{labels.ready}</p>}
        <BookStatus book={book} copy={trial.textbook}/>
        {book.job && <Link href={'/' + locale + '/textbooks'}
          className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-brand-accent hover:underline">
          {labels.library}<ArrowRight aria-hidden="true" size={15}/>
        </Link>}
      </div>}
      {owner && plan && planId && (!submitted || retry) && <Button data-plan-action type="button" size="lg"
        className={'mt-auto h-12 w-full rounded-xl font-semibold ' + (!expanded ? 'max-lg:hidden' : '')}
        disabled={busy || failed || (!submitted && !!draft.trim())}
        onClick={() => void book.generate(owner, {id: planId, title: plan.topic})}>
        {retry ? trial.retry : t.confirm}<ArrowRight size={17}/>
      </Button>}
    </aside>
  </div>;
}
