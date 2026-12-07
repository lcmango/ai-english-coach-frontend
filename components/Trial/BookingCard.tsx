import type {TrialBooking} from '@/types/trial';
import LessonDetailsCard from './LessonDetailsCard';
import TutorAvatar from './TutorAvatar';
import {isUpcomingBooking, type TrialCopy} from './trialUtils';

export default function BookingCard({booking, copy, locale, now, onCancel, showDate = true, nextLesson = false}: {
  booking: TrialBooking; copy: TrialCopy; locale: string; now: number;
  showDate?: boolean;
  nextLesson?: boolean;
  onCancel: (booking: TrialBooking, trigger: HTMLButtonElement) => void;
}) {
  // 取消资格属于学生预约，公共卡片只接收可用的操作与截止提示。
  const canCancel = isUpcomingBooking(booking, now) && now <= Date.parse(booking.cancellation_deadline);

  // 当前预约接口只返回试听课。课程方向继续显示，预约状态由共享卡片单独渲染。
  const subject = [copy.trialLesson, copy.goals[booking.needs.goal]].filter(Boolean).join(' · ');

  return <LessonDetailsCard booking={booking} avatar={<TutorAvatar tutor={booking.tutor}/>} name={booking.tutor.name}
    subject={subject} copy={copy} locale={locale} now={now}
    showDate={showDate} nextLesson={nextLesson} meetingNote={copy.meetingNote} cancellationClosed={!canCancel}
    onCancel={canCancel ? event => onCancel(booking, event.currentTarget) : undefined}/>;
}
