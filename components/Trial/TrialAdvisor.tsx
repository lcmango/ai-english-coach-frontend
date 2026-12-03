'use client';

import {styles} from '@/lib/ui-styles';
import {Fragment, useEffect, useRef, useState} from 'react';
import {ArrowLeft, ArrowRight, BookOpen, Check, Headphones, MessagesSquare} from 'lucide-react';
import {emptyNeeds, matchTeachers, parseNeeds, readBooking, type Booking, type Needs, type TrialCopy} from '@/lib/trial';
import {teachers} from '@/lib/teachers';
import AdvisorComposer from './AdvisorComposer';
import BookingReceipt from './BookingReceipt';
import LessonPreview from './LessonPreview';
import TrialSchedule from './TrialSchedule';
import TutorMatches from './TutorMatches';

type Exchange = {question?: string; user: string; advisor: string};
type View = 'sample' | 'outline' | null;
const bookingKey = 'popcorn.trial-booking.v1';
// 旧版用户刷新页面时仍能恢复此前的预约演示。
const legacyBookingKey = 'peiyu.trial-booking.v1';

// 对话负责收集需求和串起各阶段。试听、排期和回执各自管理内部交互。
export default function TrialAdvisor({copy, tracks, locale}: {copy: TrialCopy; tracks: string[]; locale: string}) {
  const [needs, setNeeds] = useState<Needs>(emptyNeeds);
  const [history, setHistory] = useState<Exchange[]>([]);
  const [teacherChoice, setTeacherChoice] = useState<number | null>(null);
  const [view, setView] = useState<View>(null);
  const [scheduling, setScheduling] = useState(false);
  const [booking, setBooking] = useState<Booking | null>(null);
  const section = useRef<HTMLElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const ready = needs.audience !== null && needs.level !== null && needs.goal !== null;
  // 少儿入口优先展示口语、发音、听力和旅行主题，仍可通过输入框说明其他目标。
  const goalChoices = needs.audience === 'child' ? [0, 1, 2, 4] : copy.goals.map((_, index) => index);
  const indices = matchTeachers(needs);
  const teacher = teacherChoice !== null && indices.includes(teacherChoice) ? teacherChoice : indices[0];
  const stage = booking || scheduling ? 2 : ready ? 1 : 0;
  const prompt = !needs.audience ? copy.hello : needs.level === null ? copy.levelPrompt : copy.goalPrompt;

  // 使用会话存储恢复回执。隐私模式禁用存储时，当前页面仍可走完演示流程。
  useEffect(() => {
    try {
      const saved = readBooking(sessionStorage.getItem(bookingKey) ?? sessionStorage.getItem(legacyBookingKey), teachers.length);
      if (saved) {setNeeds(saved.needs); setBooking(saved);}
    } catch { /* 存储不可用时从咨询入口开始。 */ }
  }, []);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [history]);

  function append(user: string, advisor = '', question?: string) {
    setHistory(previous => [...previous, {question, user, advisor}]);
  }
  function answer(update: Partial<Needs>, text: string) {
    append(text, '', ready ? undefined : prompt);
    setNeeds(current => ({...current, ...update}));
    setTeacherChoice(null);
    setView(null);
  }
  function restart() {
    try {sessionStorage.removeItem(bookingKey); sessionStorage.removeItem(legacyBookingKey);} catch { /* 本地状态始终可重置。 */ }
    setNeeds(emptyNeeds); setTeacherChoice(null); setHistory([]); setBooking(null); setScheduling(false); setView(null);
  }
  function openSchedule() {
    setView(null);
    setScheduling(true);
    section.current?.scrollIntoView({block: 'start'});
  }
  function confirm(time: number) {
    const result = {teacher, time, needs};
    try {sessionStorage.setItem(bookingKey, JSON.stringify(result));} catch { /* 当前会话仍展示回执。 */ }
    setBooking(result);
    setScheduling(false);
    section.current?.scrollIntoView({block: 'start'});
  }
  function compare(text: string) {
    append(text, [copy.compareIntro, ...indices.map(i => teachers[i].name + ' · ' + tracks[i] + ' — ' + copy.teacherDetails[i])].join('\n'));
  }

  // 快捷按钮和自由输入共用同一份需求及推荐结果；帮助回复只覆盖演示已实现的能力。
  function send(text: string) {
    if (ready && /区别|对比|比较|difference|compare/i.test(text)) {compare(text); return;}
    if (/大纲|outline/i.test(text)) {append(text); setView('outline'); return;}
    if (/试听示例|课堂|片段|sample|preview/i.test(text)) {append(text); setView('sample'); return;}
    const mentioned = indices.find(index => text.toLowerCase().includes(teachers[index].name.toLowerCase()));
    if (ready && /时间|预约|排期|book|schedule|time slot/i.test(text)) {
      if (mentioned !== undefined) setTeacherChoice(mentioned);
      append(text); openSchedule(); return;
    }
    if (ready && (mentioned !== undefined || /为什么|为何|适合|why|recommend/i.test(text))) {
      const index = mentioned ?? teacher;
      append(text, teachers[index].name + ' · ' + tracks[index] + '\n' + copy.teacherDetails[index]);
      return;
    }
    const update = parseNeeds(text);
    if (Object.keys(update).length) {answer(update, text); return;}
    append(text, copy.help);
  }

  return <section ref={section} className="bg-[#fff] rounded-[25px] [box-shadow:0_18px_55px_#143b2420] overflow-hidden [scroll-margin:16px]" aria-labelledby="trial-advisor-name">
    <header className={`flex items-center [padding:19px_clamp(17px,_3.4vw,_42px)] gap-3 [border-bottom:1px_solid_var(--line)]
      [&_h2]:text-[17px] [&_h2]:font-[720] [&_h2]:leading-[1.2] [&_small]:inline-flex [&_small]:items-center
      [&_small]:gap-[5px] [&_small]:text-[color:var(--quiet)] [&_small]:text-[12px] [&_small_i]:w-[6px]
      [&_small_i]:h-[6px] [&_small_i]:rounded-full [&_small_i]:bg-[#49a472] max-[650.01px]:flex-wrap`}><span className="grid place-items-center w-[43px] h-[43px] rounded-[15px] [background:var(--forest)] text-[#b6f9cb]"><MessagesSquare size={23} aria-hidden="true"/></span>
      <div><h2 id="trial-advisor-name">{copy.advisor}</h2><small><i/>{copy.demo}</small></div>
      <ol className={`flex items-center [&_li]:flex [&_li]:items-center ml-auto gap-[14px] [&_li]:gap-[5px]
        [&_li]:text-[12px] [&_li]:text-[#64736c] [&_li]:whitespace-nowrap [&_span]:grid
        [&_span]:place-items-center [&_span]:w-[21px] [&_span]:h-[21px] [&_span]:rounded-full
        [&_span]:bg-[#eef1ed] [&_span]:text-[11px] [&_[data-reached=true]_span]:text-white
        [&_[data-reached=true]_span]:[background:var(--green)] [&_[aria-current]]:font-bold
        [&_[aria-current]]:text-[color:var(--green)] max-[650.01px]:[flex-basis:100%]
        max-[650.01px]:[margin-left:0] max-[650.01px]:justify-between`}>{copy.steps.map((label, i) => <li key={label} aria-current={i === stage ? 'step' : undefined} data-reached={i <= stage}>
        <span>{i < stage || booking ? <Check size={12}/> : i + 1}</span>{label}</li>)}</ol>
    </header>

    {booking ? <BookingReceipt booking={booking} copy={copy} locale={locale} onRestart={restart}/>
    : scheduling ? <div className={styles.trialBody}>
      <button className={styles.trialTextButton} onClick={() => setScheduling(false)}><ArrowLeft size={16}/>{copy.changeTeacher}</button>
      <div className="flex items-center [&_p]:text-[color:var(--quiet)] [&_p]:text-[13px] [margin-block:14px] gap-3"><span className={styles.trialAvatar} style={{backgroundImage: 'url(/images/' + teachers[teacher].portrait + '.webp)'}}/>
        <div><strong>{teachers[teacher].name}</strong><p>{tracks[teacher]} · {copy.sampleLabel}</p></div></div>
      <TrialSchedule teacher={teacher} locale={locale} copy={copy} onConfirm={confirm}/>
    </div> : <div className={styles.trialBody}>
      {history.length === 0 && <div className={`grid [grid-template-columns:1.4fr_1fr] min-h-[210px] bg-[#133f34] text-[#effcf2] rounded-[18px]
        overflow-hidden [&>div:first-child]:[padding:clamp(18px,_2.8vw,_32px)] [&>div:first-child]:self-center
        [&_h3]:text-[clamp(20px,_2.35vw,_30px)] [&_h3]:font-[680] [&_h3]:leading-[1.2]
        [&_h3]:[margin:12px_0_8px] [&_h3]:text-balance [&_p]:text-[#c5dbd0] [&_p]:text-[14px]
        max-[650.01px]:[grid-template-columns:1.5fr_.8fr] max-[650.01px]:min-h-[170px]`}>
        <div><span className="grid place-items-center w-[43px] h-[43px] rounded-[15px] w-[34px] h-[34px] rounded-[11px] text-[#bbf8d5] bg-[#caffd71d]"><Headphones size={20}/></span><h3>{copy.hello}</h3><p>{copy.introText}</p></div>
        <div className="[background:linear-gradient(90deg,#133f34,transparent_32%),url('/images/portrait-conversation.webp')_center_34%_/_cover]" aria-hidden="true"/></div>}
      {history.length > 0 && <div ref={log} className="grid gap-[10px] max-h-[260px] overflow-y-auto [padding:3px_7px_10px_0]" role="log" aria-label={copy.advisor} aria-live="polite">
        {history.map((message, index) => <Fragment key={index}>
          {message.question && <p className={styles.trialAdvisorBubble}>{message.question}</p>}
          <p className="w-fit max-w-[85%] [padding:9px_14px] rounded-[15px] text-[14px] whitespace-pre-line wrap-anywhere justify-self-end bg-[#dff5e7] text-[#175a40]"><span className="sr-only">{copy.you} </span>{message.user}</p>
          {message.advisor && <p className={styles.trialAdvisorBubble}>{message.advisor}</p>}
        </Fragment>)}
      </div>}
      <div className="[&_p]:mt-[7px] [&_p]:text-[color:var(--quiet)] [&_h3]:text-[clamp(19px,_2.15vw,_27px)] [&_h3]:font-bold [&_h3]:[margin:12px_0_4px] [&_p]:text-[14px]" aria-live="polite">
        {ready ? <><h3>{copy.matchLabel}</h3><p>{copy.recommend}</p></> : history.length > 0 && <h3>{prompt}</h3>}
      </div>
      {!ready && <div className={styles.trialChips + " " + "mt-[18px] [&_button]:bg-[#dcf4e3] [&_button]:font-[650]"}>
        {!needs.audience ? copy.audiences.map((label, i) => <button key={label} onClick={() => answer({audience: i === 0 ? 'child' : 'adult'}, label)}>{label}<ArrowRight size={15}/></button>)
        : needs.level === null ? copy.levels.map((label, i) => <button key={label} onClick={() => answer({level: i}, label)}>{label}</button>)
        : goalChoices.map(i => <button key={i} onClick={() => answer({goal: i}, copy.goals[i])}>{copy.goals[i]}</button>)}
      </div>}
      {ready && <>
        <TutorMatches indices={indices} selected={teacher} onSelect={setTeacherChoice} copy={copy} tracks={tracks}/>
        <div className="flex items-center flex-wrap gap-[10px] mb-[18px]"><button className={styles.trialPrimary} onClick={openSchedule}>{copy.book}<ArrowRight size={17}/></button>
          <button className={styles.trialTextButton} onClick={() => compare(copy.compare)}>{copy.compare}</button>
          <button className={styles.trialTextButton} onClick={restart}>{copy.startOver}</button></div>
      </>}
      <div className={`flex items-center [&_button]:flex [&_button]:items-center flex-wrap gap-[10px]
        [&_button]:justify-center [&_button]:gap-[7px] [&_button]:[padding:9px_15px] [&_button]:rounded-full
        [&_button]:bg-[#eef5ee] [&_button]:text-[color:var(--forest)] [&_button]:text-[14px]
        [&_button:hover]:bg-[#d0ead9] [&_[aria-expanded=true]]:bg-[#d0ead9] mt-[18px] [&_button]:bg-[#f2f5f1]`}>
        <button aria-expanded={view === 'sample'} onClick={() => setView(view === 'sample' ? null : 'sample')}><Headphones size={16}/>{copy.sample}</button>
        <button aria-expanded={view === 'outline'} onClick={() => setView(view === 'outline' ? null : 'outline')}><BookOpen size={16}/>{copy.outline}</button>
      </div>
      {view && <LessonPreview view={view} copy={copy} needs={needs} teacher={ready ? teacher : undefined}/>}
      <AdvisorComposer copy={copy} locale={locale} onSend={send}/>
    </div>}
  </section>;
}
