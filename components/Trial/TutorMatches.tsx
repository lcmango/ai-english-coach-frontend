import {styles} from '@/lib/ui-styles';
import {Check} from 'lucide-react';
import {teachers} from '@/lib/teachers';
import type {TrialCopy} from '@/lib/trial';

// 推荐卡复用首页头像，以授课方向比较示例老师；选中的老师传给后续排期。
export default function TutorMatches({indices, selected, onSelect, copy, tracks}: {
  indices: number[]; selected: number; onSelect: (teacher: number) => void; copy: TrialCopy; tracks: string[];
}) {
  return <div className="grid [grid-template-columns:repeat(3,minmax(0,1fr))] gap-3 [margin-block:19px] max-[650.01px]:grid-cols-1 max-[650.01px]:gap-[7px]" role="group" aria-label={copy.matchLabel}>
    {indices.map((index, rank) => <button type="button" className={`grid content-start justify-items-start gap-1 relative text-start [padding:15px] bg-[#f5f7f2]
      [border:2px_solid_transparent] rounded-[16px] [&[aria-pressed=true]]:[border-color:#50a476]
      [&[aria-pressed=true]]:bg-[#eff8ef] [&_strong]:mt-[5px] [&_strong]:text-[18px]
      [&_span:not(.trial-avatar)]:text-[color:var(--quiet)] [&_span:not(.trial-avatar)]:text-[13px]
      [&_small]:text-[color:var(--quiet)] [&_small]:text-[13px] [&_small]:mt-[6px]
      max-[650.01px]:[grid-template-columns:auto_1fr] max-[650.01px]:gap-[0_11px]
      max-[650.01px]:items-center max-[650.01px]:[&_.trial-avatar]:[grid-row:span_3]
      max-[650.01px]:[&_strong]:[margin:0] max-[650.01px]:[&_small]:[margin:0]
      max-[650.01px]:[&_small]:text-[11px]`} key={index}
      aria-pressed={index === selected} onClick={() => onSelect(index)}>
      <span className={styles.trialAvatar} style={{backgroundImage: 'url(/images/' + teachers[index].portrait + '.webp)'}}/>
      <strong>{teachers[index].name}</strong><span>{tracks[index]}</span>
      <small>{rank === 0 ? copy.reason : copy.more}</small>
      {index === selected && <Check className="absolute [top:14px] [right:14px] text-[color:var(--green)]" size={16} aria-label={copy.selected}/>}
    </button>)}
  </div>;
}
