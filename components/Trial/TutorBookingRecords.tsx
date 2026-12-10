'use client';

import type {ReactNode} from 'react';
import {Button} from '@/components/ui/button';
import type {TutorBooking} from '@/types/lesson';
import {BookingDayTimeline} from './BookingTimeline';
import type {BookingDateRange} from './BookingDatePicker';
import {dateKey, orderBookingList, type TrialCopy} from './trialUtils';

const pageSize = 10;

export default function TutorBookingRecords({bookings, copy, locale, now, range, page, onPageChange, renderLesson}: {
  bookings: TutorBooking[]; copy: TrialCopy; locale: string; now: number; range?: BookingDateRange; page: number; onPageChange: (page: number) => void;
  renderLesson: (booking: TutorBooking) => ReactNode;
}) {
  // 状态和学员已在课表入口筛过。日期范围包含两端，按课程开始的本地日期比较。
  const inRange = bookings.filter(booking => {
    if (!range) return true;
    const day = dateKey(new Date(booking.slot.starts_at));
    return day >= range.from && day <= range.to;
  });
  const {upcoming, history} = orderBookingList(inRange, now);
  const matches = [...upcoming, ...history];
  const pages = Math.max(1, Math.ceil(matches.length / pageSize));
  const currentPage = Math.min(page, pages);
  // 分页仍按课程条数计算，每页内再按日期分组。
  const pageBookings = matches.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const number = new Intl.NumberFormat(locale);
  const summary = copy.tutorPageSummary.replace('{page}', number.format(currentPage))
    .replace('{pages}', number.format(pages)).replace('{count}', number.format(matches.length));
  return <section className="grid gap-4" aria-label={copy.bookingListView}>
    {matches.length ? <>
      <BookingDayTimeline bookings={pageBookings} locale={locale} now={now} renderBooking={renderLesson}/>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-brand-muted" role="status">{summary}</p>
        {pages > 1 && <div className="flex gap-2">
          <Button type="button" size="sm" variant="outline" disabled={currentPage === 1} onClick={() => onPageChange(currentPage - 1)}>{copy.tutorPreviousPage}</Button>
          <Button type="button" size="sm" variant="outline" disabled={currentPage === pages} onClick={() => onPageChange(currentPage + 1)}>{copy.tutorNextPage}</Button>
        </div>}
      </div>
    </> : <p role="status" className="grid min-h-40 place-items-center rounded-xl border border-dashed border-brand-line p-4 text-center text-brand-muted">{copy.bookingNoMatches}</p>}
  </section>;
}
