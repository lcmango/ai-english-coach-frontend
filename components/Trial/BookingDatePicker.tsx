'use client';

import {useId, useState} from 'react';
import {CalendarDays, ChevronLeft, ChevronRight} from 'lucide-react';
import {Popover} from 'radix-ui';
import {Button} from '@/components/ui/button';
import {calendarMonth, dateKey, type TrialCopy} from './trialUtils';

// 筛选值是本地日历日期。按年月日构造 Date，避免把日期字符串解析成 UTC。
function localDate(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export default function BookingDatePicker({label, value, min, max, locale, copy, onChange}: {
  label: string; value: string; min?: string; max?: string; locale: string; copy: TrialCopy;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => new Date());
  const labelId = useId();
  const valueId = useId();
  const {start, offset, days} = calendarMonth(month);
  const fullDate = new Intl.DateTimeFormat(locale, {dateStyle: 'full'});
  const shortDate = new Intl.DateTimeFormat(locale, {dateStyle: 'medium'});
  const monthFormat = new Intl.DateTimeFormat(locale, {month: 'long', year: 'numeric'});
  const weekday = new Intl.DateTimeFormat(locale, {weekday: 'narrow'});
  const today = dateKey(new Date());

  function selectDate(next: string) {
    onChange(next);
    setOpen(false);
  }

  return <div className="grid min-w-0 gap-1">
    <span id={labelId} className="text-sm font-medium">{label}</span>
    <Popover.Root open={open} onOpenChange={next => {
      // 重开时从已选日期或范围边界开始，方便连续设置起止日期。
      if (next) {
        const initial = value || (min && today < min ? min : max && today > max ? max : today);
        setMonth(localDate(initial));
      }
      setOpen(next);
    }}>
      <Popover.Trigger asChild>
        <Button type="button" variant="outline" aria-labelledby={labelId + ' ' + valueId}
          className="w-full min-w-0 justify-start gap-2 border-brand-line bg-brand-panel px-2 text-start sm:px-3">
          <CalendarDays aria-hidden="true" className="shrink-0 text-brand-accent"/>
          <span id={valueId} className={value ? 'truncate' : 'truncate text-brand-muted'}>
            {value ? shortDate.format(localDate(value)) : copy.tutorPickDate}
          </span>
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="start" sideOffset={6} collisionPadding={12} aria-label={label}
          className="z-50 max-h-(--radix-popover-content-available-height) w-72 max-w-[calc(100vw-24px)] overflow-auto rounded-xl border border-brand-line bg-brand-panel p-3 text-foreground shadow-lg">
          <div className="mb-2 flex items-center justify-between gap-2">
            <Button type="button" variant="ghost" size="icon-sm" aria-label={copy.prevMonth}
              onClick={() => setMonth(new Date(start.getFullYear(), start.getMonth() - 1, 1))}><ChevronLeft aria-hidden="true"/></Button>
            <p className="text-sm font-semibold" aria-live="polite">{monthFormat.format(start)}</p>
            <Button type="button" variant="ghost" size="icon-sm" aria-label={copy.nextMonth}
              onClick={() => setMonth(new Date(start.getFullYear(), start.getMonth() + 1, 1))}><ChevronRight aria-hidden="true"/></Button>
          </div>
          <div className="grid grid-cols-7 gap-0.5 text-center">
            {Array.from({length: 7}, (_, index) => <span key={'weekday-' + index} aria-hidden="true"
              className="py-1 text-xs text-brand-muted">{weekday.format(new Date(2024, 0, index + 1))}</span>)}
            {Array.from({length: offset}, (_, index) => <span key={'offset-' + index} aria-hidden="true"/>)}
            {days.map(day => {
              const key = dateKey(day);
              const selected = key === value;
              // 限制与另一端点交叉，同时保留选中和今天的提示。
              return <button key={key} type="button" aria-label={fullDate.format(day)} aria-pressed={selected}
                aria-current={key === today ? 'date' : undefined} disabled={Boolean((min && key < min) || (max && key > max))}
                className={`grid min-h-8 place-items-center rounded-md text-sm tabular-nums disabled:cursor-not-allowed disabled:opacity-40 ${selected
                  ? 'bg-brand-action font-semibold text-brand-on-action'
                  : 'enabled:hover:bg-brand-soft ' + (key === today ? 'font-semibold text-brand-accent underline' : '')}`}
                onClick={() => selectDate(key)}>{day.getDate()}</button>;
            })}
          </div>
          <div className="mt-2 flex justify-between gap-2 border-t border-brand-line pt-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setMonth(localDate(today))}>{copy.calendarToday}</Button>
            {value && <Button type="button" variant="ghost" size="sm" onClick={() => selectDate('')}>{copy.tutorClearDate}</Button>}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  </div>;
}
