'use client';

import Link from 'next/link';
import {useEffect, useRef, useState} from 'react';
import {CalendarDays, ExternalLink} from 'lucide-react';
import {AlertDialog} from 'radix-ui';
import {Button} from '@/components/ui/button';
import {ApiHttpError} from '@/services/api';
import {trialService} from '@/services/trialService';
import type {TrialBooking} from '@/types/trial';
import TutorAvatar from './TutorAvatar';
import {formatSlot, meetingLink, type TrialCopy} from './trialUtils';

type CancelError = 'cancelWindowClosed' | 'bookingMissing' | 'cancelBookingFailed';

export default function BookingList({bookings, copy, locale, onCancelled, onRefresh, onBookNew}: {
  bookings: TrialBooking[]; copy: TrialCopy; locale: string;
  onCancelled: (booking: TrialBooking) => void; onRefresh: () => void; onBookNew?: () => void;
}) {
  const [now, setNow] = useState(Date.now);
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

  if (bookings.length === 0) return <div className="grid justify-items-start gap-3 rounded-xl border border-dashed border-border p-4">
    <p className="text-sm text-muted-foreground">{copy.bookingsEmpty}</p>
    {onBookNew
      ? <Button type="button" variant="outline" size="sm" onClick={onBookNew}>{copy.entry}</Button>
      : <Button variant="outline" size="sm" asChild><Link href={'/' + locale + '/trial'}>{copy.entry}</Link></Button>}
  </div>;

  const byStart = (a: TrialBooking, b: TrialBooking) => Date.parse(a.slot.starts_at) - Date.parse(b.slot.starts_at);
  const isActive = (booking: TrialBooking) => booking.status === 'confirmed' && Date.parse(booking.slot.ends_at) > now;
  const active = bookings.filter(isActive).sort(byStart);
  const previous = bookings.filter(booking => !isActive(booking)).sort((a, b) => byStart(b, a));
  const deadline = selected?.cancellation_deadline;
  const dateFormat = new Intl.DateTimeFormat(locale, {dateStyle: 'medium', timeStyle: 'short'});
  const zone = dateFormat.resolvedOptions().timeZone;

  return <div className="grid gap-4">
    <p ref={feedback} tabIndex={-1} role="status" className={notice ? 'text-sm text-primary' : 'sr-only'}>{notice}</p>
    <p className="text-xs text-muted-foreground">{copy.zone} · {zone}</p>
    {[{label: copy.upcomingBookings, items: active}, {label: copy.bookingHistory, items: previous}]
      .filter(group => group.items.length > 0).map(group => <div key={group.label} className="grid gap-2">
        <h3 className="text-sm font-medium text-muted-foreground">{group.label}</h3>
        <ul className="grid gap-3 sm:grid-cols-2">
          {group.items.map(booking => {
            const upcoming = isActive(booking);
            const cancelled = booking.status === 'cancelled';
            const meeting = upcoming ? meetingLink(booking.meeting_url) : null;
            const canCancel = upcoming && now <= Date.parse(booking.cancellation_deadline);
            const duration = (Date.parse(booking.slot.ends_at) - Date.parse(booking.slot.starts_at)) / 60_000;

            // 延续原预约回执的卡片结构，操作集中在卡片底部。
            return <li key={booking.id} className="flex min-w-0 flex-col gap-3 rounded-2xl border border-border bg-[#f2f7ef] p-4 dark:bg-[#17352b]">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-3">
                  <TutorAvatar tutor={booking.tutor}/>
                  <div className="min-w-0">
                    <strong className="wrap-anywhere">{booking.tutor.name}</strong>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {copy.goals[booking.needs.goal]} · {duration} {copy.minutes}
                    </p>
                  </div>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-xs ${upcoming ? 'bg-accent text-primary' : 'bg-muted text-muted-foreground'}`}>
                  {cancelled ? copy.bookingCancelled : upcoming ? copy.bookingConfirmed : copy.bookingCompleted}
                </span>
              </div>
              <div className="flex items-start gap-2 border-t border-border pt-3 text-sm">
                <CalendarDays aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary"/>
                <div>
                  <p className="text-xs text-muted-foreground">{copy.slotLabel}</p>
                  <p className="mt-0.5 font-medium">{formatSlot(booking.slot, locale)}</p>
                </div>
              </div>
              {upcoming && <div className="mt-auto grid gap-2 pt-1">
                {!meeting && <p className="text-xs text-muted-foreground">{copy.meetingNote}</p>}
                {!canCancel && <p className="text-xs text-muted-foreground">{copy.cancelWindowClosed}</p>}
                {(meeting || canCancel) && <div className="flex flex-wrap items-center gap-2">
                  {meeting && <Button asChild size="sm" className="rounded-full">
                    <a href={meeting} target="_blank" rel="noopener noreferrer">{copy.join}<ExternalLink aria-hidden="true"/></a>
                  </Button>}
                  {canCancel && <Button type="button" size="sm" variant="ghost" onClick={event => select(booking, event.currentTarget)}>
                    {copy.cancelBooking}
                  </Button>}
                </div>}
              </div>}
            </li>;
          })}
        </ul>
      </div>)}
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
