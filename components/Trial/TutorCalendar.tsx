'use client';

import {useRef, useState, type ReactNode} from 'react';
import {ArrowLeft, ChevronLeft, ChevronRight, Plus, X} from 'lucide-react';
import {Dialog} from 'radix-ui';
import {Button} from '@/components/ui/button';
import {Tooltip, TooltipContent, TooltipProvider, TooltipTrigger} from '@/components/ui/tooltip';
import {useTutorSlots} from '@/stores/trialStore';
import type {TutorTrialBooking} from '@/types/trial';
import TutorAvailability, {availableStarts, canEditSlotDay, slotHourLockReason} from './TutorAvailability';
import {trialStyles} from './trialStyles';
import {dateKey, formatSlotTime, groupBookingsByDay, isUpcomingBooking, type TrialCopy} from './trialUtils';

function addDays(date: Date, days: number) {
  // 用本地日历推进日期，遇到夏令时也能保持同一天的边界。
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export default function TutorCalendar({today, bookings, allBookings, copy, locale, renderLesson, accountId, onRefreshBookings}: {
  today: Date; bookings: TutorTrialBooking[]; allBookings: TutorTrialBooking[]; copy: TrialCopy; locale: string;
  accountId?: string; onRefreshBookings: () => void;
  renderLesson: (booking: TutorTrialBooking) => ReactNode;
}) {
  // 课表样例可以浏览预约，时段读写只在真实老师会话中启用。
  const slotQuery = useTutorSlots(accountId ?? '', Boolean(accountId));
  const [selected, setSelected] = useState<Date>();
  const [showDay, setShowDay] = useState(false);
  const [selection, setSelection] = useState<{bookingId?: string; hour?: number; slotStart?: number; fromDay?: boolean}>({});
  const {bookingId: selectedBookingId, hour: selectedHour, slotStart: selectedSlotStart, fromDay} = selection;
  const dayTrigger = useRef<HTMLButtonElement>(null);
  const dateTriggers = useRef(new Map<string, HTMLButtonElement>());

  // 日期打开全天，加号只打开该小时，时段卡片按原始开始时间打开单条编辑。
  function openDay(date: Date, trigger: HTMLButtonElement, target: typeof selection = {}) {
    dayTrigger.current = trigger;
    setSelected(date);
    setSelection(target);
    setShowDay(true);
  }
  const day = selected ?? today;
  const monday = addDays(day, -((day.getDay() + 6) % 7));
  const days = Array.from({length: 7}, (_, index) => addDays(monday, index));
  const selectedKey = dateKey(day);
  const todayKey = dateKey(today);
  const grouped = groupBookingsByDay(bookings);
  const dayBookings = grouped.get(selectedKey) ?? [];
  const selectedBooking = selectedBookingId ? allBookings.find(booking => booking.id === selectedBookingId) : undefined;
  // 周历筛选只影响显示，已预约格仍可打开真实的有效预约。
  const bookingsBySlot = new Map(allBookings.filter(booking => booking.status === 'confirmed' &&
    dateKey(new Date(booking.slot.starts_at)) === selectedKey).map(booking => [booking.slot.id, booking.id]));
  // 表头提示和弹窗使用同一规则，只有预约窗口内的日期才提供时段编辑。
  const hasEditor = Boolean(accountId && canEditSlotDay(selectedKey, today.getTime()));
  const fullDate = new Intl.DateTimeFormat(locale, {dateStyle: 'full'});
  const weekday = new Intl.DateTimeFormat(locale, {weekday: 'short'});
  const range = new Intl.DateTimeFormat(locale, {year: 'numeric', month: 'short', day: 'numeric'});
  const sunday = days[6];
  let weekLabel = range.formatRange(monday, sunday);
  if (locale.startsWith('zh')) {
    // 中文周范围使用年月日，同一年只显示一次年份。
    const fullWeekDate = new Intl.DateTimeFormat(locale, {dateStyle: 'long'});
    const monthDay = new Intl.DateTimeFormat(locale, {month: 'long', day: 'numeric'});
    const endDate = monday.getFullYear() === sunday.getFullYear() ? monthDay : fullWeekDate;
    weekLabel = `${fullWeekDate.format(monday)} – ${endDate.format(sunday)}`;
  }
  const clock = new Intl.DateTimeFormat(locale, {hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
  const count = new Intl.NumberFormat(locale);

  const slots = slotQuery.result.phase === 'ready' ? slotQuery.result.data : [];
  // 周历只画等待预约的时段和学生预约，已关闭时段通过加号重新开放。
  const openSlots = slots.filter(slot => slot.is_open && !slot.is_booked && Date.parse(slot.starts_at) > today.getTime());
  const scopedEditor = selectedHour !== undefined || selectedSlotStart !== undefined;
  const week = days.map(date => {
    const key = dateKey(date);
    const entries = grouped.get(key) ?? [];
    const byHour = new Map<number, TutorTrialBooking[]>();
    // 课程按本地小时归位。同一格可保留多条记录，例如取消后又被预约。
    for (const booking of entries) {
      const hour = new Date(booking.slot.starts_at).getHours();
      const bucket = byHour.get(hour);
      if (bucket) bucket.push(booking);
      else byHour.set(hour, [booking]);
    }
    const open = openSlots.filter(slot => dateKey(new Date(slot.starts_at)) === key);
    const firstStartByHour = new Map<number, string>();
    if (slotQuery.result.phase === 'ready') {
      for (const start of availableStarts(key, today.getTime(), slots)) {
        const hour = new Date(start).getHours();
        // 同一小时只放一个加号，以最早可开放时间决定它在格内的位置。
        if (!firstStartByHour.has(hour)) firstStartByHour.set(hour, start);
      }
    }
    return {date, key, entries, byHour, open, firstStartByHour, editable: Boolean(accountId && canEditSlotDay(key, today.getTime()))};
  });
  // 默认展示日间时段。如果本周有早课或晚课，扩展网格以包含这些课程。
  const scheduledHours = week.flatMap(({byHour, open}) => [
    ...byHour.keys(),
    ...open.map(slot => new Date(slot.starts_at).getHours()),
  ]);
  const firstHour = Math.min(9, ...scheduledHours);
  const lastHour = Math.max(18, ...scheduledHours);
  const hours = Array.from({length: lastHour - firstHour + 1}, (_, index) => firstHour + index);
  const lockReasons = {
    past: copy.tutorSlotGridPast,
    outside: copy.tutorSlotGridOutside,
    unavailable: copy.tutorSlotGridUnavailable,
  };
  const slotsReady = slotQuery.result.phase === 'ready';
  const columns = 'grid grid-cols-7 lg:grid-cols-[3.75rem_repeat(7,minmax(0,1fr))]';

  // 大屏显示时间网格，小屏保留七天选择条。当天详情共用一个弹层。
  return <section className="grid min-w-0 gap-5" aria-label={copy.tutorWeek}>
    <div className="min-w-0 overflow-hidden rounded-2xl border border-brand-line bg-brand-panel">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-1">
          <h2 className="text-base font-semibold tracking-wide tabular-nums sm:text-lg" aria-live="polite">{weekLabel}</h2>
          {accountId && <p className="text-[13px] text-foreground/85"><span className="lg:hidden">{copy.tutorSlotCalendarHint}</span><span className="hidden lg:inline">{copy.tutorSlotGridHint}</span></p>}
        </div>
        <div className="flex items-center gap-1">
          <Button type="button" size="icon-sm" variant="ghost" aria-label={copy.tutorPreviousWeek} onClick={() => setSelected(addDays(day, -7))}><ChevronLeft aria-hidden="true"/></Button>
          <Button type="button" size="sm" variant="ghost"
            className="border border-brand-action-hover bg-brand-action/30 font-semibold text-foreground hover:bg-brand-action/50 hover:text-foreground dark:border-brand-action/45 dark:bg-brand-action/10 dark:text-brand-accent dark:hover:bg-brand-action/20 dark:hover:text-brand-accent"
            onClick={() => setSelected(undefined)}>{copy.calendarToday}</Button>
          <Button type="button" size="icon-sm" variant="ghost" aria-label={copy.tutorNextWeek} onClick={() => setSelected(addDays(day, 7))}><ChevronRight aria-hidden="true"/></Button>
        </div>
      </div>
      <TooltipProvider delayDuration={300}>
        <div className={columns + ' divide-x divide-brand-line border-t border-brand-line bg-brand-soft'}>
          <span aria-hidden="true" className="hidden lg:block"/>
          {week.map(({date, key, entries, open, editable}) => <Tooltip key={key}>
            <TooltipTrigger asChild>
              <button type="button"
                ref={element => {
                  if (element) dateTriggers.current.set(key, element);
                  else dateTriggers.current.delete(key);
                }}
                aria-haspopup="dialog" aria-current={key === todayKey ? 'date' : undefined}
                aria-label={fullDate.format(date) + ' · ' + copy.tutorDayCount.replace('{count}', count.format(entries.length))
                  + (open.length ? ' · ' + copy.tutorSlotOpenCount.replace('{count}', count.format(open.length)) : '')}
                onClick={event => openDay(date, event.currentTarget)}
                className="flex min-w-0 flex-col items-center gap-1 px-0.5 py-2.5 focus-visible:relative focus-visible:z-10 focus-visible:-outline-offset-2">
                <span className="text-xs text-brand-muted">{weekday.format(date)}</span>
                {/* 黄底标记今天。点击日期的反馈由当天安排弹窗提供。 */}
                <span className={`grid size-7 place-items-center rounded-md text-sm font-semibold tabular-nums ${key === todayKey ? 'bg-brand-action text-brand-on-action' : ''}`}>
                  {count.format(date.getDate())}
                </span>
                <span aria-hidden="true" className="flex items-center gap-1 text-xs text-brand-muted tabular-nums lg:hidden">
                  {entries.length ? count.format(entries.length) : '·'}
                  {open.length > 0 && <span className="size-1.5 rounded-full bg-brand-accent"/>}
                </span>
              </button>
            </TooltipTrigger>
            <TooltipContent>{editable ? copy.tutorSlotDateEditTooltip : copy.tutorSlotDateViewTooltip}</TooltipContent>
          </Tooltip>)}
        </div>
        <div className="hidden border-t border-brand-line lg:block">
          {hours.map(hour => {
            const rowLabel = clock.format(new Date(2024, 0, 1, hour));
            return <div key={hour} className={columns + ' min-h-10 divide-x divide-brand-line border-b border-brand-line last:border-b-0'}>
              <span className="flex items-center px-2 text-xs font-medium tabular-nums text-brand-muted">{rowLabel}</span>
              {week.map(({date, key, byHour, open, firstStartByHour}) => {
                const courses = byHour.get(hour) ?? [];
                const rowSlots = open.filter(slot => new Date(slot.starts_at).getHours() === hour);
                const start = firstStartByHour.get(hour);
                const startLabel = start ? clock.format(new Date(start)) : rowLabel;
                // 课程、开放时段和加号按实际开始时间混排，半点卡片不会盖过整点入口。
                const items = [
                  ...courses.map(booking => {
                    const upcoming = isUpcomingBooking(booking, today.getTime());
                    const status = upcoming ? copy.bookingConfirmed : copy.bookingCompleted;
                    const timeRange = clock.formatRange(new Date(booking.slot.starts_at), new Date(booking.slot.ends_at));
                    // 已预约用黄色实底突出，和「已开放」的灰色虚线卡片区分；深色模式只给已预约保留金色文字。
                    const tone = upcoming
                      ? trialStyles.calendarBookingActive
                      : trialStyles.calendarBookingInactive;
                    return {time: Date.parse(booking.slot.starts_at), node: <button type="button" key={booking.id} aria-haspopup="dialog"
                      onClick={event => openDay(date, event.currentTarget, {bookingId: booking.id})}
                      aria-label={[fullDate.format(date), timeRange, booking.student_display_name, status].join(' · ')}
                      className={`grid min-w-0 gap-0.5 rounded-md border-s-[3px] px-2 py-1.5 text-start transition-colors
                        ${tone}`}>
                      <time className="truncate text-xs font-medium tabular-nums" dateTime={booking.slot.starts_at}>{timeRange}</time>
                      <span className="truncate text-sm font-semibold">{booking.student_display_name}</span>
                      <span className={`truncate text-[11px] ${upcoming ? 'font-semibold' : ''}`}>{status}</span>
                    </button>};
                  }),
                  ...rowSlots.map(slot => {
                    const label = formatSlotTime(slot, locale);
                    const status = copy.tutorSlotOpen;
                    const slotStart = Date.parse(slot.starts_at);
                    return {time: slotStart, node: <button key={slot.id} type="button" aria-haspopup="dialog"
                      onClick={event => openDay(date, event.currentTarget, {slotStart})}
                      aria-label={[fullDate.format(date), label, status].join(' · ')}
                      className="grid min-w-0 gap-0.5 rounded-md border border-dashed border-brand-line bg-brand-soft px-2 py-1.5 text-start text-brand-accent hover:bg-brand-selected dark:text-brand-muted">
                      <time className="truncate text-xs tabular-nums" dateTime={slot.starts_at}>{label}</time>
                      <span className="text-[11px] font-medium">{status}</span>
                    </button>};
                  }),
                ];
                if (start) items.push({time: Date.parse(start), node: <Tooltip key="add">
                  <TooltipTrigger asChild>
                    <button type="button" aria-haspopup="dialog" disabled={slotQuery.busy}
                      aria-label={[copy.tutorSlotAdd, fullDate.format(date), startLabel].join(' · ')}
                      onClick={event => openDay(date, event.currentTarget, {hour})}
                      className="flex min-h-7 min-w-0 cursor-pointer items-center justify-center gap-1 rounded-md px-1 text-xs text-brand-muted hover:bg-brand-selected hover:text-brand-accent focus-visible:-outline-offset-2 disabled:cursor-default">
                      <Plus aria-hidden="true" className="size-3.5 shrink-0"/>
                      {(courses.length > 0 || rowSlots.length > 0) && <span className="truncate">{startLabel}</span>}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>{copy.tutorSlotGridAddTooltip.replace('{time}', rowLabel)}</TooltipContent>
                </Tooltip>});

                // 已过去的空格用接近底色的暖灰轻微区分，把视觉重点留给可操作时段。
                if (slotsReady && items.length === 0) {
                  const lockReason = slotHourLockReason(key, hour, today.getTime());
                  const reason = lockReasons[lockReason];
                  return <Tooltip key={key}>
                    <TooltipTrigger asChild>
                      <div className={`min-w-0 ${lockReason === 'past' ? 'bg-brand-soft/15' : 'bg-brand-soft/60'}`}>
                        <span className="sr-only">{fullDate.format(date)} · {rowLabel} · {reason}</span>
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>{reason}</TooltipContent>
                  </Tooltip>;
                }
                // 还能开放或已有开放时段的格子共用暖灰底，避免时段全部开放后底色变浅。
                const hasAvailability = Boolean(start) || rowSlots.length > 0;
                return <div key={key} className={`grid min-w-0 gap-1 p-1 ${items.length > 1 ? 'content-start' : ''} ${hasAvailability ? 'bg-brand-soft/55' : ''}`}>
                  {items.sort((a, b) => a.time - b.time).map(item => item.node)}
                </div>;
              })}
            </div>;
          })}
        </div>
      </TooltipProvider>
    </div>
    <Dialog.Root open={showDay} onOpenChange={open => {if (!slotQuery.busy) setShowDay(open);}}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50"/>
        {/* 同一份列表响应断点，窄屏贴底并保留安全区，长列表在弹层内部滚动。 */}
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-[51] flex max-h-[85dvh] min-w-0 flex-col rounded-t-2xl border border-border bg-card text-card-foreground shadow-xl
          sm:inset-x-auto sm:bottom-auto sm:top-1/2 sm:left-1/2 sm:w-[calc(100%_-_3rem)] sm:max-w-[640px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl"
          onCloseAutoFocus={event => {
            event.preventDefault();
            // 关闭时段后原周历卡片会移除，焦点回到当天的日期按钮。
            const trigger = dayTrigger.current?.isConnected ? dayTrigger.current : dateTriggers.current.get(selectedKey);
            trigger?.focus({preventScroll: true});
          }}>
          <header className="flex shrink-0 items-start justify-between gap-3 px-4 py-4 sm:px-6 sm:pt-6">
            <div className="min-w-0">
              <Dialog.Title className="text-lg font-semibold">{selectedBookingId ? copy.lessonDetails : scopedEditor ? copy.tutorSlotEdit : fullDate.format(day)}</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-brand-muted">
                {scopedEditor || selectedBookingId ? fullDate.format(day) : copy.tutorDayRecordCount.replace('{count}', count.format(dayBookings.length))}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button type="button" size="icon-sm" variant="ghost" disabled={slotQuery.busy} aria-label={copy.close}><X aria-hidden="true"/></Button>
            </Dialog.Close>
          </header>
          <div className={`min-h-0 px-4 pt-1 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6
            ${hasEditor && !selectedBookingId ? 'flex flex-col' : 'grid gap-5 overflow-y-auto overscroll-contain'}`}>
            {/* 从锁定格查看详情时只隐藏编辑器，返回后仍保留草稿和所选小时。 */}
            {hasEditor && (!selectedBookingId || fromDay) && <div hidden={Boolean(selectedBookingId)} className={selectedBookingId ? undefined : 'flex min-h-0 flex-col'}>
              <TutorAvailability key={selectedKey} day={selectedKey} initialHour={selectedHour} slotStart={selectedSlotStart} now={today.getTime()} copy={copy} locale={locale}
                slotQuery={slotQuery} onRefreshBookings={onRefreshBookings} onCancel={() => setShowDay(false)}
                bookingsBySlot={bookingsBySlot} onViewBooking={bookingId => setSelection({...selection, bookingId, fromDay: true})}/>
            </div>}
            {selectedBookingId && <>
              {fromDay && <Button type="button" size="sm" variant="ghost" className="w-fit"
                onClick={() => setSelection({hour: selectedHour, slotStart: selectedSlotStart})}><ArrowLeft aria-hidden="true"/>{copy.tutorBackToDay}</Button>}
              {selectedBooking ? renderLesson(selectedBooking) : <p className="text-sm text-muted-foreground">{copy.noBookingsOnDate}</p>}
            </>}
            {/* 历史日期和只读预览没有编辑网格，保留按日查看预约的入口。 */}
            {!hasEditor && !scopedEditor && !selectedBookingId && <section className="grid gap-2" aria-label={copy.tutorDayRecords}>
              <h3 className="text-sm font-semibold">{copy.tutorDayRecords}</h3>
              {dayBookings.length === 0 ? <p className="text-sm text-muted-foreground">{copy.noBookingsOnDate}</p> :
                <ul className="divide-y divide-brand-line">
                  {dayBookings.map(booking => {
                    const upcoming = isUpcomingBooking(booking, today.getTime());
                    const status = booking.status === 'cancelled' ? copy.bookingCancelled : upcoming ? copy.bookingConfirmed : copy.bookingCompleted;
                    return <li key={booking.id}>
                      <button type="button" className="flex min-h-11 w-full items-center gap-2 rounded-md px-2 py-2 text-start text-sm hover:bg-brand-soft"
                        onClick={() => setSelection({bookingId: booking.id, fromDay: true})}>
                        <span className="grid min-w-0 flex-1 gap-0.5 sm:flex sm:items-baseline sm:gap-3">
                          <time className="shrink-0 font-medium" dateTime={booking.slot.starts_at}>{formatSlotTime(booking.slot, locale)}</time>
                          <span className="min-w-0 wrap-anywhere">{booking.student_display_name}</span>
                        </span>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${upcoming
                          ? trialStyles.bookingConfirmedBadge : 'bg-muted text-muted-foreground'}`}>{status}</span>
                        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-brand-muted"/>
                      </button>
                    </li>;
                  })}
                </ul>}
            </section>}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  </section>;
}
