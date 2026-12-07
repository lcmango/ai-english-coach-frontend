'use client';

import Link from 'next/link';
import {Button} from '@/components/ui/button';
import type {TrialBooking} from '@/types/trial';
import BookingCard from './BookingCard';
import {groupBookingsByDay, isUpcomingBooking, type TrialCopy} from './trialUtils';

export default function BookingTimeline({matches, nextId, emptyMessage, canBookNew, copy, locale, now, onCancel, onBookNew}: {
  matches: TrialBooking[]; nextId?: string; emptyMessage: string; canBookNew: boolean;
  copy: TrialCopy; locale: string; now: number;
  onCancel: (booking: TrialBooking, trigger: HTMLButtonElement) => void; onBookNew?: () => void;
}) {
  const days = groupBookingsByDay(matches);
  const dateFormat = new Intl.DateTimeFormat(locale, {dateStyle: 'full'});

  return <section className="grid gap-5" aria-label={copy.bookingListView}>
    {days.size > 0 ? <ol className="relative ml-2 grid gap-5 border-l border-border pl-5 sm:ml-3 sm:gap-6 sm:pl-7">
      {Array.from(days, ([day, bookings]) => <li key={day} className="relative grid gap-2.5">
        <span aria-hidden="true" className={`absolute top-1.5 -left-[25px] size-2.5 rounded-full ring-4 ring-card sm:-left-[33px] ${bookings.some(booking => isUpcomingBooking(booking, now)) ? 'bg-primary' : 'bg-muted-foreground'}`}/>
        <h3 className="text-sm font-semibold text-foreground">
          <time dateTime={day}>{dateFormat.format(new Date(bookings[0].slot.starts_at))}</time>
        </h3>
        <ul className="grid gap-2">
          {bookings.map(booking => <li key={booking.id}>
            <BookingCard booking={booking} copy={copy} locale={locale} now={now} onCancel={onCancel}
              showDate={false} nextLesson={booking.id === nextId}/>
          </li>)}
        </ul>
      </li>)}
    </ol> : <div className="grid justify-items-start gap-3 rounded-xl border border-dashed border-border p-4">
      <p role="status" className="text-sm text-muted-foreground">
        {emptyMessage}
      </p>
      {canBookNew && (onBookNew
        ? <Button type="button" variant="outline" size="sm" onClick={onBookNew}>{copy.entry}</Button>
        : <Button variant="outline" size="sm" asChild><Link href={'/' + locale + '/trial'}>{copy.entry}</Link></Button>)}
    </div>}
  </section>;
}
