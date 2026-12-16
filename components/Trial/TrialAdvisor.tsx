'use client';

import Markdown from 'react-markdown';
import BookStatus from '@/components/Textbook/BookStatus';
import {useTrialAdvisor} from '@/stores/useTrialAdvisor';
import {trialStyles} from './trialStyles';
import {Fragment, useEffect, useRef, useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {ArrowDown, ArrowRight, BookOpen, Check, Headphones, MessagesSquare} from 'lucide-react';
import {emptyNeeds, parseNeeds, type TrialCopy} from './trialUtils';
import {useTutors} from '@/stores/trialStore';
import type {TrialBooking, TrialDraft, Tutor} from '@/types/trial';
import {specialtyGoal, tutorSpecialties} from '@/components/Tutor/tutorSpecialties';
import type {AccountMessages} from '@/i18n/messages';
import {useAccountSession} from '@/components/Account/AccountSession';
import AdvisorComposer from './AdvisorComposer';
import BookingReceipt from './BookingReceipt';
import LessonPreview from './LessonPreview';
import MyBookings from './MyBookings';
import TrialBookingStep from './TrialBookingStep';
import AccountLoginDialog from '@/components/Account/AccountLoginDialog';
import TutorMatches from './TutorMatches';
import TrialQuotaStatus from './TrialQuotaStatus';
import TrialBookingSummary, {TrialBookingSummarySkeleton} from './TrialBookingSummary';
import {useTrialQuota} from './TrialQuotaProvider';

type Exchange = {question?: string; user: string; advisor: string};
type View = 'sample' | 'outline' | null;

function nearChatEnd(area: HTMLDivElement, latest?: HTMLElement | null) {
  if (area.scrollHeight - area.scrollTop - area.clientHeight <= 48) return true;
  if (!latest) return false;
  // 推荐卡在消息下方，读到最后一条消息时也算回到了最新。
  const viewport = area.getBoundingClientRect();
  const messageEnd = latest.getBoundingClientRect().bottom;
  return messageEnd >= viewport.top && messageEnd <= viewport.bottom;
}

// 保留原有顾问、老师推荐、独立排期和回执四种界面。仅由真实接口提供老师和预约数据。
export default function TrialAdvisor({copy, account, locale}: {copy: TrialCopy; account: AccountMessages; locale: string}) {
  const {result, retry} = useTutors();
  const router = useRouter();
  const {user, phase, retrySession} = useAccountSession();
  const {result: quota, retry: refreshQuota} = useTrialQuota();
  const canBook = phase === 'ready' && (!user || (quota.phase === 'ready' && quota.data.remaining > 0));
  const advisor = useTrialAdvisor(copy.textbook.instruction, user?.id);
  const {book, reply, busy} = advisor;
  const plan = reply ? (reply.ready ? reply.requirements : null) : book.restored?.requirements;
  const planId = reply?.session_id ?? book.restored?.id;
  const [pending, setPending] = useState<string>();
  const [failed, setFailed] = useState<string>();
  const [needs, setNeeds] = useState<TrialDraft>(emptyNeeds);
  const [history, setHistory] = useState<Exchange[]>([]);
  const [teacherChoice, setTeacherChoice] = useState<string | null>(null);
  const [view, setView] = useState<View>(null);
  const [scheduledTutor, setScheduledTutor] = useState<Tutor | null>(null);
  const [booking, setBooking] = useState<TrialBooking | null>(null);
  const [showBookings, setShowBookings] = useState(false);
  const [showBookingsLogin, setShowBookingsLogin] = useState(false);
  const [showLatest, setShowLatest] = useState(false);
  const section = useRef<HTMLElement>(null);
  const bookingsButton = useRef<HTMLButtonElement>(null);
  const bookingsPanel = useRef<HTMLDivElement>(null);
  const conversation = useRef<HTMLDivElement>(null);
  const latestReply = useRef<HTMLDivElement>(null);
  const followMessage = useRef(true);
  const recommendations = useRef<HTMLDivElement>(null);
  const {audience, level, goal} = needs;
  const ready = audience !== null && level !== null && goal !== null;
  const goalChoices = audience === 'child' ? [0, 1, 2, 4] : copy.goals.map((_, index) => index);
  const allTutors = result.phase === 'ready' ? result.data : [];
  const matchesGoal = (tutor: Tutor) => goal !== null && tutor.specialties.some(code => specialtyGoal(code) === goal);
  // 保留原版三张推荐卡，优先匹配学习目标，其余已上架老师仍可查看。
  const tutors = [...allTutors].sort((left, right) => Number(matchesGoal(right)) - Number(matchesGoal(left)));
  const teacher = tutors.find(tutor => tutor.id === teacherChoice) ?? tutors[0];
  const scheduling = ready && scheduledTutor !== null;
  const stage = booking || scheduling ? 2 : ready ? 1 : 0;
  const prompt = !audience ? copy.hello : level === null ? copy.levelPrompt : copy.goalPrompt;

  useEffect(() => {
    const area = conversation.current;
    if (!area || scheduling || booking) return;
    if (getComputedStyle(area).overflowY !== 'auto') {
      if (ready) latestReply.current?.scrollIntoView({block: 'nearest'});
      return;
    }
    if (!followMessage.current) return;
    if (ready) latestReply.current?.scrollIntoView({block: 'nearest', behavior: 'instant'});
    else area.scrollTop = area.scrollHeight;
  }, [history, ready, scheduling, booking, reply]);

  useEffect(() => {
    // 正在跟随对话时，把展开的试听示例或大纲带入聊天视野。
    const area = conversation.current;
    if (view && area && !ready && followMessage.current && getComputedStyle(area).overflowY === 'auto') {
      area.scrollTop = area.scrollHeight;
    }
  }, [view, ready]);

  useEffect(() => {
    // 排期随整页滚动，进入时对齐卡片顶部；返回后在聊天滚动区定位推荐。
    if (scheduling) {
      section.current?.scrollIntoView({block: 'start', behavior: 'instant'});
    } else if (booking) {
      if (conversation.current) conversation.current.scrollTop = 0;
      section.current?.scrollIntoView({block: 'nearest'});
    } else if (ready && !showBookings) {
      recommendations.current?.scrollIntoView({block: 'start'});
    }
  }, [booking, scheduling, ready, showBookings]);

  function append(user: string, advisor = '', question?: string) {
    // 在插入消息前记录滚动位置，避免新增内容把原本在底部的用户误判为正在翻历史。
    const area = conversation.current;
    followMessage.current = !area || getComputedStyle(area).overflowY !== 'auto'
      || nearChatEnd(area, ready ? latestReply.current : null);
    setShowLatest(!followMessage.current);
    setHistory(previous => [...previous, {question, user, advisor}]);
  }

  function jumpToLatest() {
    const area = conversation.current;
    if (!area) return;
    followMessage.current = true;
    // 快捷按钮消失前把焦点交给消息区，键盘用户可以继续翻阅。
    area.focus({preventScroll: true});
    if (ready) latestReply.current?.scrollIntoView({block: 'nearest'});
    else area.scrollTop = area.scrollHeight;
    setShowLatest(false);
  }
  function answer(update: Partial<TrialDraft>, text: string) {
    // 快捷选项仍可独立完成预约。收齐三项后一次性发给顾问，避免每次点选都等待模型。
    if (update.goal !== undefined && user && !book.running) void consult(text, user.id, {...needs, ...update});
    else append(text, '', ready ? undefined : prompt);
    setNeeds(current => ({...current, ...update}));
    setTeacherChoice(null);
    setView(null);
  }
  function restart() {
    advisor.reset();
    setFailed(undefined);
    setNeeds(emptyNeeds);
    setTeacherChoice(null);
    setHistory([]);
    followMessage.current = true;
    setShowLatest(false);
    setBooking(null);
    setScheduledTutor(null);
    setView(null);
  }
  function openSchedule(tutor: Tutor) {
    setTeacherChoice(tutor.id);
    setView(null);
    setShowLatest(false);
    setScheduledTutor(tutor);
  }
  function confirm(booking: TrialBooking) {
    // 只有收到后台回执才进入成功页，历史预约从「我的预约」查询。
    setBooking(booking);
    setScheduledTutor(null);
  }
  function compare(text: string) {
    append(text, [copy.compareIntro, ...tutors.map(tutor => [tutor.name, tutorSpecialties(tutor, copy.goals), tutor.bio].filter(Boolean).join(' · '))].join('\n'));
  }

  // 预约接口要求固定枚举。自由文本及模型返回的需求只补充能识别的字段，
  // 无法映射的项继续由用户通过原有选项确认，不猜测外教类别。
  async function consult(text: string, owner: string, selected = needs) {
    if (busy || book.running) return;
    setFailed(undefined);
    setView(null);
    append(text, copy.textbook.pending);
    const index = history.length;
    const show = (advisor: string) => setHistory(current => current.map((item, i) =>
      i === index ? {...item, advisor} : item));
    const context = [
      selected.audience && copy.audiences[selected.audience === 'child' ? 0 : 1],
      selected.level !== null && copy.levels[selected.level],
      selected.goal !== null && copy.goals[selected.goal] !== text && copy.goals[selected.goal],
    ].filter(Boolean).join(' · ');
    try {
      const result = await advisor.ask(owner, [context, text].filter(Boolean).join('\n'), show);
      const update = parseNeeds(text);
      if (result) {
        const inferred = parseNeeds([result.audience, result.level, ...result.goals, result.topic].join(' '));
        for (const key of ['audience', 'level', 'goal'] as const) {
          if (selected[key] === null && update[key] === undefined && inferred[key] !== undefined) Object.assign(update, {[key]: inferred[key]});
        }
      }
      setNeeds(current => ({...current, ...update}));
      setTeacherChoice(null);
    } catch {
      show(copy.textbook.error);
      setFailed(text);
    }
  }

  // 本地处理真实老师和排期指令，其余消息走教材顾问的流式接口。
  function send(text: string) {
    if (ready && tutors.length && /区别|对比|比较|difference|compare/i.test(text)) {compare(text); return;}
    if (/大纲|outline/i.test(text)) {append(text); setView('outline'); return;}
    if (/试听示例|课堂片段|sample lesson|preview/i.test(text)) {append(text); setView('sample'); return;}
    const mentioned = tutors.find(tutor => text.toLowerCase().includes(tutor.name.toLowerCase()));
    const choice = mentioned ?? teacher;
    if (ready && choice && /可约时间|预约|排期|\bbook(?:ing)?\b|schedule|time slot/i.test(text)) {
      append(text); openSchedule(choice); return;
    }
    if (ready && choice && (mentioned || /为什么|为何|适合|why|recommend/i.test(text))) {
      append(text, [choice.name, tutorSpecialties(choice, copy.goals), choice.bio].filter(Boolean).join('\n'));
      return;
    }
    if (user) void consult(text, user.id);
    else setPending(text);
  }

  // 直接访问旧链接也先检查额度。保留已打开的排期和成功回执，让它们处理各自的反馈。
  if (!showBookings && !showBookingsLogin && !booking && !scheduling && !canBook) {
    if (phase === 'checking' || (phase === 'ready' && quota.phase === 'loading')) {
      return <TrialBookingSummarySkeleton label={copy.loading}/>;
    }
    const exhausted = quota.phase === 'ready' && quota.data.remaining === 0;
    if (phase === 'ready' && exhausted && user && !user.is_tutor) {
      return <TrialBookingSummary copy={copy} locale={locale} accountId={user.id}/>;
    }
    return <section className={trialStyles.trialBody + ' grid gap-3 rounded-3xl border border-brand-line bg-brand-panel'}>
      {phase === 'failed' ? <>
          <p role="alert">{account.unavailable}</p>
          <button type="button" className={trialStyles.trialTextButton + ' justify-self-start'}
            onClick={retrySession}>{account.retry}</button>
        </> : <>
          <TrialQuotaStatus result={quota} copy={copy} retry={refreshQuota}
            onLogin={() => {
              retrySession();
              router.push('/' + locale + '/login');
            }} loginLabel={account.login}/>
          {exhausted && <Link className={trialStyles.trialPrimary + ' justify-self-start'}
            href={'/' + locale + '/bookings'}>{user?.is_tutor ? copy.tutorSchedule : copy.myBookings}</Link>}
        </>}
    </section>;
  }

  const transcript = <div className="grid gap-2" role="log" aria-label={copy.advisor} aria-live="polite">
    {history.map((message, index) => <Fragment key={index}>
      {message.question && <p className={trialStyles.trialAdvisorBubble}>{message.question}</p>}
      <div ref={!message.advisor && index === history.length - 1 ? latestReply : undefined}
        className="w-fit max-w-[85%] [padding:8px_12px] rounded-[15px] text-[14px] whitespace-pre-line wrap-anywhere justify-self-end bg-brand-selected text-brand-accent "><span className="sr-only">{copy.you} </span>{message.user}</div>
      {message.advisor && <div ref={index === history.length - 1 ? latestReply : undefined}
        className={trialStyles.trialAdvisorBubble + ' trial-scroll-target [&_ol]:list-decimal [&_ul]:list-disc [&_li]:ms-5 [&_pre]:overflow-auto'}>
        <Markdown skipHtml disallowedElements={['img', 'a']} unwrapDisallowed>{message.advisor}</Markdown>
      </div>}
    </Fragment>)}
  </div>;

  return <>
    <AccountLoginDialog open={Boolean(pending)} onOpenChange={open => {if (!open) setPending(undefined);}}
      title={copy.advisor} description={copy.textbook.login} closeLabel={copy.close} account={account} locale={locale}
      onAuthenticated={account => {
        if (pending) void consult(pending, account.id);
        setPending(undefined);
      }} onCloseFocus={() => conversation.current?.focus()}/>
    <AccountLoginDialog open={showBookingsLogin} onOpenChange={setShowBookingsLogin}
      title={copy.myBookings} description={copy.loginToView} closeLabel={copy.close}
      account={account} locale={locale} onAuthenticated={() => {
        setShowBookingsLogin(false);
        setShowBookings(true);
      }} onCloseFocus={() => {
        // 取消时聊天区仍在原位；登录成功后把焦点移入预约面板。
        (bookingsPanel.current ?? bookingsButton.current)?.focus({preventScroll: true});
      }}/>
    {showBookings ? <div ref={bookingsPanel} tabIndex={-1} className="trial-panel trial-panel-scroll">
      <MyBookings copy={copy} account={account} locale={locale} onBack={() => setShowBookings(false)}/>
    </div> : <section ref={section} data-scheduling={scheduling ? '' : undefined} className="trial-panel bg-brand-panel rounded-[25px] [box-shadow:0_18px_55px_var(--brand-shadow)] overflow-clip scroll-mt-[90px] max-[760px]:scroll-mt-[112px]" aria-labelledby="trial-advisor-name">
    <header className={`flex items-center [padding:12px_clamp(17px,_3.4vw,_42px)] gap-3
      [&_h2]:text-[17px] [&_h2]:font-[720] [&_h2]:leading-[1.2] max-[650.01px]:flex-wrap`}><span className="grid place-items-center size-9 rounded-xl bg-brand-selected text-brand-accent"><MessagesSquare size={23} aria-hidden="true"/></span>
      <div><h2 id="trial-advisor-name">{copy.advisor}</h2></div>
      <ol className={`flex items-center [&_li]:flex [&_li]:items-center ml-auto gap-[14px] [&_li]:gap-[5px]
        [&_li]:text-[12px] [&_li]:text-brand-muted [&_li]:whitespace-nowrap [&_span]:grid
        [&_span]:place-items-center [&_span]:w-[21px] [&_span]:h-[21px] [&_span]:rounded-full
        [&_span]:bg-brand-soft [&_span]:text-[11px] [&_[data-reached=true]_span]:text-brand-on-action
        [&_[data-reached=true]_span]:bg-brand-action [&_[aria-current]]:font-bold
        [&_[aria-current]]:text-[color:var(--brand-accent)] max-[650.01px]:[flex-basis:100%]
        max-[650.01px]:[margin-left:0] max-[650.01px]:justify-between`}>{copy.steps.map((label, i) => <li key={label} aria-current={i === stage ? 'step' : undefined} data-reached={i <= stage}>
        <span>{i < stage || booking ? <Check size={12}/> : i + 1}</span>{label}</li>)}</ol>
    </header>

    {/* 排期沿用卡片外观，内容随页面展开，方便查看完整月历。 */}
    <div ref={conversation} className={scheduling ? undefined : booking ? 'trial-panel-scroll' : 'trial-panel-scroll trial-chat-scroll'}
      tabIndex={stage !== 2 ? -1 : undefined} onScroll={event => {
        if (showLatest && nearChatEnd(event.currentTarget, ready ? latestReply.current : null)) setShowLatest(false);
      }}>
      {booking ? <BookingReceipt booking={booking} copy={copy} locale={locale}
        onRestart={canBook ? restart : undefined}/>
      : scheduledTutor && ready ? <TrialBookingStep key={scheduledTutor.id} tutor={scheduledTutor} needs={{audience, level, goal}}
        locale={locale} copy={copy} account={account} onBack={() => {setScheduledTutor(null); retry();}} onBooked={confirm}/>
      : <div className="trial-chat-content">
          {history.length === 0 && <div className={`grid [grid-template-columns:1.4fr_1fr] min-h-[172px] border border-brand-line bg-brand-soft rounded-[18px]
            overflow-hidden [&>div:first-child]:[padding:clamp(14px,_2vw,_24px)] [&>div:first-child]:self-center
            [&_h3]:text-[clamp(20px,_2.35vw,_30px)] [&_h3]:font-[680] [&_h3]:leading-[1.2]
            [&_h3]:[margin:12px_0_8px] [&_h3]:text-balance [&_p]:text-brand-muted [&_p]:text-[14px]
            max-[650.01px]:[grid-template-columns:1.5fr_.8fr] max-[650.01px]:min-h-[150px]`}>
            <div><span className="grid place-items-center size-[34px] rounded-[11px] text-brand-muted bg-brand-panel"><Headphones size={20}/></span><h3>{copy.hello}</h3><p>{copy.introText}</p></div>
            <div className="[background:linear-gradient(90deg,var(--surface-soft),transparent_32%),url('/images/portrait-conversation.webp')_center_34%_/_cover]" aria-hidden="true"/></div>}
          {history.length > 0 && transcript}
          {failed && user && <button className={trialStyles.trialTextButton} onClick={() => consult(failed, user.id)}>{copy.retry}</button>}
          {planId && plan && !busy && !failed && <section className="my-3 grid gap-2 rounded-2xl bg-brand-soft p-4 text-sm">
            <h3 className="text-lg font-semibold">{plan.topic}</h3>
            <p>{plan.audience} · {plan.level} · {plan.chapter_count} {copy.textbook.lessons}</p>
            <p>{plan.goals.join(' · ')}</p>
            {reply?.estimate && <p className="text-brand-muted">{copy.textbook.estimate} {reply.estimate.pages} {copy.textbook.pages} · {reply.estimate.generation_minutes} {copy.textbook.minutes}</p>}
            {user && (!book.job || book.job.status === 'failed') && <button className={trialStyles.trialPrimary + ' justify-self-start'}
              onClick={() => book.generate(user.id, {id: planId, title: plan.topic})}>
              {book.job || book.error === 'submit' ? copy.retry : copy.textbook.generate}
            </button>}
          </section>}
          <BookStatus book={book} copy={copy.textbook}/>
          <div ref={recommendations} className="trial-scroll-target [&_p]:mt-[7px] [&_p]:text-[color:var(--muted)] [&_h3]:text-[clamp(19px,_2.15vw,_27px)] [&_h3]:font-bold [&_h3]:[margin:12px_0_4px] [&_p]:text-[14px]" aria-live="polite">
            {ready ? <><h3>{copy.matchLabel}</h3><p>{copy.recommend}</p></> : history.length > 0 && !busy && <h3>{prompt}</h3>}
          </div>
          {!ready && !busy && <div className={trialStyles.trialChips + " " + "mt-3 [&_button]:bg-brand-selected [&_button]:font-[650]"}>
            {!needs.audience ? copy.audiences.map((label, i) => <button key={label} onClick={() => answer({audience: i === 0 ? 'child' : 'adult'}, label)}>{label}<ArrowRight size={15}/></button>)
            : needs.level === null ? copy.levels.map((label, i) => <button key={label} onClick={() => answer({level: i}, label)}>{label}</button>)
            : goalChoices.map(i => <button key={i} onClick={() => answer({goal: i}, copy.goals[i])}>{copy.goals[i]}</button>)}
          </div>}
          {ready && <>
            {result.phase === 'loading' && <p className="my-4" role="status">{copy.loading}</p>}
            {result.phase === 'failed' && <div className="my-4">
              <p role="alert">{copy.unavailable}</p>
              <button type="button" className={trialStyles.trialTextButton} onClick={retry}>{copy.retry}</button>
            </div>}
            {result.phase === 'ready' && (teacher
              ? <TutorMatches tutors={tutors} selected={teacher.id} onSelect={setTeacherChoice} copy={copy} matchesGoal={matchesGoal}/>
              : <p className="my-4">{copy.tutorsEmpty}</p>)}
            <div className="mb-[18px] flex flex-wrap items-center gap-[10px]">
              {teacher && <>
                <button type="button" className={trialStyles.trialPrimary} onClick={() => openSchedule(teacher)}>{copy.book}<ArrowRight size={17}/></button>
                <button type="button" className={trialStyles.trialTextButton} onClick={() => compare(copy.compare)}>{copy.compare}</button>
              </>}
              <button type="button" className={trialStyles.trialTextButton} disabled={busy} onClick={restart}>{copy.startOver}</button>
            </div>
          </>}
          <div className={`flex items-center [&_button]:flex [&_button]:items-center flex-wrap gap-[10px]
            [&_button]:justify-center [&_button]:gap-[7px] [&_button]:[padding:9px_15px] [&_button]:rounded-full
            [&_button]:bg-brand-soft [&_button]:text-[color:var(--ink)] [&_button]:text-[14px]
            [&_button:hover]:bg-brand-selected [&_[aria-expanded=true]]:bg-brand-selected mt-3`}>
            <button aria-expanded={view === 'sample'} onClick={() => setView(view === 'sample' ? null : 'sample')}><Headphones size={16}/>{copy.sample}</button>
            <button aria-expanded={view === 'outline'} onClick={() => setView(view === 'outline' ? null : 'outline')}><BookOpen size={16}/>{copy.outline}</button>
          </div>
          {view === 'outline' && plan?.key_points.length ? <ul className="my-3 list-inside list-disc rounded-xl bg-brand-soft p-4">
            {plan.key_points.map((point, index) => <li key={index}>{point}</li>)}
          </ul> : view && <LessonPreview view={view} copy={copy} needs={needs} tutorName={ready ? teacher?.name : undefined}/>}
      </div>}
    </div>
    {stage !== 2 && <div className="trial-chat-footer relative">
        {showLatest && <button type="button"
          className="trial-chat-latest absolute bottom-full left-1/2 z-10 mb-2 -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border border-brand-line bg-brand-panel px-3 py-2 text-xs font-semibold text-brand-accent shadow-sm hover:bg-brand-selected"
          onClick={jumpToLatest}><ArrowDown size={14} aria-hidden="true"/>{copy.backToLatest}</button>}
        <fieldset disabled={busy || book.running}>
          <AdvisorComposer copy={copy} locale={locale} onSend={send}/>
        </fieldset>
        <button ref={bookingsButton} type="button" className={trialStyles.trialTextButton + ' mt-1'} onClick={() => {
          // 已确认登录才切换页面；其余状态由弹窗重新核对会话。
          if (phase === 'ready' && user) setShowBookings(true);
          else setShowBookingsLogin(true);
        }}>{copy.myBookings}</button>
    </div>}
  </section>}
  </>;
}
