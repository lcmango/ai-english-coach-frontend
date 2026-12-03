import {UserRound} from 'lucide-react';
import {trialStyles} from './trialStyles';
import type {Tutor} from '@/types/trial';

// 老师头像使用后台档案。未填写时使用通用图标，避免把示意人像当成老师本人。
export default function TutorAvatar({tutor}: {tutor: Tutor}) {
  return tutor.avatar_url
    ? <img src={tutor.avatar_url} alt="" className={trialStyles.trialAvatar + ' object-cover'} referrerPolicy="no-referrer"/>
    : <span className={trialStyles.trialAvatar + ' grid place-items-center bg-emerald-100 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100'}>
      <UserRound size={23} aria-hidden="true"/>
    </span>;
}
