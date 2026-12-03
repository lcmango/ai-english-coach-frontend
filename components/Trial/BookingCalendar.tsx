'use client';

import {CalendarDays, ChevronLeft, ChevronRight} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {cn} from '@/lib/classNames';
import type {TrialBooking} from '@/types/trial';
import {calendarMonth, dateKey, type TrialCopy} from './trialUtils';

export default function BookingCalendar({month, today, bookingsByDay, selectedDay, selectedId, locale, copy,
  onMonthChange, onSelectDay, onSelectBooking}: {
  month: Date; today: Date; bookingsByDay: ReadonlyMap<string, TrialBooking[]>;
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
        <Button type="button" size="sm" variant="outline" onClick={() => onMonthChange(today)}>{copy.calendarToday}</Button>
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
      {Array.from({length: offset}, (_, i) => <div key={'before-' + i} className="bg-[#e5e9e7] dark:bg-[#17251f]" aria-hidden="true"/>)}
      {days.map(date => {
        const key = dateKey(date);
        const entries = bookingsByDay.get(key) ?? [];
        const dayActive = selectedDay === key;
        const dateLabel = fullDate.format(date);

        // 当前月份的日期共用正常底色，只有月外的占位格置灰。
        return <div key={key} className={cn('flex min-h-[88px] min-w-0 flex-col gap-0.5 p-0.5 sm:min-h-[118px] sm:gap-1 sm:p-2',
          'bg-card', dayActive && 'bg-accent dark:bg-accent')}>
          <Button type="button" size="icon-sm" variant={dayActive ? 'default' : 'ghost'}
            className={cn('size-7 self-start rounded-full text-xs tabular-nums sm:size-8 sm:text-sm',
              key === todayKey && !dayActive && 'bg-accent font-semibold text-primary')}
            aria-current={key === todayKey ? 'date' : undefined} aria-pressed={dayActive && !selectedId}
            aria-label={dateLabel} onClick={event => onSelectDay(date, event.currentTarget)}>
            {date.getDate()}
          </Button>
          {entries.slice(0, 2).map(booking => {
            const startsAt = new Date(booking.slot.starts_at);
            const endsAt = new Date(booking.slot.ends_at);
            const timeRange = clock.formatRange(startsAt, endsAt);
            const cancelled = booking.status === 'cancelled';
            const past = Date.parse(booking.slot.ends_at) <= today.getTime();
            const status = cancelled ? copy.bookingCancelled : past ? copy.bookingCompleted : copy.bookingConfirmed;

            return <button type="button" key={booking.id} aria-pressed={selectedId === booking.id}
              aria-label={[dateLabel, timeRange, booking.tutor.name, status].join(' · ')}
              onClick={event => onSelectBooking(date, event.currentTarget, booking.id)}
              className={cn('grid min-w-0 gap-0.5 rounded-md border-l-[3px] px-0.5 py-1 text-left transition-colors sm:px-2 sm:py-1.5',
                cancelled || past
                  ? 'border-[#a8b6ae] bg-[#eef2ef] text-[#465e53] hover:bg-[#e5ece7] dark:border-[#8ca99b] dark:bg-[#273b32] dark:text-[#d6e6de] dark:hover:bg-[#30483e]'
                  : 'border-primary bg-[#e5f3ea] text-[#14543b] hover:bg-[#d6ecdf] dark:bg-[#214438] dark:text-[#c4f5da] dark:hover:bg-[#2b5344]',
                selectedId === booking.id && 'ring-2 ring-primary ring-offset-1')}>
              {/* 窄屏格子只放起始时间和老师，完整时间与状态仍可在详情查看。 */}
              <time dateTime={booking.slot.starts_at} className="truncate text-[9px] leading-tight font-medium tabular-nums sm:text-xs">
                <span className="sm:hidden">{clock.format(startsAt)}</span>
                <span className="hidden sm:inline">{timeRange}</span>
              </time>
              <span className={cn('truncate text-[10px] leading-tight font-semibold sm:text-sm', cancelled && 'line-through')}>{booking.tutor.name}</span>
              <span className="hidden truncate text-[11px] leading-tight opacity-85 sm:block">{status}</span>
            </button>;
          })}
          {/* 同一天超过两节时，保持格子高度，并从「更多」查看当天全部课程。 */}
          {entries.length > 2 && <button type="button" className="truncate px-0.5 text-left text-[10px] text-muted-foreground hover:text-primary sm:px-1.5 sm:text-xs"
            aria-label={dateLabel + ' · ' + copy.calendarMore.replace('{count}', String(entries.length - 2))}
            onClick={event => onSelectDay(date, event.currentTarget)}>+{entries.length - 2}</button>}
        </div>;
      })}
      {Array.from({length: (7 - (offset + days.length) % 7) % 7}, (_, i) =>
        <div key={'after-' + i} className="bg-[#e5e9e7] dark:bg-[#17251f]" aria-hidden="true"/>)}
    </div>
  </section>;
}
