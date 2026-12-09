'use client';

import {useEffect, useId, useRef, useState} from 'react';
import {CalendarDays, LayoutList, Search, X} from 'lucide-react';
import {AlertDialog, Dialog} from 'radix-ui';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Select} from '@/components/ui/select';
import {useSuccessToast} from '@/components/ui/success-toast';
import {trialStyles} from './trialStyles';
import {ApiHttpError} from '@/services/api';
import {trialService} from '@/services/trialService';
import type {TrialBooking} from '@/types/trial';
import BookingCalendar from './BookingCalendar';
import BookingCard from './BookingCard';
import BookingTimeline from './BookingTimeline';
import {dateKey, formatSlot, groupBookingsByDay, isUpcomingBooking, type TrialCopy} from './trialUtils';

type CourseStatusFilter = 'all' | 'confirmed' | 'completed' | 'cancelled';
type CancelError = 'cancelWindowClosed' | 'bookingMissing' | 'cancelBookingFailed';

export default function BookingList({bookings, copy, locale, onCancelled, onRefresh}: {
  bookings: TrialBooking[]; copy: TrialCopy; locale: string;
  onCancelled: (booking: TrialBooking) => void; onRefresh: () => void;
}) {
  const [now, setNow] = useState(Date.now);
  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [status, setStatus] = useState<CourseStatusFilter>('confirmed');
  const statusId = useId();
  const [query, setQuery] = useState('');
  const search = useRef<HTMLInputElement>(null);
  const [month, setMonth] = useState<Date>();
  const [calendarSelection, setCalendarSelection] = useState<{day: Date; bookingId?: string}>();
  const calendarTrigger = useRef<HTMLButtonElement>(null);
  const [selected, setSelected] = useState<TrialBooking | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<CancelError | null>(null);
  const notifySuccess = useSuccessToast();
  const submitting = useRef(false);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const viewButton = useRef<HTMLButtonElement>(null);
  const calendarCloseButton = useRef<HTMLButtonElement>(null);

  // 截止时间来自服务端；定时更新仅用于按钮显示，是否允许取消仍由后端决定。
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);

  function changeView(next: 'list' | 'calendar') {
    setView(next);
    // 日期筛选只属于日历视图，切回列表时关闭日期详情，列表筛选和浏览月份各自保留。
    if (next === 'list') setCalendarSelection(undefined);
    // 已取消课程只在列表可查，从取消记录进入月历时恢复「全部状态」。
    if (next === 'calendar' && status === 'cancelled') setStatus('all');
  }

  // 保存实际触发按钮，关闭通过 Portal 渲染的详情后把焦点还给月历。
  function openCalendarDetails(day: Date, button: HTMLButtonElement, bookingId?: string) {
    calendarTrigger.current = button;
    setCalendarSelection({day, bookingId});
  }

  function select(booking: TrialBooking, button: HTMLButtonElement) {
    trigger.current = button;
    setError(null);
    setSelected(booking);
  }

  async function cancel() {
    if (!selected || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError(null);
    try {
      const receipt = await trialService.cancel(selected.id);
      onCancelled(receipt);
      // 只在收到取消回执后通知，避免提示被误认为属于列表中仍有效的课程。
      notifySuccess(copy.bookingCancelledNotice);
      setSelected(null);
    } catch (reason) {
      const status = reason instanceof ApiHttpError ? reason.status : 0;
      if (status === 401) {
        setSelected(null);
        onRefresh();
        return;
      }
      if (status === 409) {
        setNow(Date.now());
        setError('cancelWindowClosed');
      } else {
        setError(status === 404 ? 'bookingMissing' : 'cancelBookingFailed');
      }
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  const byStart = (a: TrialBooking, b: TrialBooking) => Date.parse(a.slot.starts_at) - Date.parse(b.slot.starts_at);
  const isActive = (booking: TrialBooking) => isUpcomingBooking(booking, now);
  const active = bookings.filter(isActive).sort(byStart);
  const previous = bookings.filter(booking => !isActive(booking)).sort((a, b) => byStart(b, a));
  const today = new Date(now);
  // 已确认且过了结束时间的课程归入「已结束」。
  const filteredByStatus = status === 'all' ? [...active, ...previous]
    : status === 'confirmed' ? active
    : previous.filter(booking => (booking.status === 'cancelled') === (status === 'cancelled'));
  const normalize = (value: string) => value.normalize('NFKC').toLocaleLowerCase(locale);
  const keywords = normalize(query).trim().split(/\s+/).filter(Boolean);
  const matches = filteredByStatus.filter(booking => {
    const text = normalize([booking.tutor.name, copy.trialLesson, copy.goals[booking.needs.goal]].join(' '));
    return keywords.every(keyword => text.includes(keyword));
  });
  const emptyMessage = status === 'confirmed' && keywords.length === 0
    ? copy.bookingsUpcomingEmpty : copy.bookingNoMatches;
  const selectedDay = calendarSelection?.day;
  const selectedKey = selectedDay ? dateKey(selectedDay) : null;
  const selectedId = calendarSelection?.bookingId;

  // 月历格子、日期详情和默认月份共用同一批课程。「全部状态」也排除已取消课程。
  const calendarMatches = matches.filter(booking => booking.status !== 'cancelled');
  const initialBooking = calendarMatches[0];
  const bookingsByDay = groupBookingsByDay([...calendarMatches].sort(byStart));
  const calendarBookings = selectedKey ? (bookingsByDay.get(selectedKey) ?? []) : [];
  const detailBookings = selectedId ? calendarBookings.filter(booking => booking.id === selectedId) : calendarBookings;
  const deadline = selected?.cancellation_deadline;
  const dateFormat = new Intl.DateTimeFormat(locale, {dateStyle: 'medium', timeStyle: 'short'});
  const zone = dateFormat.resolvedOptions().timeZone;

  return <div className="grid gap-4">
    {/* 桌面工具栏左侧切视图，右侧筛课程。窄屏允许控件换行。 */}
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className={trialStyles.switchGroup} role="group" aria-label={copy.bookingView}>
        {([{value: 'list', icon: LayoutList, label: copy.bookingListView},
          {value: 'calendar', icon: CalendarDays, label: copy.bookingCalendarView}] as const).map(({value, icon: Icon, label}) =>
          <button key={value} ref={view === value ? viewButton : undefined} type="button"
            className={trialStyles.switchButton + (view === value ? ' ' + trialStyles.switchActive : '')}
            aria-pressed={view === value} onClick={() => changeView(value)}>
            <Icon aria-hidden="true" className="size-4"/>{label}
          </button>)}
      </div>
      <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
        <div className="relative w-full sm:w-64">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"/>
          <Input ref={search} type="search" value={query} onChange={event => setQuery(event.target.value)}
            aria-label={copy.bookingSearch} placeholder={copy.bookingSearchPlaceholder}
            className="h-10 rounded-xl bg-card pr-10 pl-9 [&::-webkit-search-cancel-button]:appearance-none"/>
          {query && <Button type="button" size="icon-sm" variant="ghost" className="absolute top-1/2 right-1 -translate-y-1/2"
            aria-label={copy.bookingClearSearch} onClick={() => {setQuery(''); search.current?.focus();}}>
            <X aria-hidden="true"/>
          </Button>}
        </div>
        <label className="sr-only" htmlFor={statusId}>{copy.courseStatusFilter}</label>
        <div className="w-full sm:w-36">
          <Select id={statusId} value={status} placeholder={copy.courseStatusFilter} className="h-10 rounded-xl bg-card"
            options={{all: copy.allBookingStatuses, confirmed: copy.bookingConfirmed, completed: copy.bookingCompleted, cancelled: copy.bookingCancelled}}
            onValueChange={value => {
              setStatus(value as CourseStatusFilter);
              // 切换视图时一并关闭月历日期详情，保留当前搜索词。
              if (value === 'cancelled') changeView('list');
            }}/>
        </div>
      </div>
    </div>
    <p className="text-xs text-brand-muted">{copy.zone} · {zone}</p>
    {view === 'calendar' && !calendarMatches.length && <p role="status" className="text-sm text-brand-muted">{emptyMessage}</p>}
    {view === 'calendar' && <BookingCalendar
      month={month ?? (initialBooking ? new Date(initialBooking.slot.starts_at) : today)} today={today}
      bookingsByDay={bookingsByDay} selectedDay={selectedKey} selectedId={selectedId} locale={locale} copy={copy}
      onMonthChange={date => {
        setMonth(date);
        setCalendarSelection(undefined);
      }}
      onSelectDay={(day, button) => openCalendarDetails(day, button)}
      onSelectBooking={openCalendarDetails}/>}
    {view === 'list' && <BookingTimeline matches={matches} nextId={active[0]?.id} emptyMessage={emptyMessage}
      copy={copy} locale={locale} now={now} onCancel={select}/>}
    <Dialog.Root open={view === 'calendar' && Boolean(selectedDay)} onOpenChange={open => {
      if (!open) setCalendarSelection(undefined);
    }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50"/>
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[51] grid max-h-[calc(100dvh_-_32px)] w-[calc(100%_-_32px)] max-w-[560px] -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-xl sm:p-6"
          onCloseAutoFocus={event => {
            event.preventDefault();
            calendarTrigger.current?.focus();
          }}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="text-lg font-semibold">{copy.myBookings}</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-muted-foreground">
                {selectedDay?.toLocaleDateString(locale, {dateStyle: 'full'})} · {zone}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button ref={calendarCloseButton} type="button" size="icon-sm" variant="ghost" aria-label={copy.close}><X aria-hidden="true"/></Button>
            </Dialog.Close>
          </div>
          {detailBookings.length ? <ul className="grid gap-3">
            {detailBookings.map(booking => <li key={booking.id}>
              <BookingCard booking={booking} copy={copy} locale={locale} now={now} onCancel={select}/>
            </li>)}
          </ul> : <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
            {copy.noBookingsOnDate}
          </p>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
    <AlertDialog.Root open={selected !== null} onOpenChange={open => {
      if (!open && !submitting.current) setSelected(null);
    }}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-[60] bg-black/50"/>
        <AlertDialog.Content className="fixed left-1/2 top-1/2 z-[61] grid w-[calc(100%_-_32px)] max-w-[440px] max-h-[calc(100dvh_-_32px)] overflow-y-auto -translate-x-1/2 -translate-y-1/2 gap-4 rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-xl sm:p-6"
          onEscapeKeyDown={event => {if (submitting.current) event.preventDefault();}}
          onCloseAutoFocus={event => {
            event.preventDefault();
            // 原按钮被移除时，将焦点留在当前视图，浮动通知不抢焦点。
            if (trigger.current?.isConnected) trigger.current.focus();
            else (calendarCloseButton.current ?? viewButton.current)?.focus();
          }}>
          <div>
            <AlertDialog.Title className="text-lg font-semibold">{copy.cancelBooking}</AlertDialog.Title>
            <AlertDialog.Description className="mt-1 text-sm text-muted-foreground">{copy.cancelBookingNotice}</AlertDialog.Description>
          </div>
          {selected && <div className="rounded-lg bg-muted px-3 py-2 text-sm">
            <strong>{selected.tutor.name}</strong>
            <p>{formatSlot(selected.slot, locale)}</p>
            {deadline && Number.isFinite(Date.parse(deadline)) && <p className="mt-1 text-xs text-muted-foreground">
              {copy.cancelDeadline} · {dateFormat.format(Date.parse(deadline))} ({zone})
            </p>}
          </div>}
          {error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{copy[error]}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <AlertDialog.Cancel asChild>
              <Button type="button" variant="outline" disabled={busy}
                className="rounded-lg dark:border-brand-line dark:bg-card dark:text-card-foreground dark:hover:bg-brand-soft">
                {copy.keepBooking}
              </Button>
            </AlertDialog.Cancel>
            {error === 'bookingMissing' || error === 'cancelWindowClosed'
              ? <Button type="button" onClick={() => {setSelected(null); onRefresh();}}>{copy.refreshBookings}</Button>
              : <Button type="button" variant="destructive" disabled={busy} onClick={() => void cancel()}
                className="rounded-lg dark:border dark:border-rose-800 dark:bg-rose-950 dark:text-rose-100 dark:hover:bg-rose-900">
                {busy ? copy.cancellingBooking : copy.confirmCancellation}
              </Button>}
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  </div>;
}
