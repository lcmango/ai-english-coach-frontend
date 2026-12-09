'use client';

import Link from 'next/link';
import type {ReactNode} from 'react';
import {Button} from '@/components/ui/button';
import type {TrialBooking} from '@/types/trial';
import BookingCard from './BookingCard';
import {groupBookingsByDay, isUpcomingBooking, type TrialCopy} from './trialUtils';

export default function BookingTimeline({matches, nextId, emptyMessage, canBookNew, copy, locale, now, onCancel, onBookNew}: {
  matches: TrialBooking[]; nextId?: string; emptyMessage: string; canBookNew: boolean;
  copy: TrialCopy; locale: string; now: number;
  onCancel: (booking: TrialBooking, trigger: HTMLButtonElement) => void; onBookNew?: () => void;
}) {
  return <section className="grid gap-5" aria-label={copy.bookingListView}>
    {matches.length > 0 ? <BookingDayTimeline bookings={matches} locale={locale} now={now}
      renderBooking={booking => <BookingCard booking={booking} copy={copy} locale={locale} now={now} onCancel={onCancel}
        showDate={false} nextLesson={booking.id === nextId}/>}/> : <div className="grid justify-items-start gap-3 rounded-xl border border-dashed border-border p-4">
      <p role="status" className="text-sm text-muted-foreground">
        {emptyMessage}
      </p>
      {canBookNew && (onBookNew
        ? <Button type="button" variant="outline" size="sm" onClick={onBookNew}>{copy.entry}</Button>
        : <Button variant="outline" size="sm" asChild><Link href={'/' + locale + '/trial'}>{copy.entry}</Link></Button>)}
    </div>}
  </section>;
}

// 师生端共用按本地日期分组的时间线。调用方决定课程顺序、分页和卡片内可用的操作。
export function BookingDayTimeline<T extends Pick<TrialBooking, 'id' | 'slot' | 'status'>>({
  bookings, locale, now, renderBooking,
}: {
  bookings: T[]; locale: string; now: number; renderBooking: (booking: T) => ReactNode;
}) {
  const days = groupBookingsByDay(bookings);
  const dateFormat = new Intl.DateTimeFormat(locale, {dateStyle: 'full'});

  return <ol className="relative ml-2 grid gap-5 border-l border-border pl-5 sm:ml-3 sm:gap-6 sm:pl-7">
    {Array.from(days, ([day, entries]) => <li key={day} className="relative grid gap-2.5">
      <span aria-hidden="true" className={`absolute top-1.5 -left-[25px] size-2.5 rounded-full ring-4 ring-card sm:-left-[33px] ${entries.some(booking => isUpcomingBooking(booking, now)) ? 'bg-primary' : 'bg-muted-foreground'}`}/>
      <h3 className="text-sm font-semibold text-foreground">
        <time dateTime={day}>{dateFormat.format(new Date(entries[0].slot.starts_at))}</time>
      </h3>
      <ul className="grid gap-2">
        {entries.map(booking => <li key={booking.id}>{renderBooking(booking)}</li>)}
      </ul>
    </li>)}
  </ol>;
}
