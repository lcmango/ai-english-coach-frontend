'use client';

import {useState, type ReactNode} from 'react';
import {Button} from '@/components/ui/button';
import type {TutorTrialBooking} from '@/types/trial';
import BookingDatePicker from './BookingDatePicker';
import {dateKey, type TrialCopy} from './trialUtils';

const pageSize = 10;

export default function TutorBookingRecords({bookings, copy, locale, page, onPageChange, renderLesson}: {
  bookings: TutorTrialBooking[]; copy: TrialCopy; locale: string; page: number; onPageChange: (page: number) => void;
  renderLesson: (booking: TutorTrialBooking) => ReactNode;
}) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  // 学员和状态条件已在课表入口处理。列表额外支持跨周日期范围与本地分页。
  const matches = bookings.filter(booking => {
    const day = dateKey(new Date(booking.slot.starts_at));
    return (!from || day >= from) && (!to || day <= to);
  }).reverse();
  const pages = Math.max(1, Math.ceil(matches.length / pageSize));
  const currentPage = Math.min(page, pages);
  const date = new Intl.DateTimeFormat(locale, {dateStyle: 'full'});
  const number = new Intl.NumberFormat(locale);
  const summary = copy.tutorPageSummary.replace('{page}', number.format(currentPage))
    .replace('{pages}', number.format(pages)).replace('{count}', number.format(matches.length));
  const fields = [
    {label: copy.tutorDateFrom, value: from, change: setFrom, max: to || undefined},
    {label: copy.tutorDateTo, value: to, change: setTo, min: from || undefined},
  ];

  return <section className="grid gap-4" aria-label={copy.bookingListView}>
    <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
      {fields.map(({change, ...field}) => <BookingDatePicker key={field.label} {...field} locale={locale} copy={copy}
        onChange={value => {change(value); onPageChange(1);}}/>)}
    </div>
    {matches.length ? <>
      <ul className="divide-y divide-brand-line rounded-2xl border border-brand-line bg-brand-panel px-4 sm:px-5">
        {matches.slice((currentPage - 1) * pageSize, currentPage * pageSize).map(booking => <li key={booking.id} className="grid gap-2 py-3">
          <p className="text-xs font-semibold text-brand-muted">{date.format(new Date(booking.slot.starts_at))}</p>
          {renderLesson(booking)}
        </li>)}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-brand-muted" role="status">{summary}</p>
        {pages > 1 && <div className="flex gap-2">
          <Button type="button" size="sm" variant="outline" disabled={currentPage === 1} onClick={() => onPageChange(currentPage - 1)}>{copy.tutorPreviousPage}</Button>
          <Button type="button" size="sm" variant="outline" disabled={currentPage === pages} onClick={() => onPageChange(currentPage + 1)}>{copy.tutorNextPage}</Button>
        </div>}
      </div>
    </> : <p role="status" className="rounded-xl border border-dashed border-brand-line p-4 text-brand-muted">{copy.bookingNoMatches}</p>}
  </section>;
}
