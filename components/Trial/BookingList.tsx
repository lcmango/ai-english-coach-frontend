'use client';

import {useEffect, useId, useRef, useState} from 'react';
import {useSearchParams} from 'next/navigation';
import {CalendarDays, LayoutList, LoaderCircle, Search, X} from 'lucide-react';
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
import CourseWeek, {courseWeekDays, weekDayButton, WeekCourseButton} from './CourseWeek';
import BookingCard from './BookingCard';
import LessonDetailsCard from './LessonDetailsCard';
import TutorAvatar from './TutorAvatar';
import type {FormalCourseSource} from './FormalLessons';
import {studentCourseKey, studentCourseSubject, type StudentCourse} from './studentCourse';
import BookingTimeline from './BookingTimeline';
import {readBookingDate, readBookingStatus, updateBookingUrl, type CourseStatus} from './bookingUrl';
import {compareBookingStart, orderBookingList, dateKey, formatSlot, groupBookingsByDay, isUpcomingBooking, type TrialCopy} from './trialUtils';

type CancelError = 'cancelWindowClosed' | 'bookingMissing' | 'cancelBookingFailed';
type BookingView = 'list' | 'week' | 'calendar';

export default function BookingList({bookings, trialPhase, formal, copy, locale, onCancelled, onRefresh, syncUrl}: {
  bookings: TrialBooking[]; trialPhase: FormalCourseSource['phase']; formal?: FormalCourseSource; copy: TrialCopy; locale: string;
  onCancelled: (booking: TrialBooking) => void; onRefresh: () => void;
  syncUrl: boolean;
}) {
  const [now, setNow] = useState(Date.now);
  const params = useSearchParams();
  // 内嵌预约面板使用本地状态，独立课程页以地址为准，刷新和前进后退一致。
  const [localView, setLocalView] = useState<BookingView>('list');
  // 原有 view=calendar 链接仍指向月历。登录学生打开课程页时默认看本周。
  const viewParam = params.get('view');
  const view = syncUrl ? (viewParam === 'calendar' || viewParam === 'list' ? viewParam : formal ? 'week' : 'list') : localView;
  const weekParam = params.get('week');
  const weekDate = readBookingDate(weekParam);
  const [localStatus, setStatus] = useState<CourseStatus>('confirmed');
  const statusFilter = syncUrl ? readBookingStatus(params.get('status'), 'confirmed') : localStatus;
  // 浏览器历史也能切入日历，沿用日历不显示已取消课程的规则。
  const status = view !== 'list' && statusFilter === 'cancelled' ? 'all' : statusFilter;
  const statusId = useId();
  const typeId = useId();
  // 旧的正式课标签链接继续定位到正式课，新链接使用 type 保存两种筛选。
  const typeParam = params.get('type') ?? params.get('tab');
  const courseType = formal && (typeParam === 'trial' || typeParam === 'formal') ? typeParam : 'all';
  const [query, setQuery] = useState('');
  const search = useRef<HTMLInputElement>(null);
  const [localMonth, setMonth] = useState<Date>();
  const monthParam = params.get('month');
  const month = syncUrl ? readBookingDate(monthParam ? monthParam + '-01' : null) : localMonth;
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

  // 浏览器切换周、月份或视图时，关闭只属于原视图的日期详情。
  useEffect(() => {
    setCalendarSelection(undefined);
  }, [view, monthParam, weekParam, courseType, status]);

  function changeView(next: BookingView) {
    // 已取消课程只在列表可查，从取消记录进入日历时恢复「全部状态」。
    const resetStatus = next !== 'list' && statusFilter === 'cancelled';
    if (syncUrl) updateBookingUrl({view: next === 'week' || (next === 'list' && !formal) ? undefined : next, ...(resetStatus ? {status: 'all'} : {})});
    else {
      setLocalView(next);
      if (resetStatus) setStatus('all');
    }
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

  // 同一份筛选结果驱动时间线、月历和日期详情，避免切换视图时课程范围变化。
  const courses: StudentCourse[] = bookings.map(booking => ({...booking, kind: 'trial', tutorName: booking.tutor.name}));
  for (const booking of formal?.bookings ?? []) {
    const tutor = formal?.tutorById.get(booking.tutor_id);
    courses.push({...booking, kind: 'formal', tutor, tutorName: tutor?.name ?? copy.lessonTutorFallback});
  }
  const byType = courses.filter(booking => courseType === 'all' || booking.kind === courseType);
  const filtersReady = (courseType === 'formal' || trialPhase === 'ready') &&
    (courseType === 'trial' || !formal || formal.phase === 'ready');
  // 另一类课程仍在加载时保留已加载的内容，提示不占用整块视图。
  const loading = (courseType !== 'formal' && trialPhase === 'loading') ||
    (courseType !== 'trial' && formal?.phase === 'loading');
  const {upcoming: active, history: previous} = orderBookingList(byType, now);
  const today = new Date(now);
  // 已确认且过了结束时间的课程归入「已结束」。
  const filteredByStatus = status === 'all' ? [...active, ...previous]
    : status === 'confirmed' ? active
    : previous.filter(booking => (booking.status === 'cancelled') === (status === 'cancelled'));
  const normalize = (value: string) => value.normalize('NFKC').toLocaleLowerCase(locale);
  const keywords = normalize(query).trim().split(/\s+/).filter(Boolean);
  const matches = filteredByStatus.filter(booking => {
    const text = normalize(booking.tutorName + ' ' + studentCourseSubject(booking, copy));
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
  const bookingsByDay = groupBookingsByDay([...calendarMatches].sort(compareBookingStart));
  const week = view === 'week' ? courseWeekDays(weekDate ?? today).map(date => {
    const key = dateKey(date);
    return {date, key, entries: bookingsByDay.get(key) ?? []};
  }) : [];
  const weekHours = week.flatMap(day => day.entries.map(booking => new Date(booking.slot.starts_at).getHours()));
  const count = new Intl.NumberFormat(locale);
  const calendarBookings = selectedKey ? (bookingsByDay.get(selectedKey) ?? []) : [];
  const detailBookings = selectedId ? calendarBookings.filter(booking => studentCourseKey(booking) === selectedId) : calendarBookings;
  const deadline = selected?.cancellation_deadline;
  const dateFormat = new Intl.DateTimeFormat(locale, {dateStyle: 'medium', timeStyle: 'short'});
  const zone = dateFormat.resolvedOptions().timeZone;

  function renderCourse(booking: StudentCourse, showDate: boolean, nextLesson = false) {
    if (booking.kind === 'trial') return <BookingCard booking={booking} copy={copy} locale={locale}
      now={now} onCancel={select} showDate={showDate} nextLesson={nextLesson}/>;

    return <div className="grid gap-2">
      <LessonDetailsCard formal booking={booking} avatar={<TutorAvatar tutor={booking.tutor}/>}
        name={booking.tutorName} subject={copy.formalLesson} showDate={showDate} nextLesson={nextLesson}
        copy={copy} locale={locale} now={now} meetingNote={copy.meetingNote}/>
      <Button variant="outline" size="sm" className="justify-self-end" onClick={() => {
        setCalendarSelection(undefined);
        formal?.openDetails(booking.id);
      }}>{copy.lessonViewDetails}</Button>
    </div>;
  }

  return <div className="grid gap-4">
    {/* 窄屏让搜索占满一行，课程类型与状态并排。 */}
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
      <div className="grid w-full grid-cols-2 items-center gap-2 sm:flex sm:w-auto sm:flex-wrap">
        <div className="col-span-2 flex h-10 w-fit shrink-0 items-center gap-0.5 rounded-xl border border-brand-line bg-brand-panel p-0.5"
          role="group" aria-label={copy.bookingView}>
          {([
            ...(formal ? [
              {value: 'week', icon: CalendarDays, label: copy.tutorWeek},
              {value: 'calendar', icon: CalendarDays, label: copy.bookingMonthView},
            ] as const : []),
            {value: 'list', icon: LayoutList, label: copy.bookingListView},
            ...(!formal ? [{value: 'calendar', icon: CalendarDays, label: copy.bookingCalendarView}] as const : []),
          ] as const).map(({value, icon: Icon, label}) =>
            <button key={value} ref={view === value ? viewButton : undefined} type="button"
              className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-xs font-medium text-brand-muted transition-colors hover:bg-brand-soft hover:text-foreground aria-pressed:bg-brand-selected aria-pressed:text-brand-accent sm:px-2.5 sm:text-sm"
              aria-pressed={view === value} onClick={() => changeView(value)}>
              <Icon aria-hidden="true" className="size-4 shrink-0"/>{label}
            </button>)}
        </div>
        <div className="relative col-span-2 w-full sm:w-56">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"/>
          <Input ref={search} type="search" value={query} onChange={event => setQuery(event.target.value)}
            aria-label={copy.bookingSearch} placeholder={copy.bookingSearchPlaceholder}
            className="h-10 rounded-xl bg-card pr-10 pl-9 [&::-webkit-search-cancel-button]:appearance-none"/>
          {query && <Button type="button" size="icon-sm" variant="ghost" className="absolute top-1/2 right-1 -translate-y-1/2"
            aria-label={copy.bookingClearSearch} onClick={() => {setQuery(''); search.current?.focus();}}>
            <X aria-hidden="true"/>
          </Button>}
        </div>
        {formal && <>
          <label className="sr-only" htmlFor={typeId}>{copy.courseTypeFilter}</label>
          <div className="w-full sm:w-36">
            <Select id={typeId} value={courseType} placeholder={copy.courseTypeFilter} className="h-10 rounded-xl bg-card"
              options={{all: copy.allCourseTypes, trial: copy.trialLesson, formal: copy.formalLesson}}
              onValueChange={value => updateBookingUrl({type: value === 'all' ? undefined : value, tab: undefined})}/>
          </div>
        </>}
        <label className="sr-only" htmlFor={statusId}>{copy.courseStatusFilter}</label>
        <div className={formal ? "w-full sm:w-36" : "col-span-2 w-full sm:w-36"}>
          <Select id={statusId} value={status} placeholder={copy.courseStatusFilter} className="h-10 rounded-xl bg-card"
            options={{all: copy.allBookingStatuses, confirmed: copy.bookingConfirmed, completed: copy.bookingCompleted, cancelled: copy.bookingCancelled}}
            onValueChange={value => {
              const next = readBookingStatus(value, 'confirmed');
              // 选已取消时，筛选与切回列表作为一次历史记录。
              if (syncUrl) updateBookingUrl({status: next === 'confirmed' ? undefined : next,
                ...(next === 'cancelled' ? {view: formal ? 'list' : undefined} : {})});
              else {
                setStatus(next);
                if (next === 'cancelled') changeView('list');
              }
            }}/>
        </div>
      </div>
      <div className="flex items-center gap-2 self-end text-xs text-brand-muted sm:self-center">
        {/* 保留图标的位置，加载完成后筛选栏和日历都不会移动。 */}
        <span role="status" className="size-4 shrink-0">
          {loading && <>
            <LoaderCircle aria-hidden="true" className="size-4 motion-safe:animate-spin"/>
            <span className="sr-only">{copy.loading}</span>
          </>}
        </span>
        <span>{copy.zone} · {zone}</span>
      </div>
    </div>
    {view === 'week' && <CourseWeek week={week} today={today} copy={copy} locale={locale} scheduledHours={weekHours}
      onWeekChange={date => {
        setCalendarSelection(undefined);
        updateBookingUrl({week: date ? dateKey(date) : undefined});
      }}
      renderDay={({date, key, entries}, label, content) => <button key={key} type="button" className={weekDayButton}
        aria-haspopup="dialog" aria-current={key === dateKey(today) ? 'date' : undefined}
        aria-label={label + ' · ' + copy.tutorDayCount.replace('{count}', count.format(entries.length))}
        onClick={event => openCalendarDetails(date, event.currentTarget)}>
        {content}
        <span aria-hidden="true" className="text-xs text-brand-muted tabular-nums lg:hidden">
          {entries.length ? count.format(entries.length) : '·'}
        </span>
      </button>}
      renderHour={({date, key, entries}, hour) => <div key={key} className="grid min-w-0 content-start gap-1 p-1">
        {entries.filter(booking => new Date(booking.slot.starts_at).getHours() === hour).map(booking => {
          // 周历卡片沿用老师端样式，学生侧展示授课老师和课程类型，点击查看已有详情。
          const upcoming = isUpcomingBooking(booking, now);
          const type = booking.kind === 'formal' ? copy.formalLesson : copy.trialLesson;
          const status = booking.status === 'student_no_show' ? copy.lessonNoShow : upcoming ? copy.bookingConfirmed
            : booking.kind === 'formal' && booking.status === 'confirmed' ? copy.lessonAwaitingSettlement : copy.bookingCompleted;
          return <WeekCourseButton key={studentCourseKey(booking)} slot={booking.slot} locale={locale}
            dateLabel={date.toLocaleDateString(locale, {dateStyle: 'full'})} name={booking.tutorName}
            label={type + ' · ' + status} upcoming={upcoming}
            onClick={event => openCalendarDetails(date, event.currentTarget, studentCourseKey(booking))}/>;
        })}
      </div>}/>}
    {view === 'calendar' && filtersReady && !calendarMatches.length && <p role="status" className="text-sm text-brand-muted">{emptyMessage}</p>}
    {view === 'calendar' && <BookingCalendar
      month={month ?? (initialBooking ? new Date(initialBooking.slot.starts_at) : today)} today={today}
      bookingsByDay={bookingsByDay} selectedDay={selectedKey} selectedId={selectedId} locale={locale} copy={copy}
      onMonthChange={date => {
        if (syncUrl) updateBookingUrl({month: dateKey(date).slice(0, 7)});
        else setMonth(date);
        setCalendarSelection(undefined);
      }}
      onSelectDay={(day, button) => openCalendarDetails(day, button)}
      onSelectBooking={openCalendarDetails}/>}
    {view === 'list' && (matches.length > 0 || filtersReady) &&
      <BookingTimeline matches={matches} emptyMessage={emptyMessage} copy={copy} locale={locale} now={now}
        renderBooking={booking => renderCourse(booking, false, booking === active[0])}/>}
    <Dialog.Root open={view !== 'list' && Boolean(selectedDay)} onOpenChange={open => {
      if (!open) setCalendarSelection(undefined);
    }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50"/>
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-[51] grid max-h-[85dvh] gap-4 overflow-y-auto overscroll-contain rounded-t-2xl border border-border bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-card-foreground shadow-xl sm:inset-x-auto sm:bottom-auto sm:top-1/2 sm:left-1/2 sm:w-[calc(100%_-_3rem)] sm:max-w-[640px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:p-6"
          onCloseAutoFocus={event => {
            event.preventDefault();
            (calendarTrigger.current?.isConnected ? calendarTrigger.current : viewButton.current)?.focus({preventScroll: true});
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
            {detailBookings.map(booking => <li key={studentCourseKey(booking)}>
              {renderCourse(booking, true)}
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
