'use client';

import {ArrowUpRight} from 'lucide-react';
import {useHomeTutors} from './HomeTutors';
import TeacherCards from './TeacherCards';

export default function TeacherPreview({label, specialties}: {label: string; specialties: string[]}) {
  const {result} = useHomeTutors();
  const tutors = result.phase === 'ready' ? result.data : [];
  return <a className="teacher-teaser relative block min-w-0 rounded-[22px] bg-[#143b2e80] px-[26px] py-[15px] transition-colors hover:bg-[#245542aa] max-[720.01px]:px-[17px]"
    href="#teachers">
    <span className="absolute right-[18px] top-[-16px] z-3 flex items-center gap-[7px] rounded-full bg-[#104233] px-4 py-[7px] text-[13px] font-[650] text-[#e4fff2]">
      {label}<ArrowUpRight size={16} aria-hidden="true"/>
    </span>
    {/* 页面加载时保留卡片区域的尺寸。老师接口为空或失败时仍可进入下方师资区查看状态。 */}
    {tutors.length > 0
      ? <TeacherCards tutors={tutors} specialties={specialties} active={Math.floor((tutors.length - 1) / 2)} decorative/>
      : <div className="teacher-stage" aria-hidden="true"/>}
  </a>;
}
