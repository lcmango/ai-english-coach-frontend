import {AudioLines, BriefcaseBusiness, Globe, Headphones, MessagesSquare, Mic} from 'lucide-react';
import {teachers} from '@/lib/teachers';
import type {CSSProperties} from 'react';

type Props = {
  tracks: string[];
  active: number;
  placeholder: string;
  decorative?: boolean;
};

// 图标与师资方向一一对应，肖像和姓名由共享档案提供。
const icons = [Globe, BriefcaseBusiness, MessagesSquare, AudioLines, Mic, Headphones];

// 当前卡片在中央。六张卡时左侧两张、右侧三张，翻页时循环映射卡位。
export default function TeacherCards({tracks, active, placeholder, decorative = false}: Props) {
  const center = Math.floor((tracks.length - 1) / 2);

  return <div className="teacher-stage" aria-hidden={decorative || undefined}>
    {tracks.map((track, index) => {
      const {name, portrait} = teachers[index];
      const Icon = icons[index];
      const offset = (index - active + center + tracks.length) % tracks.length - center;
      return <div key={name} className="teacher-card" data-offset={offset}
        aria-hidden={offset !== 0} style={{'--portrait': `url(/images/${portrait}.webp)`} as CSSProperties}>
        {!decorative && <>
          {offset === 0 && <span className="teacher-badge" aria-hidden="true">{placeholder}</span>}
          <div className="teacher-caption">
            <span className="teacher-track-icon"><Icon aria-hidden="true"/></span>
            <div><h3>{name}</h3><p>{track}</p></div>
          </div>
        </>}
      </div>;
    })}
  </div>;
}
