'use client';

import {trialStyles} from './trialStyles';
import {Fragment, useEffect, useRef, useState} from 'react';
import {ArrowRight, BookOpen, Check, Headphones, MessagesSquare} from 'lucide-react';
import {emptyNeeds, parseNeeds, type TrialCopy} from './trialUtils';
import {useTutors} from '@/stores/trialStore';
import type {TrialBooking, TrialDraft, Tutor} from '@/types/trial';
import {specialtyGoal, tutorSpecialties} from '@/components/Tutor/tutorSpecialties';
import type {AccountMessages} from '@/i18n/messages';
import AdvisorComposer from './AdvisorComposer';
import BookingReceipt from './BookingReceipt';
import LessonPreview from './LessonPreview';
import MyBookings from './MyBookings';
import TrialBookingStep from './TrialBookingStep';
import TutorMatches from './TutorMatches';

type Exchange = {question?: string; user: string; advisor: string};
type View = 'sample' | 'outline' | null;

// 保留原有顾问、老师推荐、独立排期和回执四种界面。仅由真实接口提供老师和预约数据。
export default function TrialAdvisor({copy, account, locale}: {copy: TrialCopy; account: AccountMessages; locale: string}) {
  const {result, retry} = useTutors();
  const [needs, setNeeds] = useState<TrialDraft>(emptyNeeds);
  const [history, setHistory] = useState<Exchange[]>([]);
  const [teacherChoice, setTeacherChoice] = useState<string | null>(null);
  const [view, setView] = useState<View>(null);
  const [scheduledTutor, setScheduledTutor] = useState<Tutor | null>(null);
  const [booking, setBooking] = useState<TrialBooking | null>(null);
  const [showBookings, setShowBookings] = useState(false);
  const section = useRef<HTMLElement>(null);
  const conversation = useRef<HTMLDivElement>(null);
  const latestReply = useRef<HTMLParagraphElement>(null);
  const recommendations = useRef<HTMLDivElement>(null);
  const {audience, level, goal} = needs;
  const ready = audience !== null && level !== null && goal !== null;
  const goalChoices = audience === 'child' ? [0, 1, 2, 4] : copy.goals.map((_, index) => index);
  const allTutors = result.phase === 'ready' ? result.data : [];
  const matchesGoal = (tutor: Tutor) => goal !== null && tutor.specialties.some(code => specialtyGoal(code) === goal);
  // 保留原版三张推荐卡，优先匹配学习目标，其余已上架老师仍可查看。
  const tutors = [...allTutors].sort((left, right) => Number(matchesGoal(right)) - Number(matchesGoal(left)));
  const teacher = tutors.find(tutor => tutor.id === teacherChoice) ?? tutors[0];
  const stage = booking || scheduledTutor ? 2 : ready ? 1 : 0;
  const prompt = !audience ? copy.hello : level === null ? copy.levelPrompt : copy.goalPrompt;

  useEffect(() => {
    // 桌面聊天跟随最新内容，窄屏对话区域随页面展开，不创建第二条滚动条。
    const area = conversation.current;
    if (area && !ready) area.scrollTop = area.scrollHeight;
  }, [history, ready, view]);

  useEffect(() => {
    // 选老师后仍可追问，最新顾问回复留在连贯的聊天记录里。
    if (ready) latestReply.current?.scrollIntoView({block: 'nearest'});
  }, [history, ready]);

  useEffect(() => {
    // 先切换内容，再在同一个滚动区定位排期、回执或推荐老师。
    if (booking || scheduledTutor) {
      if (conversation.current) conversation.current.scrollTop = 0;
      section.current?.scrollIntoView({block: 'nearest'});
    } else if (ready && !showBookings) {
      recommendations.current?.scrollIntoView({block: 'start'});
    }
  }, [booking, scheduledTutor, ready, showBookings]);

  function append(user: string, advisor = '', question?: string) {
    setHistory(previous => [...previous, {question, user, advisor}]);
  }
  function answer(update: Partial<TrialDraft>, text: string) {
    append(text, '', ready ? undefined : prompt);
    setNeeds(current => ({...current, ...update}));
    setTeacherChoice(null);
    setView(null);
  }
  function restart() {
    setNeeds(emptyNeeds);
    setTeacherChoice(null);
    setHistory([]);
    setBooking(null);
    setScheduledTutor(null);
    setView(null);
  }
  function openSchedule(tutor: Tutor) {
    setTeacherChoice(tutor.id);
    setView(null);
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

  // 聊天仅解析学习需求和原有快捷指令。推荐和预约均使用已发布的真实老师。
  function send(text: string) {
    if (ready && tutors.length && /区别|对比|比较|difference|compare/i.test(text)) {compare(text); return;}
    if (/大纲|outline/i.test(text)) {append(text); setView('outline'); return;}
    if (/试听示例|课堂|片段|sample|preview/i.test(text)) {append(text); setView('sample'); return;}
    const mentioned = tutors.find(tutor => text.toLowerCase().includes(tutor.name.toLowerCase()));
    const choice = mentioned ?? teacher;
    if (ready && choice && /时间|预约|排期|book|schedule|time slot/i.test(text)) {
      append(text); openSchedule(choice); return;
    }
    if (ready && choice && (mentioned || /为什么|为何|适合|why|recommend/i.test(text))) {
      append(text, [choice.name, tutorSpecialties(choice, copy.goals), choice.bio].filter(Boolean).join('\n'));
      return;
    }
    const update = parseNeeds(text);
    if (Object.keys(update).length) {answer(update, text); return;}
    append(text, copy.help);
  }

  const transcript = <div className="grid gap-2" role="log" aria-label={copy.advisor} aria-live="polite">
    {history.map((message, index) => <Fragment key={index}>
      {message.question && <p className={trialStyles.trialAdvisorBubble}>{message.question}</p>}
      <p className="w-fit max-w-[85%] [padding:8px_12px] rounded-[15px] text-[14px] whitespace-pre-line wrap-anywhere justify-self-end bg-[#dff5e7] text-[#175a40] dark:bg-emerald-800 dark:text-emerald-50"><span className="sr-only">{copy.you} </span>{message.user}</p>
      {message.advisor && <p ref={index === history.length - 1 ? latestReply : undefined}
        className={trialStyles.trialAdvisorBubble + ' trial-scroll-target'}>{message.advisor}</p>}
    </Fragment>)}
  </div>;

  if (showBookings) {
    return <div className="trial-panel trial-panel-scroll">
      <MyBookings copy={copy} account={account} locale={locale} onBack={() => setShowBookings(false)}/>
    </div>;
  }

  return <section ref={section} className="trial-panel bg-white dark:bg-[#102a24] rounded-[25px] [box-shadow:0_18px_55px_#143b2420] overflow-hidden scroll-mt-[90px] max-[760px]:scroll-mt-[112px]" aria-labelledby="trial-advisor-name">
    <header className={`flex items-center [padding:12px_clamp(17px,_3.4vw,_42px)] gap-3
      [&_h2]:text-[17px] [&_h2]:font-[720] [&_h2]:leading-[1.2] max-[650.01px]:flex-wrap`}><span className="grid place-items-center size-9 rounded-xl bg-[#104533] text-[#b6f9cb]"><MessagesSquare size={23} aria-hidden="true"/></span>
      <div><h2 id="trial-advisor-name">{copy.advisor}</h2></div>
      <ol className={`flex items-center [&_li]:flex [&_li]:items-center ml-auto gap-[14px] [&_li]:gap-[5px]
        [&_li]:text-[12px] [&_li]:text-[#64736c] dark:[&_li]:text-emerald-100/75 [&_li]:whitespace-nowrap [&_span]:grid
        [&_span]:place-items-center [&_span]:w-[21px] [&_span]:h-[21px] [&_span]:rounded-full
        [&_span]:bg-[#eef1ed] dark:[&_span]:bg-emerald-950 [&_span]:text-[11px] [&_[data-reached=true]_span]:text-white dark:[&_[data-reached=true]_span]:text-emerald-950
        [&_[data-reached=true]_span]:[background:var(--green)] [&_[aria-current]]:font-bold
        [&_[aria-current]]:text-[color:var(--green)] max-[650.01px]:[flex-basis:100%]
        max-[650.01px]:[margin-left:0] max-[650.01px]:justify-between`}>{copy.steps.map((label, i) => <li key={label} aria-current={i === stage ? 'step' : undefined} data-reached={i <= stage}>
        <span>{i < stage || booking ? <Check size={12}/> : i + 1}</span>{label}</li>)}</ol>
    </header>

    {/* 聊天、老师、排期和回执共用卡片里唯一的滚动容器。 */}
    <div ref={conversation} className="trial-panel-scroll">
      {booking ? <BookingReceipt booking={booking} copy={copy} locale={locale} onRestart={restart}/>
      : scheduledTutor && ready ? <TrialBookingStep key={scheduledTutor.id} tutor={scheduledTutor} needs={{audience, level, goal}}
        locale={locale} copy={copy} account={account} onBack={() => {setScheduledTutor(null); retry();}} onBooked={confirm}/>
      : <div className="trial-chat-content">
          {history.length === 0 && <div className={`grid [grid-template-columns:1.4fr_1fr] min-h-[172px] bg-[#133f34] text-[#effcf2] rounded-[18px]
            overflow-hidden [&>div:first-child]:[padding:clamp(14px,_2vw,_24px)] [&>div:first-child]:self-center
            [&_h3]:text-[clamp(20px,_2.35vw,_30px)] [&_h3]:font-[680] [&_h3]:leading-[1.2]
            [&_h3]:[margin:12px_0_8px] [&_h3]:text-balance [&_p]:text-[#c5dbd0] [&_p]:text-[14px]
            max-[650.01px]:[grid-template-columns:1.5fr_.8fr] max-[650.01px]:min-h-[150px]`}>
            <div><span className="grid place-items-center size-[34px] rounded-[11px] text-[#bbf8d5] bg-[#caffd71d]"><Headphones size={20}/></span><h3>{copy.hello}</h3><p>{copy.introText}</p></div>
            <div className="[background:linear-gradient(90deg,#133f34,transparent_32%),url('/images/portrait-conversation.webp')_center_34%_/_cover]" aria-hidden="true"/></div>}
          {history.length > 0 && transcript}
          <div ref={recommendations} className="trial-scroll-target [&_p]:mt-[7px] [&_p]:text-[color:var(--quiet)] [&_h3]:text-[clamp(19px,_2.15vw,_27px)] [&_h3]:font-bold [&_h3]:[margin:12px_0_4px] [&_p]:text-[14px]" aria-live="polite">
            {ready ? <><h3>{copy.matchLabel}</h3><p>{copy.recommend}</p></> : history.length > 0 && <h3>{prompt}</h3>}
          </div>
          {!ready && <div className={trialStyles.trialChips + " " + "mt-3 [&_button]:bg-[#dcf4e3] dark:[&_button]:bg-emerald-900 [&_button]:font-[650]"}>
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
              <button type="button" className={trialStyles.trialTextButton} onClick={restart}>{copy.startOver}</button>
            </div>
          </>}
          <div className={`flex items-center [&_button]:flex [&_button]:items-center flex-wrap gap-[10px]
            [&_button]:justify-center [&_button]:gap-[7px] [&_button]:[padding:9px_15px] [&_button]:rounded-full
            [&_button]:bg-[#eef5ee] [&_button]:text-[color:var(--forest)] [&_button]:text-[14px]
            [&_button:hover]:bg-[#d0ead9] [&_[aria-expanded=true]]:bg-[#d0ead9] mt-3 [&_button]:bg-[#f2f5f1] dark:[&_button]:bg-emerald-950 dark:[&_button:hover]:bg-emerald-900 dark:[&_[aria-expanded=true]]:bg-emerald-900`}>
            <button aria-expanded={view === 'sample'} onClick={() => setView(view === 'sample' ? null : 'sample')}><Headphones size={16}/>{copy.sample}</button>
            <button aria-expanded={view === 'outline'} onClick={() => setView(view === 'outline' ? null : 'outline')}><BookOpen size={16}/>{copy.outline}</button>
          </div>
          {view && <LessonPreview view={view} copy={copy} needs={needs} tutorName={ready ? teacher?.name : undefined}/>}
      </div>}
    </div>
    {stage !== 2 && <div className="trial-chat-footer">
        <AdvisorComposer copy={copy} locale={locale} onSend={send}/>
        <button type="button" className={trialStyles.trialTextButton + ' mt-1'} onClick={() => setShowBookings(true)}>{copy.myBookings}</button>
    </div>}
  </section>;
}
