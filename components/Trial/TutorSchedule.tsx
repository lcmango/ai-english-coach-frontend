'use client';

import {useEffect, useId, useState} from 'react';
import {useSearchParams} from 'next/navigation';
import {CalendarDays, List, Search, Video} from 'lucide-react';
import {Tabs} from 'radix-ui';
import AccountAvatar from '@/components/Account/AccountAvatar';
import {useAccountSession} from '@/components/Account/AccountSession';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Select} from '@/components/ui/select';
import {useTutorBookings} from '@/stores/trialStore';
import type {TutorBooking} from '@/types/lesson';
import {compareBookingStart, dateKey, formatSlot, isUpcomingBooking, meetingLink, type TrialCopy} from './trialUtils';
import {trialStyles} from './trialStyles';
import TutorCalendar from './TutorCalendar';
import LessonDetailsCard from './LessonDetailsCard';
import TutorBookingRecords from './TutorBookingRecords';
import BookingDatePicker, {type BookingDateRange} from './BookingDatePicker';
import {readBookingDate, readBookingStatus, updateBookingUrl} from './bookingUrl';


export default function TutorSchedule({accountId, copy, locale, preview = false}: {
  accountId: string; copy: TrialCopy; locale: string; preview?: boolean;
}) {
  const {retrySession} = useAccountSession();
  const {result, retry, refresh} = useTutorBookings(accountId, preview);
  const [now, setNow] = useState(Date.now);
  const [student, setStudent] = useState('');
  const params = useSearchParams();
  const statusFilter = readBookingStatus(params.get('status'), 'all');
  // 周历是默认视图，预约记录可通过 URL 恢复；预览参数由更新函数保留。
  const view = params.get('view') === 'records' ? 'records' : 'week';
  // 浏览器后退也可能回到周历，已取消的筛选仅适用于预约记录。
  const status = view === 'week' && statusFilter === 'cancelled' ? 'all' : statusFilter;
  const from = params.get('from');
  const to = params.get('to');
  const recordRange: BookingDateRange | undefined =
    from && to && from <= to && readBookingDate(from) && readBookingDate(to) ? {from, to} : undefined;
  const [page, setPage] = useState(1);
  const statusId = useId();

  // 前进后退恢复筛选时也回到第一页；搜索词和分页本身留在本地。
  useEffect(() => setPage(1), [statusFilter, from, to]);

  // 后端只区分已确认和已取消。按当地时间更新课程分组及上课入口。
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);

  const bookings = result.phase === 'ready' ? result.data : [];
  const upcoming = bookings.filter(booking => isUpcomingBooking(booking, now)).sort(compareBookingStart);
  const nextLesson = upcoming[0];
  const nextMeeting = nextLesson ? meetingLink(nextLesson.meeting_url) : null;
  const today = dateKey(new Date(now));
  // 今日摘要始终基于实际待上课程，搜索与状态筛选只影响下方两种视图。
  const todayLessons = upcoming.filter(booking => dateKey(new Date(booking.slot.starts_at)) === today);
  const missingLinks = todayLessons.filter(booking => !meetingLink(booking.meeting_url)).length;

  const normalize = (value: string) => value.normalize('NFKC').trim().toLocaleLowerCase(locale);
  const query = normalize(student);
  const matches = bookings.filter(booking => {
    const state = booking.status === 'cancelled' ? 'cancelled'
      : isUpcomingBooking(booking, now) ? 'confirmed' : 'completed';
    return (status === 'all' || status === state) && normalize(booking.student_display_name).includes(query);
  });
  // 周历只显示仍占用课表的课程；取消记录继续留在列表中供追溯。
  const weekBookings = matches.filter(booking => booking.status !== 'cancelled');
  const numberFormat = new Intl.NumberFormat(locale);

  // 导师卡片显示学员姓名和上课入口。列表日期由时间线提供，周历详情中保留完整日期。
  function renderLesson(booking: TutorBooking, showDate: boolean) {
    return <LessonDetailsCard booking={booking} name={booking.student_display_name}
      avatar={<AccountAvatar username={booking.student_display_name} className="size-[54px] text-lg"/>}
      formal={booking.lesson_type === 'formal'} showConfirmedMeeting
      subject={booking.lesson_type === 'formal' ? copy.formalLesson : copy.trialLesson}
      copy={copy} locale={locale} now={now} meetingNote={copy.tutorMeetingPending}
      showDate={showDate} nextLesson={!showDate && booking.id === nextLesson?.id}/>;
  }

  return <section className="grid gap-6 sm:gap-8">
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className={trialStyles.courseHeading}>{copy.tutorSchedule}</h1>
        {preview && <span className="rounded-full bg-brand-action px-2.5 py-1 text-xs font-semibold text-brand-on-action">{copy.tutorPreviewData}</span>}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {bookings.length > 0 && <p className="text-xs text-brand-muted">
          {copy.zone} · {new Intl.DateTimeFormat(locale).resolvedOptions().timeZone}
        </p>}
      </div>
    </div>
    {result.phase === 'loading' && <p role="status" className={trialStyles.courseListLoading}>{copy.loading}</p>}
    {result.phase === 'failed' && <>
      <p role="alert" className="text-brand-muted">
        {result.status === 401 ? copy.loginToView : result.status === 403 ? copy.tutorScheduleForbidden : copy.unavailable}
      </p>
      {/* 会话过期后重新确认身份，让访客回到已有的登录入口。 */}
      <Button variant="outline" className="w-fit" onClick={result.status === 401 || result.status === 403 ? retrySession : retry}>
        {copy.retry}
      </Button>
    </>}
    {result.phase === 'ready' && <>
      {/* 摘要优先展示接下来要做的事。只有确实有课缺链接时，才显示提醒。 */}
      {bookings.length > 0 && <section className="grid gap-3 py-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-6">
        <div className="flex min-w-0 items-start gap-3 sm:items-center">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-selected text-brand-accent">
            <CalendarDays aria-hidden="true" className="size-5"/>
          </span>
          <div className="min-w-0">
            <h2 className="text-xs font-semibold text-brand-accent">{copy.nextLesson}</h2>
            {nextLesson ? <>
              <time className="block text-base font-semibold tabular-nums sm:text-lg" dateTime={nextLesson.slot.starts_at}>
                {formatSlot(nextLesson.slot, locale)}
              </time>
              <p className="text-sm text-brand-muted wrap-anywhere">{nextLesson.student_display_name} · {copy.trialLesson}</p>
            </> : <p className="mt-0.5 text-sm text-brand-muted">{copy.bookingsUpcomingEmpty}</p>}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:justify-end">
          <dl className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <div className="flex items-baseline gap-1.5 text-brand-muted">
              <dt>{copy.tutorScheduleToday}</dt>
              <dd className="font-semibold tabular-nums text-foreground">{numberFormat.format(todayLessons.length)}</dd>
            </div>
            {missingLinks > 0 && <div className="flex items-baseline gap-1.5 rounded-lg bg-brand-selected px-2 py-1 text-xs text-brand-accent">
              <dt>{copy.tutorTodayMissingLinks}</dt>
              <dd className="font-semibold tabular-nums">{numberFormat.format(missingLinks)}</dd>
            </div>}
          </dl>
          {nextMeeting ? <Button asChild className="bg-brand-action text-brand-on-action hover:bg-brand-action-hover">
            <a href={nextMeeting} target="_blank" rel="noopener noreferrer"><Video aria-hidden="true"/>{copy.join}</a>
          </Button> : nextLesson && <span className="text-xs text-brand-muted">{copy.tutorMeetingPending}</span>}
        </div>
      </section>}
      <Tabs.Root value={view} onValueChange={value => {
        const next = value === 'records' ? 'records' : 'week';
        // 从取消记录返回周历时，同步清除周历不支持的筛选。
        updateBookingUrl({view: next === 'records' ? 'records' : undefined,
          ...(next === 'week' && statusFilter === 'cancelled' ? {status: undefined} : {})});
      }} className="grid min-w-0 gap-4">
        {/* 周历和列表是同一课表的两个视图，切换时保留搜索和状态。 */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs.List aria-label={copy.bookingView} className={trialStyles.switchGroup}>
            <Tabs.Trigger value="week" className={trialStyles.switchButton + ' data-[state=active]:bg-brand-panel data-[state=active]:text-brand-accent data-[state=active]:shadow-xs'}>
              <CalendarDays aria-hidden="true" className="size-4"/>{copy.tutorWeek}
            </Tabs.Trigger>
            <Tabs.Trigger value="records" className={trialStyles.switchButton + ' data-[state=active]:bg-brand-panel data-[state=active]:text-brand-accent data-[state=active]:shadow-xs'}>
              <List aria-hidden="true" className="size-4"/>{copy.bookingListView}
            </Tabs.Trigger>
          </Tabs.List>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <div className="relative min-w-0 flex-1 sm:w-56">
              <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-brand-muted"/>
              <Input type="search" className="h-10 rounded-xl bg-brand-panel pl-9" value={student}
                aria-label={copy.tutorStudentSearch} placeholder={copy.tutorStudentSearch}
                onChange={event => {setStudent(event.target.value); setPage(1);}}/>
            </div>
            <label className="sr-only" htmlFor={statusId}>{copy.courseStatusFilter}</label>
            <div className="w-32 sm:w-36">
              <Select id={statusId} value={status} placeholder={copy.courseStatusFilter}
                className="h-10 rounded-xl bg-brand-panel text-muted-foreground"
                options={{all: copy.allBookingStatuses, confirmed: copy.bookingConfirmed, completed: copy.bookingCompleted, cancelled: copy.bookingCancelled}}
                onValueChange={value => {
                  const next = readBookingStatus(value, 'all');
                  updateBookingUrl({status: next === 'all' ? undefined : next,
                    ...(next === 'cancelled' ? {view: 'records'} : {})});
                }}/>
            </div>
            {/* 日期范围只筛列表。切回列表时保留已应用的范围，修改或清空后回到第一页。 */}
            {view === 'records' && <BookingDatePicker value={recordRange} locale={locale} copy={copy}
              onChange={range => updateBookingUrl({from: range?.from, to: range?.to})}/>}
          </div>
        </div>
        {/* 保留切换前选中的日期和筛选条件。hidden 同时从键盘导航中移除隐藏视图。 */}
        <Tabs.Content forceMount value="week" className="min-w-0 data-[state=inactive]:hidden">
          {bookings.length > 0 && (query || status !== 'all') && !weekBookings.length && <p role="status" className="mb-3 text-sm text-brand-muted">{copy.bookingNoMatches}</p>}
          <TutorCalendar today={new Date(now)} bookings={weekBookings} allBookings={bookings} copy={copy} locale={locale}
            weekDate={readBookingDate(params.get('week'))} onWeekChange={date => updateBookingUrl({week: date ? dateKey(date) : undefined})}
            accountId={preview ? undefined : accountId} onRefreshBookings={refresh}
            renderLesson={booking => renderLesson(booking, true)}/>
        </Tabs.Content>
        <Tabs.Content forceMount value="records" className="min-w-0 data-[state=inactive]:hidden">
          <TutorBookingRecords bookings={matches} copy={copy} locale={locale} now={now} range={recordRange} page={page} onPageChange={setPage}
            renderLesson={booking => renderLesson(booking, false)}/>
        </Tabs.Content>
      </Tabs.Root>
    </>}
  </section>;
}
