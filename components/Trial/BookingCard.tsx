import {CalendarDays, ExternalLink} from 'lucide-react';
import {Button} from '@/components/ui/button';
import type {TrialBooking} from '@/types/trial';
import TutorAvatar from './TutorAvatar';
import {formatSlot, formatSlotTime, isUpcomingBooking, meetingLink, type TrialCopy} from './trialUtils';

export default function BookingCard({booking, copy, locale, now, onCancel, showDate = true}: {
  booking: TrialBooking; copy: TrialCopy; locale: string; now: number;
  showDate?: boolean;
  onCancel: (booking: TrialBooking, trigger: HTMLButtonElement) => void;
}) {
  const upcoming = isUpcomingBooking(booking, now);
  const cancelled = booking.status === 'cancelled';
  const meeting = upcoming ? meetingLink(booking.meeting_url) : null;
  const canCancel = upcoming && now <= Date.parse(booking.cancellation_deadline);
  const duration = (Date.parse(booking.slot.ends_at) - Date.parse(booking.slot.starts_at)) / 60_000;

  // 时间轴和日历详情复用同一张卡片，状态、入会链接和取消权限始终一致。
  return <article className="min-w-0 rounded-2xl border border-border bg-card px-4 py-3.5 shadow-xs sm:px-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-3">
        <TutorAvatar tutor={booking.tutor}/>
        <div className="min-w-0">
          <h4 className="font-semibold wrap-anywhere">{booking.tutor.name}</h4>
          <p className="mt-0.5 text-sm text-muted-foreground">{copy.goals[booking.needs.goal]} · {duration} {copy.minutes}</p>
        </div>
      </div>
      <span className={`rounded-full px-2.5 py-1 text-xs ${upcoming ? 'bg-accent text-primary' : 'bg-muted text-muted-foreground'}`}>
        {cancelled ? copy.bookingCancelled : upcoming ? copy.bookingConfirmed : copy.bookingCompleted}
      </span>
    </div>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border pt-3">
      <div className="flex items-start gap-2 text-sm">
        <CalendarDays aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary"/>
        <time dateTime={booking.slot.starts_at} className="font-medium">{showDate ? formatSlot(booking.slot, locale) : formatSlotTime(booking.slot, locale)}</time>
      </div>
      {(meeting || canCancel) && <div className="flex flex-wrap items-center gap-2">
        {meeting && <Button asChild size="sm" className="rounded-full">
          <a href={meeting} target="_blank" rel="noopener noreferrer">{copy.join}<ExternalLink aria-hidden="true"/></a>
        </Button>}
        {canCancel && <Button type="button" size="sm" variant="ghost" onClick={event => onCancel(booking, event.currentTarget)}>
          {copy.cancelBooking}
        </Button>}
      </div>}
    </div>
    {upcoming && (!meeting || !canCancel) && <div className="mt-2 grid gap-1 text-xs text-muted-foreground">
      {!meeting && <p>{copy.meetingNote}</p>}
      {!canCancel && <p>{copy.cancelWindowClosed}</p>}
    </div>}
  </article>;
}
