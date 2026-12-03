import {AudioLines, BriefcaseBusiness, Globe, Headphones, MessagesSquare, Mic, UserRound} from 'lucide-react';
import type {CSSProperties} from 'react';
import type {Tutor} from '@/types/trial';
import {specialtyGoal, tutorSpecialties} from '@/components/Tutor/tutorSpecialties';

type Props = {tutors: Tutor[]; specialties: string[]; active: number; decorative?: boolean};

const icons = [MessagesSquare, Mic, Headphones, BriefcaseBusiness, Globe, AudioLines];

// 用 CSS 变量传递来自公开档案的图片，未配置头像的老师使用通用图标。
function portraitBackground(value: string | null): CSSProperties & {'--portrait': string} {
  if (value?.startsWith('/') && !value.startsWith('//')) {
    return {'--portrait': 'url(' + JSON.stringify(value) + ')'};
  }
  if (value) {
    try {
      const url = new URL(value);
      if (url.protocol === 'https:' || url.protocol === 'http:') {
        return {'--portrait': 'url(' + JSON.stringify(url.href) + ')'};
      }
    } catch { /* 无效头像地址由通用图标兜底。 */ }
  }
  return {'--portrait': 'none'};
}

// 轮播最多显示中央及两侧卡位。后台老师多于六位时，其他老师仍可通过轮播浏览。
export default function TeacherCards({tutors, specialties, active, decorative = false}: Props) {
  const count = tutors.length;
  const center = Math.floor((count - 1) / 2);
  return <div className="teacher-stage" aria-hidden={decorative || undefined}>
    {tutors.map((tutor, index) => {
      const offset = (index - active + center + count) % count - center;
      if (offset < -2 || offset > 3) return null;
      const portrait = portraitBackground(tutor.avatar_url);
      const Icon = icons[specialtyGoal(tutor.specialties[0]) ?? -1] ?? UserRound;
      return <div key={tutor.id} className="teacher-card" data-offset={offset}
        aria-hidden={offset !== 0} style={portrait}>
        {portrait['--portrait'] === 'none' &&
          <UserRound aria-hidden="true" className="absolute left-1/2 top-[40%] size-1/4 -translate-x-1/2 -translate-y-1/2 text-brand-mint"/>}
        {!decorative && <div className="teacher-caption">
          <span className="teacher-track-icon"><Icon aria-hidden="true"/></span>
          <div className="min-w-0">
            <h3>{tutor.name}</h3>
            <p className="line-clamp-2">{tutorSpecialties(tutor, specialties)}</p>
          </div>
        </div>}
      </div>;
    })}
  </div>;
}
