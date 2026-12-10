'use client';

import type {ReactNode} from 'react';
import {studentCourseKey, type StudentCourse} from './studentCourse';
import {groupBookingsByDay, isUpcomingBooking, type TrialCopy} from './trialUtils';

type TimelineBooking = Parameters<typeof isUpcomingBooking>[0] & {id: string};

export default function BookingTimeline({matches, emptyMessage, copy, locale, now, renderBooking}: {
  matches: StudentCourse[]; emptyMessage: string;
  copy: TrialCopy; locale: string; now: number; renderBooking: (booking: StudentCourse) => ReactNode;
}) {
  return <section className="grid gap-5" aria-label={copy.bookingListView}>
    {matches.length > 0 ? <BookingDayTimeline bookings={matches} locale={locale} now={now}
      renderBooking={renderBooking} bookingKey={studentCourseKey}/> : <div className="grid min-h-40 place-items-center rounded-xl border border-dashed border-border p-4 text-center sm:min-h-56">
      <p role="status" className="text-sm text-muted-foreground">
        {emptyMessage}
      </p>
    </div>}
  </section>;
}

// 师生端共用按本地日期分组的时间线。调用方决定课程顺序、分页和卡片内可用的操作。
export function BookingDayTimeline<T extends TimelineBooking>({
  bookings, locale, now, renderBooking, bookingKey = booking => booking.id,
}: {
  bookings: T[]; locale: string; now: number; renderBooking: (booking: T) => ReactNode;
  bookingKey?: (booking: T) => string;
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
        {entries.map(booking => <li key={bookingKey(booking)}>{renderBooking(booking)}</li>)}
      </ul>
    </li>)}
  </ol>;
}
