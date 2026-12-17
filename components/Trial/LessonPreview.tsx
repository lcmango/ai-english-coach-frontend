import {trialStyles} from './trialStyles';
import {BookOpen} from 'lucide-react';
import type {TrialCopy} from './trialUtils';
import type {TrialDraft} from '@/types/trial';

// 预约回执只依赖已保存的预约信息，不能依赖浏览器中的聊天会话。
export default function LessonPreview({copy, needs, tutorName}: {copy: TrialCopy; needs: TrialDraft; tutorName?: string}) {
  const goal = needs.goal ?? 0;
  const steps = [
    needs.audience ? copy.audienceStyle[needs.audience === 'child' ? 0 : 1] : copy.warmupDefault,
    copy.phrases[goal] + ' · ' + copy.outlinePace[needs.level ?? 0],
    copy.recap,
  ];
  return <section className={`[&_h3]:flex [&_h3]:items-center [&_h3]:text-[clamp(19px,_2.15vw,_27px)] [&_h3]:font-bold
    [&_h3]:[margin:12px_0_4px] [margin:15px_0] rounded-[15px] bg-brand-soft overflow-hidden [padding:19px]
    [&_h3]:gap-2`}><h3><BookOpen size={19}/>{needs.goal === null ? copy.outlineSample : copy.outlineTitle}</h3>
    {tutorName && <p className={trialStyles.trialCoachingNote}>{tutorName}</p>}
    <ol className={`[&_p]:text-[color:var(--muted)] [&_p]:text-[13px] grid gap-[13px] mt-[15px] [&_li]:flex [&_li]:gap-3
      [&_li]:items-start [&_li>span]:flex-none [&_li>span]:min-w-[54px] [&_li>span]:[padding:3px_6px]
      [&_li>span]:bg-brand-selected [&_li>span]:rounded-[6px] [&_li>span]:text-[12px] [&_li>span]:text-center`}>{steps.map((step, i) => <li key={step}>
      <span>{[5, 15, 5][i]} {copy.minutes}</span><div><strong>{copy.outlineSteps[i]}</strong><p>{step}</p></div>
    </li>)}</ol></section>;
}
