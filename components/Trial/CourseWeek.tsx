import type {MouseEvent, ReactNode} from 'react';
import {ChevronLeft, ChevronRight} from 'lucide-react';
import {Button} from '@/components/ui/button';
import type {TrialSlot} from '@/types/trial';
import {trialStyles} from './trialStyles';
import {dateKey, formatSlotTime, type TrialCopy} from './trialUtils';

function addDays(date: Date, days: number) {
  // 按本地日历推进，跨夏令时也能对齐每天的边界。
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export function courseWeekDays(anchor: Date) {
  const monday = addDays(anchor, -((anchor.getDay() + 6) % 7));
  return Array.from({length: 7}, (_, index) => addDays(monday, index));
}

type WeekDay = {date: Date; key: string; entries: readonly unknown[]};

export default function CourseWeek<T extends WeekDay>({week, today, copy, locale, scheduledHours, onWeekChange,
  renderDay, renderHour, headerHint}: {
  week: T[]; today: Date; copy: TrialCopy; locale: string; scheduledHours: number[];
  onWeekChange: (date?: Date) => void; headerHint?: ReactNode;
  renderDay: (day: T, label: string, content: ReactNode) => ReactNode;
  renderHour: (day: T, hour: number, label: string) => ReactNode;
}) {
  const monday = week[0].date;
  const sunday = week[6].date;
  const dateRange = new Intl.DateTimeFormat(locale, {year: 'numeric', month: 'short', day: 'numeric'});
  const fullDate = new Intl.DateTimeFormat(locale, {dateStyle: 'full'});
  const weekday = new Intl.DateTimeFormat(locale, {weekday: 'short'});
  const count = new Intl.NumberFormat(locale);
  const clock = new Intl.DateTimeFormat(locale, {hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
  const todayKey = dateKey(today);
  const firstHour = Math.min(9, ...scheduledHours);
  const lastHour = Math.max(18, ...scheduledHours);
  const columns = 'grid-cols-7 lg:grid-cols-[3.75rem_repeat(7,minmax(0,1fr))]';
  let weekLabel = dateRange.formatRange(monday, sunday);
  if (locale.startsWith('zh')) {
    const longDate = new Intl.DateTimeFormat(locale, {dateStyle: 'long'});
    const monthDay = new Intl.DateTimeFormat(locale, {month: 'long', day: 'numeric'});
    const endDate = monday.getFullYear() === sunday.getFullYear() ? monthDay : longDate;
    weekLabel = `${longDate.format(monday)} – ${endDate.format(sunday)}`;
  }

  // 师生共用周导航和响应式网格。各自提供日期动作和小时格内容。
  return <section className="min-w-0 overflow-hidden rounded-2xl border border-brand-line bg-brand-panel" aria-label={copy.tutorWeek}>
    <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2 className="text-base font-semibold tracking-wide tabular-nums sm:text-lg" aria-live="polite">{weekLabel}</h2>
        {headerHint}
      </div>
      <div className="flex items-center gap-1">
        <Button type="button" size="icon-sm" variant="ghost" aria-label={copy.tutorPreviousWeek}
          onClick={() => onWeekChange(addDays(monday, -7))}><ChevronLeft aria-hidden="true"/></Button>
        <Button type="button" size="sm" variant="ghost" className={trialStyles.calendarToday}
          onClick={() => onWeekChange()}>{copy.calendarToday}</Button>
        <Button type="button" size="icon-sm" variant="ghost" aria-label={copy.tutorNextWeek}
          onClick={() => onWeekChange(addDays(monday, 7))}><ChevronRight aria-hidden="true"/></Button>
      </div>
    </header>
    <div className={columns + ' grid divide-x divide-brand-line border-t border-brand-line bg-brand-soft'}>
      <span aria-hidden="true" className="hidden lg:block"/>
      {week.map(day => renderDay(day, fullDate.format(day.date), <>
        <span className="text-xs text-brand-muted">{weekday.format(day.date)}</span>
        <span className={`grid size-7 place-items-center rounded-md text-sm font-semibold tabular-nums ${day.key === todayKey ? 'bg-brand-action text-brand-on-action' : ''}`}>
          {count.format(day.date.getDate())}
        </span>
      </>))}
    </div>
    <div className="hidden border-t border-brand-line lg:block">
      {Array.from({length: lastHour - firstHour + 1}, (_, index) => {
        const hour = firstHour + index;
        const label = clock.format(new Date(2024, 0, 1, hour));
        return <div key={hour} className={columns + ' grid min-h-10 divide-x divide-brand-line border-b border-brand-line last:border-b-0'}>
          <span className="flex items-center px-2 text-xs font-medium tabular-nums text-brand-muted">{label}</span>
          {week.map(day => renderHour(day, hour, label))}
        </div>;
      })}
    </div>
  </section>;
}

export const weekDayButton = 'flex min-w-0 flex-col items-center gap-1 px-0.5 py-2.5 focus-visible:relative focus-visible:z-10 focus-visible:-outline-offset-2';

export function WeekCourseButton({slot, locale, dateLabel, name, label, upcoming, onClick}: {
  slot: TrialSlot; locale: string; dateLabel: string; name: string; label: string; upcoming: boolean;
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  const timeRange = formatSlotTime(slot, locale);
  return <button type="button" aria-haspopup="dialog" onClick={onClick}
    aria-label={[dateLabel, timeRange, name, label].join(' · ')}
    className={`grid min-w-0 gap-0.5 rounded-md border-s-[3px] px-2 py-1.5 text-start transition-colors ${upcoming
      ? trialStyles.calendarBookingActive : trialStyles.calendarBookingInactive}`}>
    <time className="truncate text-xs font-medium tabular-nums" dateTime={slot.starts_at}>{timeRange}</time>
    <span className="truncate text-sm font-semibold">{name}</span>
    <span className={`truncate text-[11px] ${upcoming ? 'font-semibold' : ''}`}>{label}</span>
  </button>;
}
