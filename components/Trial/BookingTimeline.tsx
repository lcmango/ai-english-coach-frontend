'use client';

import Link from 'next/link';
import {useRef, useState} from 'react';
import {Search, X} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import type {TrialBooking} from '@/types/trial';
import BookingCard from './BookingCard';
import {groupBookingsByDay, type TrialCopy} from './trialUtils';

export default function BookingTimeline({upcoming, previous, copy, locale, now, onCancel, onBookNew}: {
  upcoming: TrialBooking[]; previous: TrialBooking[]; copy: TrialCopy; locale: string; now: number;
  onCancel: (booking: TrialBooking, trigger: HTMLButtonElement) => void; onBookNew?: () => void;
}) {
  const [tab, setTab] = useState<'upcoming' | 'previous'>('upcoming');
  const [query, setQuery] = useState('');
  const search = useRef<HTMLInputElement>(null);

  // 只筛当前状态；统一全角半角和大小写，允许同时输入老师名与课程关键词。
  const normalize = (value: string) => value.normalize('NFKC').toLocaleLowerCase(locale);
  const keywords = normalize(query).trim().split(/\s+/).filter(Boolean);
  const current = tab === 'upcoming' ? upcoming : previous;
  const matches = current.filter(booking => {
    const text = normalize(booking.tutor.name + ' ' + copy.goals[booking.needs.goal]);
    return keywords.every(keyword => text.includes(keyword));
  });
  const days = groupBookingsByDay(matches);
  const dateFormat = new Intl.DateTimeFormat(locale, {dateStyle: 'full'});
  const empty = upcoming.length === 0 && previous.length === 0;

  return <section className="grid gap-5" aria-label={copy.bookingListView}>
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-muted/55 p-2.5">
      <div className="inline-flex gap-1 rounded-xl bg-muted p-1" role="group" aria-label={copy.bookingStatusFilter}>
        {(['upcoming', 'previous'] as const).map(value => <Button key={value} type="button" variant={tab === value ? 'default' : 'ghost'}
          size="sm" className="rounded-lg" aria-pressed={tab === value} onClick={() => setTab(value)}>
          {value === 'upcoming' ? copy.upcomingBookings : copy.bookingHistory}
        </Button>)}
      </div>
      <div className="relative w-full sm:max-w-72">
        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"/>
        <Input ref={search} type="search" value={query} onChange={event => setQuery(event.target.value)}
          aria-label={copy.bookingSearch} placeholder={copy.bookingSearchPlaceholder}
          className="h-10 rounded-xl bg-card pr-10 pl-9 [&::-webkit-search-cancel-button]:appearance-none"/>
        {query && <Button type="button" size="icon-sm" variant="ghost" className="absolute top-1/2 right-1 -translate-y-1/2"
          aria-label={copy.bookingClearSearch} onClick={() => {setQuery(''); search.current?.focus();}}>
          <X aria-hidden="true"/>
        </Button>}
      </div>
    </div>
    {days.size > 0 ? <ol className="relative ml-2 grid gap-5 border-l border-border pl-5 sm:ml-3 sm:gap-6 sm:pl-7">
      {Array.from(days, ([day, bookings]) => <li key={day} className="relative grid gap-2.5">
        <span aria-hidden="true" className={`absolute top-1.5 -left-[25px] size-2.5 rounded-full ring-4 ring-card sm:-left-[33px] ${tab === 'upcoming' ? 'bg-primary' : 'bg-muted-foreground'}`}/>
        <h3 className="text-sm font-semibold text-foreground">
          <time dateTime={day}>{dateFormat.format(new Date(bookings[0].slot.starts_at))}</time>
        </h3>
        <ul className="grid gap-2">
          {bookings.map(booking => <li key={booking.id}>
            <BookingCard booking={booking} copy={copy} locale={locale} now={now} onCancel={onCancel} showDate={false}/>
          </li>)}
        </ul>
      </li>)}
    </ol> : <div className="grid justify-items-start gap-3 rounded-xl border border-dashed border-border p-4">
      <p role="status" className="text-sm text-muted-foreground">
        {current.length > 0 && keywords.length > 0 ? copy.bookingNoMatches
          : empty ? copy.bookingsEmpty : tab === 'upcoming' ? copy.bookingsUpcomingEmpty : copy.bookingsHistoryEmpty}
      </p>
      {tab === 'upcoming' && current.length === 0 && (onBookNew
        ? <Button type="button" variant="outline" size="sm" onClick={onBookNew}>{copy.entry}</Button>
        : <Button variant="outline" size="sm" asChild><Link href={'/' + locale + '/trial'}>{copy.entry}</Link></Button>)}
    </div>}
  </section>;
}
