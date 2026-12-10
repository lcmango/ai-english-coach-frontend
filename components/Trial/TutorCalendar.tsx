'use client';

import {useRef, useState, type ReactNode} from 'react';
import {ArrowLeft, ChevronRight, Plus, X} from 'lucide-react';
import {Dialog} from 'radix-ui';
import {Button} from '@/components/ui/button';
import {Tooltip, TooltipContent, TooltipProvider, TooltipTrigger} from '@/components/ui/tooltip';
import {useTutorSlots} from '@/stores/trialStore';
import type {TutorBooking} from '@/types/lesson';
import TutorAvailability, {availableStarts, canEditSlotDay, slotHourLockReason} from './TutorAvailability';
import CourseWeek, {courseWeekDays, weekDayButton, WeekCourseButton} from './CourseWeek';
import {trialStyles} from './trialStyles';
import {dateKey, formatSlotTime, groupBookingsByDay, isUpcomingBooking, type TrialCopy} from './trialUtils';

export default function TutorCalendar({today, bookings, allBookings, copy, locale, renderLesson, accountId, onRefreshBookings,
  weekDate, onWeekChange}: {
  today: Date; bookings: TutorBooking[]; allBookings: TutorBooking[]; copy: TrialCopy; locale: string;
  accountId?: string; onRefreshBookings: () => void;
  weekDate?: Date; onWeekChange: (date?: Date) => void;
  renderLesson: (booking: TutorBooking) => ReactNode;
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
  // 周历位置由 URL 控制，弹窗选中的日期和编辑状态仍独立保留。
  const weekAnchor = weekDate ?? today;
  const day = selected ?? weekAnchor;
  const days = courseWeekDays(weekAnchor);
  const selectedKey = dateKey(day);
  const todayKey = dateKey(today);
  const grouped = groupBookingsByDay(bookings);
  const dayBookings = grouped.get(selectedKey) ?? [];
  const selectedBooking = selectedBookingId ? allBookings.find(booking => booking.id === selectedBookingId) : undefined;
  // 周历筛选只影响显示，已预约格仍可打开真实的有效预约。
  const bookingsBySlot = new Map(allBookings.filter(booking => booking.lesson_type === 'trial' && booking.status === 'confirmed' &&
    dateKey(new Date(booking.slot.starts_at)) === selectedKey).map(booking => [booking.slot.id, booking.id]));
  // 表头提示和弹窗使用同一规则，只有预约窗口内的日期才提供时段编辑。
  const hasEditor = Boolean(accountId && canEditSlotDay(selectedKey, today.getTime()));
  const fullDate = new Intl.DateTimeFormat(locale, {dateStyle: 'full'});
  const clock = new Intl.DateTimeFormat(locale, {hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
  const count = new Intl.NumberFormat(locale);

  const slots = slotQuery.result.phase === 'ready' ? slotQuery.result.data : [];
  const occupied = allBookings.filter(booking => booking.status === 'confirmed');
  // 使用半开区间判断真实占用。筛掉某节课时，它占用的试听时段也不能显示成可约。
  function overlapsBooking(start: number, end: number) {
    return occupied.some(({slot}) => Date.parse(slot.starts_at) < end && Date.parse(slot.ends_at) > start);
  }

  const openSlots = slots.filter(slot => slot.is_open && !slot.is_booked && Date.parse(slot.starts_at) > today.getTime() &&
    !overlapsBooking(Date.parse(slot.starts_at), Date.parse(slot.ends_at)));
  const scopedEditor = selectedHour !== undefined || selectedSlotStart !== undefined;
  const week = days.map(date => {
    const key = dateKey(date);
    const entries = grouped.get(key) ?? [];
    const open = openSlots.filter(slot => dateKey(new Date(slot.starts_at)) === key);
    const startByHour = new Map<number, string>();
    if (slotQuery.result.phase === 'ready') {
      for (const start of availableStarts(key, today.getTime(), slots)) {
        const time = Date.parse(start);
        const hour = new Date(time).getHours();
        // 每天每小时只显示一个入口，以最早可开放的时段定位。点击仍可编辑这一小时。
        if (!startByHour.has(hour) && !overlapsBooking(time, time + 25 * 60_000)) startByHour.set(hour, start);
      }
    }
    return {date, key, entries, open, startByHour, editable: Boolean(accountId && canEditSlotDay(key, today.getTime()))};
  });
  const scheduledHours = week.flatMap(({entries, open}) =>
    [...entries.map(booking => booking.slot), ...open].map(slot => new Date(slot.starts_at).getHours()));
  const lessonType = (booking: TutorBooking) => booking.lesson_type === 'formal' ? copy.formalLesson : copy.trialLesson;
  const dayRecords = hasEditor ? dayBookings.filter(booking => booking.lesson_type === 'formal') : dayBookings;
  const lockReasons = {
    past: copy.tutorSlotGridPast,
    outside: copy.tutorSlotGridOutside,
    unavailable: copy.tutorSlotGridUnavailable,
  };
  const slotsReady = slotQuery.result.phase === 'ready';
  return <div className="grid min-w-0 gap-5">
    <TooltipProvider delayDuration={300}>
      <CourseWeek week={week} today={today} copy={copy} locale={locale} scheduledHours={scheduledHours}
        onWeekChange={date => {setSelected(undefined); onWeekChange(date);}}
        headerHint={accountId && <p className="text-[13px] text-foreground/85"><span className="lg:hidden">{copy.tutorSlotCalendarHint}</span><span className="hidden lg:inline">{copy.tutorSlotGridHint}</span></p>}
        renderDay={({date, key, entries, open, editable}, dateLabel, content) => <Tooltip key={key}>
          <TooltipTrigger asChild>
            <button type="button"
              ref={element => {
                if (element) dateTriggers.current.set(key, element);
                else dateTriggers.current.delete(key);
              }}
              aria-haspopup="dialog" aria-current={key === todayKey ? 'date' : undefined}
              aria-label={dateLabel + ' · ' + copy.tutorDayCount.replace('{count}', count.format(entries.length))
                + (open.length ? ' · ' + copy.tutorSlotOpenCount.replace('{count}', count.format(open.length)) : '')}
              onClick={event => openDay(date, event.currentTarget)}
              className={weekDayButton}>
              {content}
              <span aria-hidden="true" className="flex items-center gap-1 text-xs text-brand-muted tabular-nums lg:hidden">
                {entries.length ? count.format(entries.length) : '·'}
                {open.length > 0 && <span className="size-1.5 rounded-full bg-brand-accent"/>}
              </span>
            </button>
          </TooltipTrigger>
          <TooltipContent>{editable ? copy.tutorSlotDateEditTooltip : copy.tutorSlotDateViewTooltip}</TooltipContent>
        </Tooltip>}
        renderHour={({date, key, entries, open, startByHour}, hour, rowLabel) => {
          // 沿用原小时行布局。跨小时的课程只在开课行显示一次，卡片内保留完整起止时间。
          const courses = entries.filter(booking => new Date(booking.slot.starts_at).getHours() === hour);
          const rowSlots = open.filter(slot => new Date(slot.starts_at).getHours() === hour);
          const start = startByHour.get(hour);
          const startLabel = start ? clock.format(new Date(start)) : rowLabel;
          // 课程、开放时段和加号按实际开始时间混排，半点卡片不会盖过整点入口。
          const items = [
            ...courses.map(booking => {
              const upcoming = isUpcomingBooking(booking, today.getTime());
              const status = booking.status === 'student_no_show' ? copy.lessonNoShow
                : upcoming ? copy.bookingConfirmed
                : booking.lesson_type === 'formal' && booking.status === 'confirmed' ? copy.lessonAwaitingSettlement : copy.bookingCompleted;
              const label = [lessonType(booking), status].join(' · ');
              return {time: Date.parse(booking.slot.starts_at), node: <WeekCourseButton
                key={booking.lesson_type + ':' + booking.id} slot={booking.slot} locale={locale}
                dateLabel={fullDate.format(date)} name={booking.student_display_name} label={label} upcoming={upcoming}
                onClick={event => openDay(date, event.currentTarget, {bookingId: booking.id})}/>};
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
        }}/>
    </TooltipProvider>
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
            {/* 当天可编辑时，正式课仍可从日期弹窗查看，不混进试听时段编辑器。 */}
            {hasEditor && !scopedEditor && !selectedBookingId && dayRecords.length > 0 && <ul className="mb-3 max-h-32 shrink-0 divide-y divide-brand-line overflow-y-auto rounded-xl bg-brand-soft px-2">
              {dayRecords.map(booking => <li key={booking.id}>
                <button type="button" className="flex min-h-10 w-full flex-wrap items-center gap-x-2 px-2 text-start text-sm hover:text-brand-accent"
                  onClick={() => setSelection({bookingId: booking.id, fromDay: true})}>
                  <time dateTime={booking.slot.starts_at}>{formatSlotTime(booking.slot, locale)}</time>
                  <span>{booking.student_display_name} · {lessonType(booking)}</span>
                </button>
              </li>)}
            </ul>}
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
                    const status = booking.status === 'student_no_show' ? copy.lessonNoShow
                      : upcoming ? copy.bookingConfirmed
                      : booking.lesson_type === 'formal' && booking.status === 'confirmed' ? copy.lessonAwaitingSettlement : copy.bookingCompleted;
                    return <li key={booking.id}>
                      <button type="button" className="flex min-h-11 w-full items-center gap-2 rounded-md px-2 py-2 text-start text-sm hover:bg-brand-soft"
                        onClick={() => setSelection({bookingId: booking.id, fromDay: true})}>
                        <span className="grid min-w-0 flex-1 gap-0.5 sm:flex sm:items-baseline sm:gap-3">
                          <time className="shrink-0 font-medium" dateTime={booking.slot.starts_at}>{formatSlotTime(booking.slot, locale)}</time>
                          <span className="min-w-0 wrap-anywhere">{booking.student_display_name} · {lessonType(booking)}</span>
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
  </div>;
}
