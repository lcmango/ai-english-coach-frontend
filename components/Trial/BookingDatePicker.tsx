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

export type BookingDateRange = {from: string; to: string};

export default function BookingDatePicker({value, locale, copy, onChange}: {
  value?: BookingDateRange; locale: string; copy: TrialCopy;
  onChange: (value: BookingDateRange | undefined) => void;
}) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => new Date());
  const [pendingStart, setPendingStart] = useState<string>();
  const labelId = useId();
  const {start, offset, days} = calendarMonth(month);
  const fullDate = new Intl.DateTimeFormat(locale, {dateStyle: 'full'});
  const shortDate = new Intl.DateTimeFormat(locale, {dateStyle: 'medium'});
  const monthFormat = new Intl.DateTimeFormat(locale, {month: 'long', year: 'numeric'});
  const weekday = new Intl.DateTimeFormat(locale, {weekday: 'narrow'});
  const today = dateKey(new Date());
  const rangeLabel = value ? shortDate.formatRange(localDate(value.from), localDate(value.to)) : undefined;

  function selectDate(next: string) {
    // 第一次点击只记录起点。第二次点击才应用筛选，支持反向选择和单日范围。
    if (!pendingStart) {
      setPendingStart(next);
      return;
    }
    const [from, to] = [pendingStart, next].sort();
    onChange({from, to});
    setOpen(false);
  }

  return <Popover.Root open={open} onOpenChange={next => {
    // 重开时从已应用范围的起始月份开始，关闭弹层会丢弃未完成的选择。
    setPendingStart(undefined);
    if (next) setMonth(localDate(value?.from ?? today));
    setOpen(next);
  }}>
    <Popover.Trigger asChild>
      <Button type="button" variant="outline" aria-labelledby={labelId}
        title={rangeLabel}
        className="h-10 min-w-0 max-w-full justify-start gap-2 rounded-xl border-brand-line bg-brand-panel px-3 text-start font-normal">
        <CalendarDays aria-hidden="true" className="shrink-0 text-brand-accent"/>
        <span id={labelId} className="truncate text-muted-foreground">
          {rangeLabel ?? copy.tutorDateRange}
        </span>
      </Button>
    </Popover.Trigger>
    <Popover.Portal>
      <Popover.Content align="end" sideOffset={6} collisionPadding={12} aria-label={copy.tutorDateRange}
        className="z-50 max-h-(--radix-popover-content-available-height) w-72 max-w-[calc(100vw-24px)] overflow-auto rounded-xl border border-brand-line bg-brand-panel p-3 text-foreground shadow-lg">
        <div className="mb-2 flex items-center justify-between gap-2">
          <Button type="button" variant="ghost" size="icon-sm" aria-label={copy.prevMonth}
            onClick={() => setMonth(new Date(start.getFullYear(), start.getMonth() - 1, 1))}><ChevronLeft aria-hidden="true"/></Button>
          <p className="text-sm font-semibold" aria-live="polite">{monthFormat.format(start)}</p>
          <Button type="button" variant="ghost" size="icon-sm" aria-label={copy.nextMonth}
            onClick={() => setMonth(new Date(start.getFullYear(), start.getMonth() + 1, 1))}><ChevronRight aria-hidden="true"/></Button>
        </div>
        <p className="mb-2 text-xs text-brand-muted" aria-live="polite">{pendingStart ? copy.tutorDateTo : copy.tutorDateFrom}</p>
        <div className="grid grid-cols-7 gap-0.5 text-center">
          {Array.from({length: 7}, (_, index) => <span key={'weekday-' + index} aria-hidden="true"
            className="py-1 text-xs text-brand-muted">{weekday.format(new Date(2024, 0, index + 1))}</span>)}
          {Array.from({length: offset}, (_, index) => <span key={'offset-' + index} aria-hidden="true"/>)}
          {days.map(day => {
            const key = dateKey(day);
            const endpoint = pendingStart ? key === pendingStart : key === value?.from || key === value?.to;
            const withinRange = !pendingStart && Boolean(value && key > value.from && key < value.to);
            return <button key={key} type="button" aria-label={fullDate.format(day)} aria-pressed={endpoint || withinRange}
              aria-current={key === today ? 'date' : undefined}
              className={`grid min-h-8 place-items-center rounded-md text-sm tabular-nums ${endpoint
                ? 'bg-brand-action font-semibold text-brand-on-action'
                : withinRange ? 'bg-brand-action/25 hover:bg-brand-action/40'
                  : 'hover:bg-brand-soft ' + (key === today ? 'font-semibold text-brand-accent underline' : '')}`}
              onClick={() => selectDate(key)}>{day.getDate()}</button>;
          })}
        </div>
        <div className="mt-2 flex justify-between gap-2 border-t border-brand-line pt-2">
          <Button type="button" variant="ghost" size="sm" onClick={() => setMonth(localDate(today))}>{copy.calendarToday}</Button>
          {(value || pendingStart) && <Button type="button" variant="ghost" size="sm" onClick={() => {
            onChange(undefined);
            setOpen(false);
          }}>{copy.tutorClearDate}</Button>}
        </div>
      </Popover.Content>
    </Popover.Portal>
  </Popover.Root>;
}
