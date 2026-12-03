'use client';

import {styles} from '@/lib/ui-styles';
import {useEffect, useRef, useState} from 'react';
import {BookOpen, Volume2, Square} from 'lucide-react';
import {teachers} from '@/lib/teachers';
import type {Needs, TrialCopy} from '@/lib/trial';

// 示例台词是课程素材，两个界面语言都展示英文原句。
const dialogues = [
  ['What would you like to order?', 'I’d like a small coffee, please.'],
  ['Which word sounds stronger in “green tea”?', 'Let me listen and say it again: green tea.'],
  ['Let’s meet at the library at a quarter past three.', 'At the library at three fifteen, right?'],
  ['What would you suggest for our next meeting?', 'I suggest we start with the project timeline.'],
  ['Excuse me, which platform is the train to Oxford on?', 'Platform four. It’s just past the ticket office.'],
  ['Could you tell me about a project you worked on?', 'I helped my team organise a community event.'],
];
// 路由单独访问时也能加载封面。类名完整声明，供 Tailwind 在构建时扫描。
const everydayCover = "bg-[url('/images/cover-everyday.webp')]";
const workplaceCover = "bg-[url('/images/cover-workplace.webp')]";
const covers = [
  everydayCover, everydayCover, "bg-[url('/images/cover-technology.webp')]",
  workplaceCover, "bg-[url('/images/cover-travel.webp')]", workplaceCover,
];

// 文本和朗读共享同一份台词。离开预览时取消本组件发起的朗读。
export default function LessonPreview({view, copy, needs, teacher}: {view: 'sample' | 'outline'; copy: TrialCopy; needs: Needs; teacher?: number}) {
  const goal = needs.goal ?? 0;
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);
  const current = useRef<SpeechSynthesisUtterance | null>(null);
  useEffect(() => {
    setPlaying(false);
    setError(false);
    return () => {
      if (current.current) {
        current.current.onend = null;
        current.current.onerror = null;
        current.current = null;
        window.speechSynthesis.cancel();
      }
    };
  }, [goal, view]);

  function listen() {
    if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {setError(true); return;}
    if (playing) {
      current.current = null;
      window.speechSynthesis.cancel();
      setPlaying(false);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(dialogues[goal].join(' '));
    utterance.lang = 'en-US';
    utterance.rate = needs.level === 0 ? .82 : .95;
    utterance.onend = () => {if (current.current === utterance) {current.current = null; setPlaying(false);}};
    utterance.onerror = () => {if (current.current === utterance) {current.current = null; setPlaying(false); setError(true);}};
    current.current = utterance;
    setError(false);
    setPlaying(true);
    try { window.speechSynthesis.speak(utterance); }
    catch { current.current = null; setPlaying(false); setError(true); }
  }

  if (view === 'outline') {
    const steps = [
      needs.audience ? copy.audienceStyle[needs.audience === 'child' ? 0 : 1] : copy.warmupDefault,
      copy.phrases[goal] + ' · ' + copy.outlinePace[needs.level ?? 0],
      copy.recap,
    ];
    return <section className={`[&_h3]:flex [&_h3]:items-center [&_h3]:text-[clamp(19px,_2.15vw,_27px)] [&_h3]:font-bold
      [&_h3]:[margin:12px_0_4px] [margin:15px_0] rounded-[15px] bg-[#f0f5ee] overflow-hidden [padding:19px]
      [&_h3]:gap-2`}><h3><BookOpen size={19}/>{needs.goal === null ? copy.outlineSample : copy.outlineTitle}</h3>
      {teacher !== undefined && <p className={styles.trialCoachingNote}>{teachers[teacher].name} · {copy.teacherDetails[teacher]}</p>}
      <ol className={`[&_p]:text-[color:var(--quiet)] [&_p]:text-[13px] grid gap-[13px] mt-[15px] [&_li]:flex [&_li]:gap-3
        [&_li]:items-start [&_li>span]:flex-none [&_li>span]:min-w-[54px] [&_li>span]:[padding:3px_6px]
        [&_li>span]:bg-[#daecdc] [&_li>span]:rounded-[6px] [&_li>span]:text-[12px] [&_li>span]:text-center`}>{steps.map((step, i) => <li key={step}>
        <span>{[5, 15, 5][i]} {copy.minutes}</span><div><strong>{copy.outlineSteps[i]}</strong><p>{step}</p></div>
      </li>)}</ol></section>;
  }
  return <section className={`[&_h3]:text-[clamp(19px,_2.15vw,_27px)] [&_h3]:font-bold [&_h3]:[margin:12px_0_4px] [margin:15px_0]
    rounded-[15px] bg-[#f0f5ee] overflow-hidden grid [grid-template-columns:.7fr_1.3fr]
    [&>div:last-child]:[padding:19px] [&_small]:text-[color:var(--quiet)] [&_small]:text-[13px]
    [&_h3]:mt-[3px] [&_h3]:text-[20px] max-[650.01px]:grid-cols-1`}>
    <div className={"min-h-[160px] bg-center bg-cover max-[650.01px]:min-h-[115px] " + covers[goal]} aria-hidden="true"/>
    <div><small>{copy.sampleNote}</small><h3>{copy.phrases[goal]}</h3>
      {teacher !== undefined && <p className={styles.trialCoachingNote}>{teachers[teacher].name} · {copy.teacherDetails[teacher]}</p>}
      <div className="[margin:10px_0] text-[14px] [&_p+p]:mt-1" lang="en">{dialogues[goal].map(line => <p key={line}>{line}</p>)}</div>
      <button className={styles.trialTextButton} onClick={listen}>{playing ? <Square size={15}/> : <Volume2 size={16}/>} {playing ? copy.stop : copy.listen}</button>
      {error && <p role="status">{copy.speechError}</p>}
    </div></section>;
}
