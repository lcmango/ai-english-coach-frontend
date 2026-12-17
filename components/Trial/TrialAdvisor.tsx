'use client';

import ChatTurn, {ChatSkeleton} from '@/components/ui/ChatTurn';
import {useTrialAdvisor} from '@/stores/useTrialAdvisor';
import {trialStyles} from './trialStyles';
import {useEffect, useRef, useState} from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {loginHref} from '@/components/Account/loginRedirect';
import {useRouter} from 'next/navigation';
import {ArrowDown, ArrowRight, AudioLines, Check, RotateCcw} from 'lucide-react';
import {type TrialCopy} from './trialUtils';
import {useTutors} from '@/stores/trialStore';
import type {TrialBooking, Tutor} from '@/types/trial';
import {specialtyGoal, tutorSpecialties} from '@/components/Tutor/tutorSpecialties';
import type {AccountMessages} from '@/i18n/messages';
import {useAccountSession} from '@/components/Account/AccountSession';
import AdvisorComposer from './AdvisorComposer';
import BookingReceipt from './BookingReceipt';
import TrialBookingStep from './TrialBookingStep';
import TutorMatches from './TutorMatches';
import TrialQuotaStatus from './TrialQuotaStatus';
import TrialBookingSummary from './TrialBookingSummary';
import {useTrialQuota} from './TrialQuotaProvider';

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
  const advisor = useTrialAdvisor(copy, locale);
  const {busy, failed, history, needs, restore} = advisor;
  // 身份、额度和聊天记录并行恢复，避免先显示预约摘要再切回对话框。
  const checking = phase === 'checking' || (phase === 'ready' && Boolean(user) && quota.phase === 'loading');
  const loading = checking || restore === 'loading';
  const disabled = loading || restore === 'failed' || busy;
  const [teacherChoice, setTeacherChoice] = useState<string | null>(null);
  const [selection, setSelection] = useState<{tutor: string; slot?: string}>();
  const draftKey = advisor.id && 'trial-selection:' + advisor.id;
  // 标签页内只缓存编号，不信任本地的老师资料或时段。恢复须同时通过会话归属和实时排期校验。
  useEffect(() => {
    if (!draftKey || restore !== 'ready') return;
    try {
      const saved = JSON.parse(sessionStorage.getItem(draftKey) ?? 'null');
      if (typeof saved?.tutor === 'string') {
        setTeacherChoice(saved.tutor);
        setSelection(saved);
      }
    } catch { /* 禁用存储时仍可在当前页面预约。 */ }
  }, [draftKey, restore]);

  function selectSchedule(next?: typeof selection) {
    setSelection(next);
    if (!draftKey) return;
    try {
      if (next) sessionStorage.setItem(draftKey, JSON.stringify(next));
      else sessionStorage.removeItem(draftKey);
    } catch { /* 存储受限不影响提交。 */ }
  }
  const [booking, setBooking] = useState<TrialBooking | null>(null);
  const [showLatest, setShowLatest] = useState(false);
  const section = useRef<HTMLElement>(null);
  const conversation = useRef<HTMLDivElement>(null);
  const latestReply = useRef<HTMLDivElement>(null);
  const followMessage = useRef(true);
  const recommendations = useRef<HTMLDivElement>(null);
  const {audience, level, goal} = needs;
  // 发送时用户消息会立即上屏。只有本轮成功结束后才能首次进入选老师步骤，
  // 否则最后一个快捷选项会在 AI 回复前触发推荐、滚动和步骤切换。
  const ready = advisor.answered && audience !== null && level !== null && goal !== null;
  const goalChoices = audience === 'child' ? [0, 1, 2, 4] : copy.goals.map((_, index) => index);
  const allTutors = result.phase === 'ready' ? result.data : [];
  const matchesGoal = (tutor: Tutor) => goal !== null && tutor.specialties.some(code => specialtyGoal(code) === goal);
  // 保留原版三张推荐卡，优先匹配学习目标，其余已上架老师仍可查看。
  const tutors = [...allTutors].sort((left, right) => Number(matchesGoal(right)) - Number(matchesGoal(left)));
  const teacher = tutors.find(tutor => tutor.id === teacherChoice) ?? tutors[0];
  const scheduledTutor = tutors.find(tutor => tutor.id === selection?.tutor);
  const scheduling = ready && Boolean(scheduledTutor);
  const stage = booking || scheduling ? 2 : ready ? 1 : 0;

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
  }, [history, ready, scheduling, booking, restore, disabled]);

  useEffect(() => {
    // 排期随整页滚动，进入时对齐卡片顶部；返回后在聊天滚动区定位推荐。
    if (scheduling) {
      section.current?.scrollIntoView({block: 'start', behavior: 'instant'});
    } else if (booking) {
      if (conversation.current) conversation.current.scrollTop = 0;
      section.current?.scrollIntoView({block: 'nearest'});
    } else if (ready) {
      // 只移动消息区，避免 scrollIntoView 连带滚动页面或外层容器。
      const area = conversation.current;
      const target = recommendations.current;
      if (area && target) {
        area.scrollTop += target.getBoundingClientRect().top - area.getBoundingClientRect().top - 8;
      }
    }
  }, [booking, scheduling, ready, loading]);

  function send(text: string, retry = false) {
    if (disabled) return;
    // 在插入消息前记录滚动位置，避免新增内容把原本在底部的用户误判为正在翻历史。
    const area = conversation.current;
    followMessage.current = !area || getComputedStyle(area).overflowY !== 'auto'
      || nearChatEnd(area, ready ? latestReply.current : null);
    setShowLatest(!followMessage.current);
    // 只传公开简介。排期、可约时段及最终预约结果始终由真实业务接口提供。
    const context = tutors.slice(0, 8).map(tutor =>
      [tutor.name, tutorSpecialties(tutor, copy.goals), tutor.bio].filter(Boolean).join(' · ').slice(0, 420));
    void advisor.ask(text, context, retry);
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
  function restart() {
    // 退出当前会话并清除本页的排期草稿，保留后台历史和已提交的预约。
    // 下一次发送消息时再创建新会话，避免点击后留下空记录。
    advisor.reset();
    setTeacherChoice(null);
    followMessage.current = true;
    setShowLatest(false);
    setBooking(null);
    selectSchedule();
  }
  function openSchedule(tutor: Tutor) {
    setTeacherChoice(tutor.id);
    setShowLatest(false);
    selectSchedule({tutor: tutor.id});
  }
  function confirm(booking: TrialBooking) {
    // 只有收到后台回执才进入成功页，历史预约从「我的预约」查询。
    setBooking(booking);
    selectSchedule();
  }

  // 直接访问旧链接也先检查额度。保留已打开的排期和成功回执，让它们处理各自的反馈。
  if (!booking && !scheduling && !checking && !canBook) {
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
              router.push(loginHref(locale, window.location));
            }} loginLabel={account.login}/>
          {exhausted && <Link className={trialStyles.trialPrimary + ' justify-self-start'}
            href={'/' + locale + '/bookings'}>{user?.is_tutor ? copy.tutorSchedule : copy.myBookings}</Link>}
        </>}
    </section>;
  }

  const transcript = <div className="space-y-5" role="log" aria-label={copy.advisor} aria-live="polite">
    {history.map((message, index) => <ChatTurn key={index} question={message.user} answer={message.advisor}
      pendingLabel={busy && index === history.length - 1 ? copy.textbook.pending : undefined}
      userLabel={copy.you} replyRef={index === history.length - 1 ? latestReply : undefined}>
      {index === history.length - 1 && !ready && !disabled && <div className={trialStyles.trialChips + " mt-3 [&_button]:bg-brand-selected [&_button]:font-[650]"}>
        {!needs.audience ? copy.audiences.map(label => <button key={label} onClick={() => send(label)}>{label}<ArrowRight size={15}/></button>)
        : needs.level === null ? copy.levels.map(label => <button key={label} onClick={() => send(label)}>{label}</button>)
        : goalChoices.map(i => <button key={i} onClick={() => send(copy.goals[i])}>{copy.goals[i]}</button>)}
      </div>}
    </ChatTurn>)}
  </div>;

  // 无历史的新访客从服务端首帧就显示完整入口，账户和额度检查只禁用交互。
  // 带会话编号的刷新直接使用聊天布局，避免先闪现选课入口再切换到历史消息。
  if (!booking && !scheduling && !history.length && restore === 'ready' && !failed) {
    return <section aria-labelledby="trial-title" aria-busy={loading}
      className="mx-auto max-w-[800px] pt-[clamp(24px,7svh,84px)]">
      {/* 首屏聚焦第一条消息，进入对话后再展开步骤条和历史记录。 */}
      <header className="mb-7 text-center sm:mb-9">
        <h1 id="trial-title" className="text-[clamp(27px,3vw,40px)] leading-tight font-semibold tracking-tight text-balance">{copy.hello}</h1>
        <p className="mt-3 text-[15px] text-balance text-brand-muted sm:text-base">{copy.subtitle}</p>
      </header>
      <fieldset disabled={disabled} className="mx-auto min-w-0 max-w-[720px]">
        <AdvisorComposer welcome copy={copy} onSend={send}/>
        {/* 快捷回答仍发送原始翻译文案，保证中英文学习对象识别一致。 */}
        <div className="mt-5 flex flex-wrap justify-center gap-2 sm:gap-3">
          {copy.audiences.map(label => <button key={label} type="button" onClick={() => send(label)}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-brand-line px-4 text-sm hover:border-brand-accent hover:bg-brand-panel motion-safe:transition-colors">
            {label}<ArrowRight size={15} aria-hidden="true" className="text-brand-muted"/>
          </button>)}
        </div>
      </fieldset>
      {/* 复用教材封面，固定图片区域避免解码时布局跳动。卡片展示简短说明，点击后发送完整的场景需求。 */}
      <div className="mt-9 pb-6 sm:mt-12">
        <h2 className="mb-4 text-base font-semibold">{copy.scenarioTitle}</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {(['everyday', 'workplace', 'travel'] as const).map(key => {
            const item = copy.scenarios[key];
            return <button key={key} type="button" disabled={disabled} onClick={() => send(item.message)}
              className="group flex items-center gap-4 text-left sm:flex-col sm:items-stretch sm:gap-3">
              <span className="relative block h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-brand-soft sm:h-32 sm:w-full">
                <Image src={`/images/cover-${key}.webp`} alt="" fill sizes="(max-width: 639px) 96px, 256px"
                  className="object-cover saturate-65 motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-enabled:group-hover:scale-105 dark:brightness-80"/>
              </span>
              <span className="flex-1">
                <span className="flex items-center justify-between gap-2 font-semibold">{item.title}<ArrowRight size={16} aria-hidden="true" className="text-brand-muted"/></span>
                <span className="mt-1 block text-sm leading-relaxed text-brand-muted">{item.description}</span>
              </span>
            </button>;
          })}
        </div>
      </div>
    </section>;
  }

  return <>
    <header className="mb-5 text-center">
      <h1 className="text-balance text-[clamp(25px,3vw,32px)] leading-[1.12] font-semibold tracking-[-.04em]">{copy.title}</h1>
      <p className="mt-2 text-sm text-balance text-brand-muted">{copy.subtitle}</p>
    </header>
    <ol className="mx-auto mb-5 flex w-full max-w-md shrink-0 items-center text-xs sm:mb-7 sm:text-sm">
      {copy.steps.map((label, i) => <li key={label} aria-current={i === stage ? 'step' : undefined}
        className={`flex items-center gap-1.5 text-brand-muted aria-[current=step]:font-bold aria-[current=step]:text-brand-accent
          not-first:flex-1 not-first:before:mx-1 not-first:before:h-px not-first:before:flex-1 sm:not-first:before:mx-3
          ${i <= stage ? 'before:bg-brand-action' : 'before:bg-brand-line'}`}>
        <span aria-hidden="true" className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold sm:size-7
          ${i <= stage ? 'bg-brand-action text-brand-on-action' : 'bg-brand-soft'}`}>
          {i < stage || booking ? <Check size={15}/> : i + 1}
        </span>
        {label}
      </li>)}
    </ol>
    <section ref={section} data-scheduling={scheduling ? '' : undefined}
      className="trial-panel overflow-clip rounded-3xl bg-brand-panel shadow-[0_14px_48px_var(--brand-shadow)] scroll-mt-[90px] max-[760px]:scroll-mt-[112px]"
      aria-labelledby="trial-advisor-name">
      <header className="flex flex-wrap items-center gap-3 px-[clamp(17px,3.4vw,42px)] py-3 [&_button]:ml-auto">
        <span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-brand-action text-brand-on-action">
          <AudioLines size={19}/>
        </span>
        <h2 id="trial-advisor-name" className="font-semibold">{copy.advisor}</h2>
        {/* 仅聊天阶段提供重开入口，避免在确认时段或查看回执时误清选择。 */}
        {stage !== 2 && (history.length > 0 || (loading && advisor.id)) && <button type="button" disabled={loading || busy} onClick={restart}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-sm text-brand-muted hover:bg-brand-soft hover:text-brand-accent">
          <RotateCcw size={15} aria-hidden="true"/>{copy.startOver}
        </button>}
      </header>

      {/* 排期沿用卡片外观，内容随页面展开，方便查看完整月历。 */}
      <div ref={conversation} className={scheduling ? undefined : booking ? 'trial-panel-scroll' : 'trial-panel-scroll trial-chat-scroll'}
        tabIndex={stage !== 2 ? -1 : undefined} onScroll={event => {
          if (showLatest && nearChatEnd(event.currentTarget, ready ? latestReply.current : null)) setShowLatest(false);
        }}>
        {booking ? <BookingReceipt booking={booking} copy={copy} locale={locale}
          onRestart={canBook ? restart : undefined}/>
        : scheduledTutor && ready ? <TrialBookingStep key={scheduledTutor.id} tutor={scheduledTutor} needs={{audience, level, goal}}
          slotId={selection?.slot} onSlotChange={slot => selectSchedule({tutor: scheduledTutor.id, slot})}
          locale={locale} copy={copy} account={account} onBack={() => {selectSchedule(); retry();}} onBooked={confirm}/>
        : loading ? <div className="trial-chat-content h-full overflow-hidden"><ChatSkeleton label={copy.loading}/></div>
        : restore === 'failed' ? <div className="trial-chat-content grid gap-3">
            <p role="alert">{copy.chatRestoreError}</p>
            <div className="flex flex-wrap gap-4">
              <button className={trialStyles.trialPrimary} onClick={advisor.retryRestore}>{copy.retry}</button>
              <button className={trialStyles.trialTextButton} onClick={restart}>{copy.startOver}</button>
            </div>
          </div>
        : <div className="trial-chat-content">
            {transcript}
            {failed && <button className={trialStyles.trialTextButton} onClick={() => send(failed, true)}>{copy.retry}</button>}
            {/* 与 ChatTurn 正文对齐，预留 36px 头像和 gap-2；滚动定位仍只指向标题。 */}
            <div className="ms-[calc(36px+0.5rem)]">
              <div ref={recommendations} className="[&_p]:mt-[7px] [&_p]:text-[color:var(--muted)] [&_h3]:text-[clamp(19px,_2.15vw,_27px)] [&_h3]:font-bold [&_h3]:[margin:12px_0_4px] [&_p]:text-[14px]" aria-live="polite">
                {ready ? <><h3>{copy.matchLabel}</h3><p>{copy.recommend}</p></> : null}
              </div>
              {ready && <>
                {selection && result.phase === 'ready' && !scheduledTutor && <p role="status">{copy.tutorUnavailable}</p>}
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
                    <button type="button" className={trialStyles.trialPrimary} disabled={disabled} onClick={() => openSchedule(teacher)}>{copy.book}<ArrowRight size={17}/></button>
                    <button type="button" className={trialStyles.trialTextButton} disabled={disabled} onClick={() => send(copy.compare)}>{copy.compare}</button>
                  </>}
                </div>
              </>}
            </div>
        </div>}
      </div>
      {stage !== 2 && <div className="trial-chat-footer relative">
          {showLatest && <button type="button"
            className="trial-chat-latest absolute bottom-full left-1/2 z-10 mb-2 -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border border-brand-line bg-brand-panel px-3 py-2 text-xs font-semibold text-brand-accent shadow-sm hover:bg-brand-selected"
            onClick={jumpToLatest}><ArrowDown size={14} aria-hidden="true"/>{copy.backToLatest}</button>}
          <fieldset disabled={disabled}>
            <AdvisorComposer key={advisor.id} copy={copy} onSend={send}/>
          </fieldset>
      </div>}
    </section>
  </>;
}
