'use client';

import {useRef, useState, type ReactNode} from 'react';
import {ChevronLeft, ChevronRight, X} from 'lucide-react';
import {Dialog} from 'radix-ui';
import {Button} from '@/components/ui/button';
import type {TutorTrialBooking} from '@/types/trial';
import {trialStyles} from './trialStyles';
import {dateKey, groupBookingsByDay, isUpcomingBooking, type TrialCopy} from './trialUtils';

function addDays(date: Date, days: number) {
  // 用本地日历推进日期，遇到夏令时也能保持同一天的边界。
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export default function TutorCalendar({today, bookings, copy, locale, renderLesson}: {
  today: Date; bookings: TutorTrialBooking[]; copy: TrialCopy; locale: string;
  renderLesson: (booking: TutorTrialBooking) => ReactNode;
}) {
  const [selected, setSelected] = useState<Date>();
  const [showDay, setShowDay] = useState(false);
  const [selectedBookingId, setSelectedBookingId] = useState<string>();
  const dayTrigger = useRef<HTMLButtonElement>(null);

  // 日期打开当天列表，课程卡片只打开对应预约。两种入口都恢复原按钮焦点。
  function openDay(date: Date, trigger: HTMLButtonElement, bookingId?: string) {
    dayTrigger.current = trigger;
    setSelected(date);
    setSelectedBookingId(bookingId);
    setShowDay(true);
  }
  const day = selected ?? today;
  const monday = addDays(day, -((day.getDay() + 6) % 7));
  const days = Array.from({length: 7}, (_, index) => addDays(monday, index));
  const selectedKey = dateKey(day);
  const todayKey = dateKey(today);
  const grouped = groupBookingsByDay(bookings);
  const dayBookings = grouped.get(selectedKey) ?? [];
  const selectedBookings = selectedBookingId ? dayBookings.filter(booking => booking.id === selectedBookingId) : dayBookings;
  const fullDate = new Intl.DateTimeFormat(locale, {dateStyle: 'full'});
  const weekday = new Intl.DateTimeFormat(locale, {weekday: 'short'});
  const range = new Intl.DateTimeFormat(locale, {year: 'numeric', month: 'short', day: 'numeric'});
  const clock = new Intl.DateTimeFormat(locale, {hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
  const count = new Intl.NumberFormat(locale);

  const week = days.map(date => {
    const key = dateKey(date);
    const entries = grouped.get(key) ?? [];
    const byHour = new Map<number, TutorTrialBooking[]>();
    // 以本地开课小时分组。同一小时的多节课顺序显示，卡片不会互相盖住。
    for (const booking of entries) {
      const hour = new Date(booking.slot.starts_at).getHours();
      const bucket = byHour.get(hour);
      if (bucket) bucket.push(booking);
      else byHour.set(hour, [booking]);
    }
    return {date, key, entries, byHour};
  });
  // 默认展示日间时段。如果本周有早课或晚课，扩展网格以包含这些课程。
  const bookedHours = week.flatMap(({byHour}) => Array.from(byHour.keys()));
  const firstHour = Math.min(9, ...bookedHours);
  const lastHour = Math.max(18, ...bookedHours);
  const hours = Array.from({length: lastHour - firstHour + 1}, (_, index) => firstHour + index);
  const columns = 'grid grid-cols-7 lg:grid-cols-[3.75rem_repeat(7,minmax(0,1fr))]';

  // 大屏显示时间网格，小屏保留七天选择条。当天详情共用一个弹层。
  return <section className="grid min-w-0 gap-5" aria-label={copy.tutorWeek}>
    <div className="min-w-0 overflow-hidden rounded-2xl border border-brand-line bg-brand-panel">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
        <h2 className="text-base font-semibold sm:text-lg" aria-live="polite">{range.formatRange(monday, days[6])}</h2>
        <div className="flex items-center gap-1">
          <Button type="button" size="icon-sm" variant="ghost" aria-label={copy.tutorPreviousWeek} onClick={() => setSelected(addDays(day, -7))}><ChevronLeft aria-hidden="true"/></Button>
          <Button type="button" size="sm" variant="outline" onClick={() => setSelected(undefined)}>{copy.calendarToday}</Button>
          <Button type="button" size="icon-sm" variant="ghost" aria-label={copy.tutorNextWeek} onClick={() => setSelected(addDays(day, 7))}><ChevronRight aria-hidden="true"/></Button>
        </div>
      </div>
      <div className={columns + ' divide-x divide-brand-line border-t border-brand-line bg-brand-soft'}>
        <span aria-hidden="true" className="hidden lg:block"/>
        {week.map(({date, key, entries}) => <button key={key} type="button"
          aria-haspopup="dialog" aria-current={key === todayKey ? 'date' : undefined} aria-pressed={key === selectedKey}
          aria-label={fullDate.format(date) + ' · ' + copy.tutorDayCount.replace('{count}', count.format(entries.length))}
          onClick={event => openDay(date, event.currentTarget)}
          className={`flex min-w-0 flex-col items-center gap-1 px-0.5 py-2.5 focus-visible:relative focus-visible:z-10 focus-visible:-outline-offset-2
            ${key === selectedKey ? 'bg-brand-selected text-brand-accent' : 'hover:bg-brand-panel'}`}>
          <span className="text-xs text-brand-muted">{weekday.format(date)}</span>
          <span className={`grid size-7 place-items-center rounded-full text-sm font-semibold tabular-nums ${key === todayKey ? 'bg-brand-action text-brand-on-action' : ''}`}>
            {count.format(date.getDate())}
          </span>
          <span className="text-xs text-brand-muted tabular-nums lg:hidden">{entries.length ? count.format(entries.length) : '·'}</span>
        </button>)}
      </div>
      <div className="hidden border-t border-brand-line lg:block">
        {hours.map(hour => <div key={hour} className={columns + ' min-h-11 divide-x divide-brand-line border-b border-brand-line last:border-b-0'}>
          <span className="px-2 pt-1.5 text-xs tabular-nums text-brand-muted">
            {clock.format(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate(), hour))}
          </span>
          {week.map(({date, key, byHour}) => <div key={key} className={`grid min-w-0 content-start gap-1 p-1 ${key === selectedKey ? 'bg-brand-soft/60' : ''}`}>
            {byHour.get(hour)?.map(booking => {
              const cancelled = booking.status === 'cancelled';
              const upcoming = isUpcomingBooking(booking, today.getTime());
              const status = cancelled ? copy.bookingCancelled : upcoming ? copy.bookingConfirmed : copy.bookingCompleted;
              const timeRange = clock.formatRange(new Date(booking.slot.starts_at), new Date(booking.slot.ends_at));
              // 与学生月历用同一套状态配色，文字和删除线也能区分状态。
              return <button type="button" key={booking.id} aria-haspopup="dialog"
                onClick={event => openDay(date, event.currentTarget, booking.id)}
                aria-label={[fullDate.format(date), timeRange, booking.student_display_name, status].join(' · ')}
                className={`grid min-w-0 gap-0.5 rounded-md border-s-[3px] px-2 py-1.5 text-start transition-colors
                  ${upcoming ? trialStyles.calendarBookingActive : trialStyles.calendarBookingInactive}`}>
                <time className="truncate text-xs font-medium tabular-nums" dateTime={booking.slot.starts_at}>{timeRange}</time>
                <span className={`truncate text-sm font-semibold ${cancelled ? 'line-through' : ''}`}>{booking.student_display_name}</span>
                <span className="truncate text-[11px]">{status}</span>
              </button>;
            })}
          </div>)}
        </div>)}
      </div>
    </div>
    <Dialog.Root open={showDay} onOpenChange={setShowDay}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50"/>
        {/* 同一份列表响应断点，窄屏贴底并保留安全区，长列表在弹层内部滚动。 */}
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-[51] flex max-h-[85dvh] min-w-0 flex-col rounded-t-2xl border border-border bg-card text-card-foreground shadow-xl
          sm:inset-x-auto sm:bottom-auto sm:top-1/2 sm:left-1/2 sm:w-[calc(100%_-_3rem)] sm:max-w-[560px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl"
          onCloseAutoFocus={event => {
            event.preventDefault();
            dayTrigger.current?.focus({preventScroll: true});
          }}>
          <header className="flex shrink-0 items-start justify-between gap-3 px-4 py-4 sm:px-6 sm:pt-6">
            <div className="min-w-0">
              <Dialog.Title className="text-lg font-semibold">{selectedBookingId ? copy.lessonDetails : fullDate.format(day)}</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-brand-muted">
                {selectedBookingId ? fullDate.format(day) : copy.tutorDayCount.replace('{count}', count.format(selectedBookings.length))}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button type="button" size="icon-sm" variant="ghost" aria-label={copy.close}><X aria-hidden="true"/></Button>
            </Dialog.Close>
          </header>
          <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pt-1 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
            {selectedBookings.length > 0 ? <ul className="grid gap-3">
              {selectedBookings.map(booking => <li key={booking.id}>{renderLesson(booking)}</li>)}
            </ul> : <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">{copy.noBookingsOnDate}</p>}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  </section>;
}
