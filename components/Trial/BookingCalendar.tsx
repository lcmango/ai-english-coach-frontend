'use client';

import {CalendarDays, ChevronLeft, ChevronRight} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {cn} from '@/lib/classNames';
import {studentCourseKey, type StudentCourse} from './studentCourse';
import {trialStyles} from './trialStyles';
import {calendarMonth, dateKey, type TrialCopy} from './trialUtils';

export default function BookingCalendar({month, today, bookingsByDay, selectedDay, selectedId, locale, copy,
  onMonthChange, onSelectDay, onSelectBooking}: {
  month: Date; today: Date; bookingsByDay: ReadonlyMap<string, StudentCourse[]>;
  selectedDay: string | null; selectedId?: string; locale: string; copy: TrialCopy;
  onMonthChange: (month: Date) => void; onSelectDay: (day: Date, button: HTMLButtonElement) => void;
  onSelectBooking: (day: Date, button: HTMLButtonElement, bookingId: string) => void;
}) {
  const {start, offset, days} = calendarMonth(month);
  const todayKey = dateKey(today);
  const monthLabel = new Intl.DateTimeFormat(locale, {year: 'numeric', month: 'long'}).format(start);
  const fullDate = new Intl.DateTimeFormat(locale, {dateStyle: 'full'});
  const weekday = new Intl.DateTimeFormat(locale, {weekday: 'short'});
  const clock = new Intl.DateTimeFormat(locale, {hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});

  function moveMonth(direction: number) {
    onMonthChange(new Date(start.getFullYear(), start.getMonth() + direction, 1));
  }

  return <section className="overflow-hidden rounded-2xl border border-border bg-card" aria-label={copy.bookingCalendar}>
    <header className="flex flex-wrap items-center justify-between gap-2 px-3 py-3 sm:px-5">
      <h3 className="flex items-center gap-2 text-base font-semibold sm:text-lg" aria-live="polite">
        <CalendarDays aria-hidden="true" className="size-5 text-primary"/>{monthLabel}
      </h3>
      <div className="flex items-center gap-1">
        <Button type="button" size="sm" variant="ghost" className={trialStyles.calendarToday}
          onClick={() => onMonthChange(today)}>{copy.calendarToday}</Button>
        <Button type="button" size="icon-sm" variant="ghost" aria-label={copy.prevMonth} onClick={() => moveMonth(-1)}>
          <ChevronLeft aria-hidden="true"/>
        </Button>
        <Button type="button" size="icon-sm" variant="ghost" aria-label={copy.nextMonth} onClick={() => moveMonth(1)}>
          <ChevronRight aria-hidden="true"/>
        </Button>
      </div>
    </header>
    <div className="grid grid-cols-7 gap-px border-t border-border bg-border">
      {Array.from({length: 7}, (_, i) => <span key={i} className="bg-muted py-2 text-center text-[11px] font-medium text-muted-foreground sm:text-xs">
        {weekday.format(new Date(2024, 0, i + 1))}
      </span>)}
      {Array.from({length: offset}, (_, i) => <div key={'before-' + i} className="bg-brand-soft" aria-hidden="true"/>)}
      {days.map(date => {
        const key = dateKey(date);
        const entries = bookingsByDay.get(key) ?? [];
        const dayActive = selectedDay === key;
        const isToday = key === todayKey;
        const dateLabel = fullDate.format(date);

        // 当前月份的日期共用正常底色，只有月外的占位格置灰。
        return <div key={key} className={cn('flex min-h-[88px] min-w-0 flex-col gap-0.5 p-0.5 sm:min-h-[118px] sm:gap-1 sm:p-2',
          'bg-card', dayActive && 'bg-accent')}>
          <div className="flex min-w-0 items-center gap-1.5">
            <Button type="button" size="icon-sm" variant={dayActive || isToday ? 'default' : 'ghost'}
              className={cn('size-7 shrink-0 rounded-md text-xs tabular-nums sm:size-8 sm:text-sm',
                // 今天沿用周历的高对比配色，选中时用描边补充反馈。
                isToday && 'bg-brand-action font-bold text-brand-on-action hover:bg-brand-action/90',
                isToday && dayActive && 'ring-2 ring-brand-accent ring-offset-1')}
              aria-current={isToday ? 'date' : undefined} aria-pressed={dayActive && !selectedId}
              aria-label={dateLabel} onClick={event => onSelectDay(date, event.currentTarget)}>
              {date.getDate()}
            </Button>
            {isToday && <span aria-hidden="true" className="hidden truncate text-xs font-semibold text-brand-accent lg:inline">
              {copy.calendarToday}
            </span>}
          </div>
          {entries.slice(0, 2).map(booking => {
            const startsAt = new Date(booking.slot.starts_at);
            const endsAt = new Date(booking.slot.ends_at);
            const timeRange = clock.formatRange(startsAt, endsAt);
            const cancelled = booking.status === 'cancelled';
            const past = Date.parse(booking.slot.ends_at) <= today.getTime();
            const kind = booking.kind === 'formal' ? copy.formalLesson : copy.trialLesson;
            const status = cancelled ? copy.bookingCancelled : booking.status === 'student_no_show' ? copy.lessonNoShow
              : booking.status === 'completed' ? copy.bookingCompleted
              : past ? (booking.kind === 'formal' ? copy.lessonAwaitingSettlement : copy.bookingCompleted) : copy.bookingConfirmed;
            const inactive = cancelled || past || booking.status !== 'confirmed';
            const bookingKey = studentCourseKey(booking);

            return <button type="button" key={bookingKey} aria-pressed={selectedId === bookingKey}
              aria-label={[dateLabel, timeRange, kind, booking.tutorName, status].join(' · ')}
              onClick={event => onSelectBooking(date, event.currentTarget, bookingKey)}
              className={cn('grid min-w-0 gap-0.5 rounded-md border-l-[3px] px-0.5 py-1 text-left transition-colors sm:px-2 sm:py-1.5',
                inactive
                  ? trialStyles.calendarBookingInactive
                  : trialStyles.calendarBookingActive,
                selectedId === bookingKey && 'ring-2 ring-primary ring-offset-1')}>
              {/* 窄屏显示起始时间、老师和课程类型，完整时间与状态可在详情查看。 */}
              <time dateTime={booking.slot.starts_at} className="truncate text-[9px] leading-tight font-medium tabular-nums sm:text-xs">
                <span className="sm:hidden">{clock.format(startsAt)}</span>
                <span className="hidden sm:inline">{timeRange}</span>
              </time>
              <span className={cn('truncate text-[10px] leading-tight font-semibold sm:text-sm', cancelled && 'line-through')}>{booking.tutorName}</span>
              <span className={cn('truncate text-[9px] leading-tight sm:text-[11px]',
                inactive ? 'opacity-85' : 'font-semibold')}>{kind}<span className="hidden lg:inline"> · {status}</span></span>
            </button>;
          })}
          {/* 同一天超过两节时，保持格子高度，并从「更多」查看当天全部课程。 */}
          {entries.length > 2 && <button type="button" className="truncate px-0.5 text-left text-[10px] text-muted-foreground hover:text-primary sm:px-1.5 sm:text-xs"
            aria-label={dateLabel + ' · ' + copy.calendarMore.replace('{count}', String(entries.length - 2))}
            onClick={event => onSelectDay(date, event.currentTarget)}>+{entries.length - 2}</button>}
        </div>;
      })}
      {Array.from({length: (7 - (offset + days.length) % 7) % 7}, (_, i) =>
        <div key={'after-' + i} className="bg-brand-soft" aria-hidden="true"/>)}
    </div>
  </section>;
}
