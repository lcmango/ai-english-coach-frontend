'use client';

import {useEffect, useRef, useState} from 'react';
import {CalendarDays, LayoutList, X} from 'lucide-react';
import {AlertDialog, Dialog} from 'radix-ui';
import {Button} from '@/components/ui/button';
import {ApiHttpError} from '@/services/api';
import {trialService} from '@/services/trialService';
import type {TrialBooking} from '@/types/trial';
import BookingCalendar from './BookingCalendar';
import BookingCard from './BookingCard';
import BookingTimeline from './BookingTimeline';
import {dateKey, formatSlot, groupBookingsByDay, isUpcomingBooking, type TrialCopy} from './trialUtils';

type CancelError = 'cancelWindowClosed' | 'bookingMissing' | 'cancelBookingFailed';

export default function BookingList({bookings, copy, locale, onCancelled, onRefresh, onBookNew}: {
  bookings: TrialBooking[]; copy: TrialCopy; locale: string;
  onCancelled: (booking: TrialBooking) => void; onRefresh: () => void; onBookNew?: () => void;
}) {
  const [now, setNow] = useState(Date.now);
  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [month, setMonth] = useState<Date>();
  const [calendarSelection, setCalendarSelection] = useState<{day: Date; bookingId?: string}>();
  const calendarTrigger = useRef<HTMLButtonElement>(null);
  const [selected, setSelected] = useState<TrialBooking | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<CancelError | null>(null);
  const [notice, setNotice] = useState('');
  const submitting = useRef(false);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const feedback = useRef<HTMLParagraphElement>(null);

  // 截止时间来自服务端；定时更新仅用于按钮显示，是否允许取消仍由后端决定。
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);

  function changeView(next: 'list' | 'calendar') {
    setView(next);
    // 日期筛选只属于日历视图，回到列表时恢复全部预约，保留上次浏览的月份。
    if (next === 'list') setCalendarSelection(undefined);
  }

  // 保存实际触发按钮，关闭通过 Portal 渲染的详情后把焦点还给月历。
  function openCalendarDetails(day: Date, button: HTMLButtonElement, bookingId?: string) {
    calendarTrigger.current = button;
    setNotice('');
    setCalendarSelection({day, bookingId});
  }

  function select(booking: TrialBooking, button: HTMLButtonElement) {
    trigger.current = button;
    setError(null);
    setNotice('');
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
      setNotice(copy.bookingCancelledNotice);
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
  const initialBooking = active[0] ?? previous[0];
  const selectedDay = calendarSelection?.day;
  const selectedKey = selectedDay ? dateKey(selectedDay) : null;
  const selectedId = calendarSelection?.bookingId;

  // 按本地日期读取弹窗里的预约，取消后仍显示当天的已取消记录。
  const bookingsByDay = groupBookingsByDay([...bookings].sort(byStart));
  const calendarBookings = selectedKey ? (bookingsByDay.get(selectedKey) ?? []) : [];
  const detailBookings = selectedId ? calendarBookings.filter(booking => booking.id === selectedId) : calendarBookings;
  const deadline = selected?.cancellation_deadline;
  const dateFormat = new Intl.DateTimeFormat(locale, {dateStyle: 'medium', timeStyle: 'short'});
  const zone = dateFormat.resolvedOptions().timeZone;

  const statusNotice = <p ref={feedback} tabIndex={-1} role="status"
    className={notice ? 'text-sm text-primary' : 'sr-only'}>{notice}</p>;

  return <div className="grid gap-4">
    {view === 'list' && statusNotice}
    <div className="flex justify-end">
      <div className="inline-flex gap-1 rounded-xl bg-muted p-1" role="group" aria-label={copy.bookingView}>
        <Button type="button" size="sm" variant={view === 'list' ? 'outline' : 'ghost'}
          className="rounded-lg" aria-pressed={view === 'list'} onClick={() => changeView('list')}>
          <LayoutList aria-hidden="true"/>{copy.bookingListView}
        </Button>
        <Button type="button" size="sm" variant={view === 'calendar' ? 'outline' : 'ghost'}
          className="rounded-lg" aria-pressed={view === 'calendar'} onClick={() => changeView('calendar')}>
          <CalendarDays aria-hidden="true"/>{copy.bookingCalendarView}
        </Button>
      </div>
    </div>
    {view === 'calendar' && <BookingCalendar
      month={month ?? (initialBooking ? new Date(initialBooking.slot.starts_at) : today)} today={today}
      bookingsByDay={bookingsByDay} selectedDay={selectedKey} selectedId={selectedId} locale={locale} copy={copy}
      onMonthChange={date => {
        setMonth(date);
        setCalendarSelection(undefined);
      }}
      onSelectDay={(day, button) => openCalendarDetails(day, button)}
      onSelectBooking={openCalendarDetails}/>}
    <p className="text-xs text-muted-foreground">{copy.zone} · {zone}</p>
    {view === 'list' && <BookingTimeline upcoming={active} previous={previous} copy={copy} locale={locale}
      now={now} onCancel={select} onBookNew={onBookNew}/>}
    <Dialog.Root open={view === 'calendar' && Boolean(selectedDay)} onOpenChange={open => {
      if (!open) setCalendarSelection(undefined);
    }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50"/>
        <Dialog.Content className="account-ui fixed left-1/2 top-1/2 z-[51] grid max-h-[calc(100dvh_-_32px)] w-[calc(100%_-_32px)] max-w-[560px] -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-xl sm:p-6"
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
              <Button type="button" size="icon-sm" variant="ghost" aria-label={copy.close}><X aria-hidden="true"/></Button>
            </Dialog.Close>
          </div>
          {statusNotice}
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
        <AlertDialog.Content className="account-ui fixed left-1/2 top-1/2 z-[61] grid w-[calc(100%_-_32px)] max-w-[440px] max-h-[calc(100dvh_-_32px)] overflow-y-auto -translate-x-1/2 -translate-y-1/2 gap-4 rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-xl sm:p-6"
          onEscapeKeyDown={event => {if (submitting.current) event.preventDefault();}}
          onCloseAutoFocus={event => {
            event.preventDefault();
            // 取消成功后原按钮会消失，将焦点移到列表中的结果提示。
            if (trigger.current?.isConnected) trigger.current.focus();
            else feedback.current?.focus();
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
            <AlertDialog.Cancel asChild><Button type="button" variant="outline" disabled={busy}>{copy.keepBooking}</Button></AlertDialog.Cancel>
            {error === 'bookingMissing' || error === 'cancelWindowClosed'
              ? <Button type="button" onClick={() => {setSelected(null); onRefresh();}}>{copy.refreshBookings}</Button>
              : <Button type="button" variant="destructive" disabled={busy} onClick={() => void cancel()}>
                {busy ? copy.cancellingBooking : copy.confirmCancellation}
              </Button>}
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  </div>;
}
