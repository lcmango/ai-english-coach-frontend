'use client';

import {useEffect, useRef, useState, type ReactNode} from 'react';
import {ArrowLeft, CalendarPlus, LoaderCircle, X} from 'lucide-react';
import {AlertDialog, Dialog} from 'radix-ui';
import {Button} from '@/components/ui/button';
import {useSuccessToast} from '@/components/ui/success-toast';
import AccountLoginDialog from '@/components/Account/AccountLoginDialog';
import type {AccountMessages} from '@/i18n/messages';
import {ApiHttpError} from '@/services/api';
import {lessonErrorCode, lessonService} from '@/services/lessonService';
import {useTrialQuery, useTutors} from '@/stores/trialStore';
import type {LessonBooking} from '@/types/lesson';
import type {Tutor} from '@/types/trial';
import FormalLessonSchedule from './FormalLessonSchedule';
import LessonDetailsCard from './LessonDetailsCard';
import TutorAvatar from './TutorAvatar';
import {formatSlot, type TrialCopy} from './trialUtils';

type View = {kind: 'list'} | {kind: 'detail'; id: string; receipt?: LessonBooking};

export type FormalCourseSource = {
  bookings: LessonBooking[];
  tutorById: ReadonlyMap<string, Tutor>;
  phase: 'loading' | 'ready' | 'failed';
  openDetails: (id: string) => void;
};

export default function FormalLessons({accountId, copy, account, locale, renderCourses}: {
  accountId: string; copy: TrialCopy; account: AccountMessages; locale: string;
  renderCourses: (formal: FormalCourseSource) => ReactNode;
}) {
  const credits = useTrialQuery(lessonService.credits, accountId);
  const bookings = useTrialQuery(lessonService.list, accountId);
  const tutors = useTutors();
  const [view, setView] = useState<View>({kind: 'list'});
  const bookingId = view.kind === 'detail' ? view.id : '';
  const detail = useTrialQuery(lessonService.detail, bookingId, Boolean(bookingId));
  const notify = useSuccessToast();
  const [now, setNow] = useState(Date.now);
  const [showLogin, setShowLogin] = useState(false);
  const [showSchedule, setShowSchedule] = useState(false);
  const bookingPending = useRef(false);
  const bookingTrigger = useRef<HTMLButtonElement>(null);
  const [showCancel, setShowCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string>();
  const cancellingRef = useRef(false);
  const detailBack = useRef<HTMLButtonElement>(null);
  const creditHeading = useRef<HTMLHeadingElement>(null);
  const previousView = useRef(view.kind);

  useEffect(() => {
    if (previousView.current === view.kind) return;
    previousView.current = view.kind;
    // 从日历弹窗进入详情时，焦点移到新页面的返回按钮。
    (view.kind === 'list' ? creditHeading.current : detailBack.current)?.focus();
  }, [view.kind]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);

  const tutorById = new Map(tutors.result.phase === 'ready' ? tutors.result.data.map(tutor => [tutor.id, tutor]) : []);
  const balance = credits.result.phase === 'ready' ? credits.result.data : undefined;
  const canBook = Boolean(balance && balance.available > 0);
  const selected = detail.result.phase === 'ready' && bookingId ? detail.result.data
    : view.kind === 'detail' && detail.result.phase === 'loading' ? view.receipt : undefined;
  const canCancel = selected?.status === 'confirmed' && now <= Date.parse(selected.cancellation_deadline);
  const sessionExpired = [credits.result, bookings.result, detail.result]
    .some(result => result.phase === 'failed' && result.status === 401);

  function refreshAfterMutation() {
    // 余额和历史都以服务端为准，同键重试拿到旧回执时也不能在本地重复扣课时。
    credits.retry();
    bookings.refresh();
  }

  function booked(receipt: LessonBooking) {
    refreshAfterMutation();
    setNow(Date.now());
    setShowSchedule(false);
    setView({kind: 'detail', id: receipt.id, receipt});
    if (receipt.status === 'confirmed') notify(copy.lessonBooked);
  }

  async function cancel() {
    if (!selected || !canCancel || cancellingRef.current) return;
    cancellingRef.current = true;
    setCancelling(true);
    setCancelError(undefined);
    try {
      const receipt = await lessonService.cancel(selected.id);
      detail.updateReady(() => receipt);
      bookings.updateReady(items => items.map(item => item.id === receipt.id ? receipt : item));
      setView({kind: 'detail', id: receipt.id, receipt});
      detail.refresh();
      refreshAfterMutation();
      setShowCancel(false);
      notify(copy.bookingCancelledNotice);
    } catch (reason) {
      const code = lessonErrorCode(reason);
      const status = reason instanceof ApiHttpError ? reason.status : 0;
      if (status === 401) {
        setShowCancel(false);
        setShowLogin(true);
      } else if (status === 404 || code === 'lesson_cancellation_deadline_passed' || code === 'lesson_booking_state_conflict') {
        setCancelError(status === 404 ? copy.bookingMissing : code === 'lesson_cancellation_deadline_passed'
          ? copy.cancelWindowClosed : copy.lessonStateConflict);
        detail.refresh();
        refreshAfterMutation();
        setNow(Date.now());
      } else {
        setCancelError(copy.cancelBookingFailed);
      }
    } finally {
      cancellingRef.current = false;
      setCancelling(false);
    }
  }

  function renderBooking(booking: LessonBooking) {
    // 回执只有 tutor_id，已下架老师可能不在公开列表，使用通用身份与头像兜底。
    const tutor = tutorById.get(booking.tutor_id);
    return <LessonDetailsCard formal booking={booking} avatar={<TutorAvatar tutor={tutor}/>}
      name={tutor?.name ?? copy.lessonTutorFallback} subject={copy.formalLesson}
      copy={copy} locale={locale} now={now} meetingNote={copy.meetingNote}
      cancellationClosed={!canCancel}
      onCancel={canCancel && !sessionExpired ? () => {
        setCancelError(undefined);
        setShowCancel(true);
      } : undefined}/>;
  }

  return <section className="grid gap-4" aria-labelledby="formal-lesson-credits">
    <div className="grid items-center gap-3 rounded-2xl bg-brand-soft px-4 py-3 sm:px-5 md:grid-cols-[minmax(0,1fr)_auto]">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <h2 id="formal-lesson-credits" ref={creditHeading} tabIndex={-1} className="text-sm font-semibold">{copy.lessonCredits}</h2>
        {credits.result.phase === 'loading' && <span role="status" className="sr-only">{copy.loading}</span>}
        {/* 加载和就绪使用相同的三项布局，数字占位沿用数字行高。 */}
        <dl className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-brand-muted">
          {(['available', 'frozen', 'consumed'] as const).map(field => <div key={field} className="flex items-center gap-1.5">
            <dt>{{available: copy.lessonAvailable, frozen: copy.lessonFrozen, consumed: copy.lessonConsumed}[field]}</dt>
            <dd className="min-w-4 font-semibold text-foreground tabular-nums">
              {balance ? new Intl.NumberFormat(locale).format(balance[field])
                : credits.result.phase === 'loading'
                  ? <span className="inline-block h-3 w-4 rounded-sm bg-brand-line align-middle motion-safe:animate-pulse" aria-hidden="true"/>
                  : '—'}
            </dd>
          </div>)}
        </dl>
        {balance?.available === 0 && <p id="formal-lesson-no-credits" className="sr-only">{copy.lessonInsufficient}</p>}
      </div>
      {(view.kind === 'list' || (credits.result.phase === 'failed' && !sessionExpired)) && <div className="grid justify-self-start md:justify-self-end">
        {/* 始终保留真实按钮的尺寸，窄屏也提前占好操作行。 */}
        {credits.result.phase === 'failed' && !sessionExpired ? <Button variant="outline" onClick={credits.retry}>{copy.retry}</Button>
          : <Button ref={bookingTrigger} aria-haspopup="dialog" className={`rounded-full ${!balance || sessionExpired ? 'invisible' : ''}`}
            disabled={!canBook || sessionExpired} aria-describedby={balance?.available === 0 ? 'formal-lesson-no-credits' : undefined}
            title={balance?.available === 0 ? copy.lessonInsufficient : undefined} onClick={() => setShowSchedule(true)}>
            <CalendarPlus aria-hidden="true"/>{copy.lessonBook}
          </Button>}
      </div>}
    </div>
    {sessionExpired && <div className="flex flex-wrap items-center gap-2">
      <p role="alert" className="text-sm text-brand-muted">{copy.loginToView}</p>
      <Button variant="outline" onClick={() => setShowLogin(true)}>{account.login}</Button>
    </div>}
    {credits.result.phase === 'failed' && !sessionExpired && <p role="alert" className="text-sm text-brand-muted">{copy.lessonCreditsUnavailable}</p>}
    {view.kind !== 'list' && <Button ref={detailBack} variant="outline" className="w-fit" onClick={() => setView({kind: 'list'})}>
      <ArrowLeft aria-hidden="true"/>{copy.lessonBackToBookings}
    </Button>}
    {/* 预约期间保留课表。提交中锁住关闭动作，避免丢失服务端回执。 */}
    <Dialog.Root open={showSchedule && !showLogin} onOpenChange={open => {
      if (!bookingPending.current) setShowSchedule(open);
    }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50"/>
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-[51] flex max-h-[92dvh] min-w-0 flex-col overflow-hidden rounded-t-3xl border border-border bg-card text-card-foreground shadow-xl sm:inset-x-auto sm:bottom-auto sm:top-1/2 sm:left-1/2 sm:w-[calc(100%_-_3rem)] sm:max-w-2xl sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl"
          onEscapeKeyDown={event => {if (bookingPending.current) event.preventDefault();}}
          onPointerDownOutside={event => {if (bookingPending.current) event.preventDefault();}}
          onCloseAutoFocus={event => {
            event.preventDefault();
            if (showLogin || view.kind === 'detail') return;
            (bookingTrigger.current ?? creditHeading.current)?.focus({preventScroll: true});
          }}>
          <header className="flex shrink-0 items-start justify-between gap-3 px-5 pt-5 pb-1 sm:px-6 sm:pt-6">
            <div>
              <Dialog.Title className="text-lg font-semibold sm:text-xl">{copy.lessonBook}</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-brand-muted">{copy.lessonBookingDescription}</Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button type="button" variant="ghost" size="icon-sm" aria-label={copy.close}><X aria-hidden="true"/></Button>
            </Dialog.Close>
          </header>
          {tutors.result.phase === 'loading' && <p role="status" className="px-5 py-8 text-sm text-brand-muted sm:px-6">{copy.loading}</p>}
          {tutors.result.phase === 'failed' && <div className="flex flex-wrap items-center gap-3 px-5 py-6 sm:px-6">
            <p role="alert" className="text-sm text-brand-muted">{copy.unavailable}</p>
            <Button variant="outline" onClick={tutors.retry}>{copy.retry}</Button>
          </div>}
          {tutors.result.phase === 'ready' && <FormalLessonSchedule tutors={tutors.result.data} accountId={accountId}
            pending={bookingPending} canBook={canBook && !sessionExpired} copy={copy} locale={locale}
            onBooked={booked} onLogin={() => setShowLogin(true)} onCreditsChanged={credits.retry}/>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
    {view.kind === 'list' && <>
      {bookings.result.phase === 'failed' && bookings.result.status !== 401 && <div className="flex flex-wrap items-center gap-2">
        <p role="alert">{copy.unavailable}</p><Button variant="outline" onClick={bookings.retry}>{copy.retry}</Button>
      </div>}
    </>}
    {/* 保持课程浏览组件挂载，从详情返回时可继续使用原来的搜索条件。 */}
    <div hidden={view.kind !== 'list'}>
      {renderCourses({
        bookings: bookings.result.phase === 'ready' ? bookings.result.data : [],
        tutorById,
        phase: bookings.result.phase,
        openDetails: id => setView({kind: 'detail', id}),
      })}
    </div>
    {view.kind === 'detail' && <>
      {selected && renderBooking(selected)}
      {selected && canCancel && <p className="text-xs text-brand-muted">
        {copy.cancelDeadline} · <time dateTime={selected.cancellation_deadline}>
          {new Intl.DateTimeFormat(locale, {dateStyle: 'medium', timeStyle: 'short'})
            .format(Date.parse(selected.cancellation_deadline))}
        </time>
      </p>}
      {!selected && detail.result.phase === 'loading' && <p role="status">{copy.loading}</p>}
      {detail.result.phase === 'failed' && detail.result.status !== 401 && <div className="flex flex-wrap items-center gap-2">
        <p role="alert">{detail.result.status === 404 ? copy.bookingMissing : copy.unavailable}</p>
        <Button variant="outline" onClick={detail.retry}>{copy.retry}</Button>
      </div>}
    </>}
    <AlertDialog.Root open={showCancel} onOpenChange={open => {
      if (!cancellingRef.current) setShowCancel(open);
    }}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-50 bg-black/50"/>
        <AlertDialog.Content className="fixed top-1/2 left-1/2 z-[51] grid w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 gap-4 rounded-2xl border border-brand-line bg-brand-panel p-5 shadow-xl sm:p-6"
          onCloseAutoFocus={event => {
            event.preventDefault();
            detailBack.current?.focus();
          }}>
          <div>
            <AlertDialog.Title className="text-lg font-semibold">{copy.cancelBooking}</AlertDialog.Title>
            <AlertDialog.Description className="mt-1 text-sm text-brand-muted">{copy.lessonCancelNote}</AlertDialog.Description>
          </div>
          {selected && <p className="rounded-xl bg-brand-soft px-3 py-2 text-sm">{formatSlot(selected.slot, locale)}</p>}
          {cancelError && <p role="alert" className="text-sm text-destructive">{cancelError}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <AlertDialog.Cancel asChild><Button variant="outline" disabled={cancelling}
              className="rounded-lg dark:border-brand-line dark:bg-card dark:text-card-foreground dark:hover:bg-brand-soft">{copy.keepBooking}</Button></AlertDialog.Cancel>
            <Button variant="destructive" disabled={cancelling || !canCancel} onClick={() => void cancel()}
              className="rounded-lg dark:border dark:border-rose-800 dark:bg-rose-950 dark:text-rose-100 dark:hover:bg-rose-900">
              {cancelling ? copy.cancellingBooking : copy.confirmCancellation}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
    <AccountLoginDialog open={showLogin} onOpenChange={open => {
      setShowLogin(open);
      if (!open) setShowSchedule(false);
    }} title={copy.formalLesson}
      description={copy.loginToView} closeLabel={copy.close} account={account} locale={locale}
      onAuthenticated={() => {
        setShowLogin(false);
        // 重登后弹窗重新挂载，课时余额和课程记录也重新请求。
        credits.retry();
        bookings.retry();
        if (bookingId) detail.retry();
      }} onCloseFocus={() => {if (!showSchedule) creditHeading.current?.focus({preventScroll: true});}}/>
  </section>;
}
