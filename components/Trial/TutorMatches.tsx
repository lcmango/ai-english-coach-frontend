import {useState} from 'react';
import {trialStyles} from './trialStyles';
import {Check} from 'lucide-react';
import type {TrialCopy} from './trialUtils';
import type {Tutor} from '@/types/trial';
import {tutorSpecialties} from '@/components/Tutor/tutorSpecialties';
import TutorAvatar from './TutorAvatar';

// 保留原版老师卡和选中态，后台 UUID 用于连接选老师与后续排期。
export default function TutorMatches({tutors, selected, onSelect, copy, matchesGoal}: {
  tutors: Tutor[]; selected: string; onSelect: (id: string) => void; copy: TrialCopy; matchesGoal: (tutor: Tutor) => boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  // 打开更多后选中的老师仍可回显，避免折叠时看不到当前选择。
  const showAll = expanded || tutors.findIndex(tutor => tutor.id === selected) >= 3;
  const visible = showAll ? tutors : tutors.slice(0, 3);
  return <><div className="grid [grid-template-columns:repeat(3,minmax(0,1fr))] gap-3 [margin-block:19px] max-[650.01px]:grid-cols-1 max-[650.01px]:gap-[7px]" role="group" aria-label={copy.matchLabel}>
    {visible.map(tutor => <button type="button" className={`grid content-start justify-items-start gap-1 relative text-start [padding:15px] bg-[#f5f7f2] dark:bg-[#17352b]
      [border:2px_solid_transparent] rounded-[16px] [&[aria-pressed=true]]:[border-color:#50a476]
      [&[aria-pressed=true]]:bg-[#eff8ef] dark:[&[aria-pressed=true]]:bg-emerald-900 [&_strong]:mt-[5px] [&_strong]:text-[18px]
      [&_span:not(.trial-avatar)]:text-[color:var(--quiet)] [&_span:not(.trial-avatar)]:text-[13px]
      [&_small]:text-[color:var(--quiet)] [&_small]:text-[13px] [&_small]:mt-[6px]
      max-[650.01px]:[grid-template-columns:auto_1fr] max-[650.01px]:gap-[0_11px]
      max-[650.01px]:items-center max-[650.01px]:[&_.trial-avatar]:[grid-row:span_3]
      max-[650.01px]:[&_strong]:[margin:0] max-[650.01px]:[&_small]:[margin:0]
      max-[650.01px]:[&_small]:text-[11px]`} key={tutor.id}
      aria-pressed={tutor.id === selected} onClick={() => onSelect(tutor.id)}>
      <TutorAvatar tutor={tutor}/>
      <strong>{tutor.name}</strong><span>{tutorSpecialties(tutor, copy.goals)}</span>
      <small className="line-clamp-2">{matchesGoal(tutor) ? copy.reason : tutor.bio ?? copy.more}</small>
      {tutor.id === selected && <Check className="absolute [top:14px] [right:14px] text-[color:var(--green)]" size={16} aria-label={copy.selected}/>}
    </button>)}
  </div>
    {tutors.length > 3 && <button type="button" className={trialStyles.trialTextButton + ' mb-3'} aria-expanded={showAll}
      onClick={() => {
        if (showAll && tutors.findIndex(tutor => tutor.id === selected) >= 3) onSelect(tutors[0].id);
        setExpanded(!showAll);
      }}>{showAll ? copy.fewerTutors : copy.moreTutors}</button>}
  </>;
}
