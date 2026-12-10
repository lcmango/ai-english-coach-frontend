import type {ReactNode, MouseEventHandler} from 'react';
import {CalendarDays, ExternalLink} from 'lucide-react';
import {Button} from '@/components/ui/button';
import type {TrialBooking} from '@/types/trial';
import type {LessonBookingStatus} from '@/types/lesson';
import {trialStyles} from './trialStyles';
import {formatSlot, formatSlotTime, isUpcomingBooking, meetingLink, type TrialCopy} from './trialUtils';

// 师生详情共用布局。调用方提供对方的头像和显示信息，取消操作由学生端按权限传入。
export default function LessonDetailsCard({booking, avatar, name, subject, copy, locale, now, onCancel,
  cancellationClosed = false, meetingNote, showDate = true, nextLesson = false, formal = false, showConfirmedMeeting = false}: {
  booking: Pick<TrialBooking, 'slot' | 'meeting_url'> & {status: LessonBookingStatus};
  avatar: ReactNode; name: string; subject: string; copy: TrialCopy; locale: string; now: number;
  onCancel?: MouseEventHandler<HTMLButtonElement>;
  cancellationClosed?: boolean; meetingNote: string; showDate?: boolean; nextLesson?: boolean; formal?: boolean; showConfirmedMeeting?: boolean;
}) {
  const upcoming = isUpcomingBooking(booking, now);
  const cancelled = booking.status === 'cancelled';
  const meeting = upcoming || (showConfirmedMeeting && booking.status === 'confirmed') ? meetingLink(booking.meeting_url) : null;
  const duration = (Date.parse(booking.slot.ends_at) - Date.parse(booking.slot.starts_at)) / 60_000;

  return <article className={`min-w-0 rounded-2xl border bg-card px-4 py-3.5 sm:px-5 ${nextLesson ? 'border-brand-line border-s-4 border-s-brand-accent' : 'border-border'}`}>
    {nextLesson && <p className="mb-2.5 text-sm font-semibold text-brand-accent">{copy.nextLesson}</p>}
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-3">
        {avatar}
        <div className="min-w-0">
          <h4 className="font-semibold wrap-anywhere">{name}</h4>
          <p className="mt-0.5 text-sm text-muted-foreground">{subject} · {duration} {copy.minutes}</p>
        </div>
      </div>
      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${upcoming ? trialStyles.bookingConfirmedBadge : 'bg-brand-soft text-brand-muted'}`}>
        {cancelled ? copy.bookingCancelled : booking.status === 'student_no_show' ? copy.lessonNoShow
          : booking.status === 'confirmed' && !upcoming && formal ? copy.lessonAwaitingSettlement
          : upcoming ? copy.bookingConfirmed : copy.bookingCompleted}
      </span>
    </div>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border pt-3">
      <div className="flex items-start gap-2 text-sm">
        <CalendarDays aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-accent"/>
        <time dateTime={booking.slot.starts_at} className="font-medium">{showDate ? formatSlot(booking.slot, locale) : formatSlotTime(booking.slot, locale)}</time>
      </div>
      {(meeting || onCancel) && <div className="flex flex-wrap items-center gap-2">
        {meeting && <Button asChild size="sm" className="rounded-full">
          <a href={meeting} target="_blank" rel="noopener noreferrer">{copy.join}<ExternalLink aria-hidden="true"/></a>
        </Button>}
        {onCancel && <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          {copy.cancelBooking}
        </Button>}
      </div>}
    </div>
    {upcoming && (!meeting || cancellationClosed) && <div className="mt-2 grid gap-1 text-xs text-muted-foreground">
      {!meeting && <p>{meetingNote}</p>}
      {cancellationClosed && <p>{copy.cancelWindowClosed}</p>}
    </div>}
  </article>;
}
