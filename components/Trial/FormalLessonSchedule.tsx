'use client';

import {useRef, useState, type RefObject} from 'react';
import {CalendarDays, CalendarPlus, Clock3, LoaderCircle} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Select} from '@/components/ui/select';
import {tutorSpecialties} from '@/components/Tutor/tutorSpecialties';
import {ApiHttpError} from '@/services/api';
import {lessonErrorCode, lessonService} from '@/services/lessonService';
import {useTrialQuery} from '@/stores/trialStore';
import type {LessonBooking} from '@/types/lesson';
import type {TrialSlot, Tutor} from '@/types/trial';
import TutorAvatar from './TutorAvatar';
import {dateKey, formatSlot, formatSlotTime, groupBookingsByDay, type TrialCopy} from './trialUtils';

export default function FormalLessonSchedule({tutors, accountId, canBook, pending, copy, locale, onBooked, onLogin, onCreditsChanged}: {
  tutors: Tutor[]; accountId: string; canBook: boolean; pending: RefObject<boolean>; copy: TrialCopy; locale: string;
  onBooked: (booking: LessonBooking) => void; onLogin: () => void; onCreditsChanged: () => void;
}) {
  const [chosenTutorId, setChosenTutorId] = useState<string>();
  const tutor = tutors.find(candidate => candidate.id === chosenTutorId) ?? tutors[0];
  const tutorId = tutor?.id ?? '';
  const [chosenDay, setChosenDay] = useState<string>();
  const [selected, setSelected] = useState<TrialSlot | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const keyBySlot = useRef(new Map<string, string>());
  const {result, retry} = useTrialQuery(lessonService.availability, tutorId, Boolean(tutorId));
  const selectedSlot = result.phase === 'ready' ? result.data.find(slot => slot.id === selected?.id) ?? null : null;

  // 只展示后端开放的日期和时段，先按开课时间排序，再以设备本地日期分组。
  const slots = result.phase === 'ready'
    ? [...result.data].sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at)) : [];
  const days = groupBookingsByDay(slots.map(slot => ({slot})));
  const activeDay = chosenDay && days.has(chosenDay) ? chosenDay : days.keys().next().value;
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const weekday = new Intl.DateTimeFormat(locale, {weekday: 'short'});
  const date = new Intl.DateTimeFormat(locale, {month: 'short', day: 'numeric'});
  const nextTutor = tutors.length > 1 ? tutors[(tutors.findIndex(candidate => candidate.id === tutorId) + 1) % tutors.length] : undefined;

  function chooseTutor(id: string) {
    setChosenTutorId(id);
    setChosenDay(undefined);
    setSelected(null);
    setError(undefined);
  }

  async function confirm() {
    if (!selectedSlot || !canBook || pending.current) return;
    pending.current = true;
    setBusy(true);
    setError(undefined);
    const slotId = selectedSlot.id;
    const storageKey = 'lesson-booking:' + accountId + ':' + slotId;

    // 超时或服务端响应丢失时，使用同账号、同一时段的原 UUID 重试。
    // 会话存储覆盖刷新和切换视图，禁用存储时仍可在当前排期重试。
    function clearKey() {
      keyBySlot.current.delete(slotId);
      try { sessionStorage.removeItem(storageKey); } catch {}
    }

    try {
      let key = keyBySlot.current.get(slotId);
      try { key ??= sessionStorage.getItem(storageKey) ?? undefined; } catch {}
      key ??= crypto.randomUUID();
      keyBySlot.current.set(slotId, key);
      try { sessionStorage.setItem(storageKey, key); } catch {}
      const booking = await lessonService.create(slotId, key);
      // 回执可能是同一预约的当前终态。展示服务器状态，不把已取消误报成新预约。
      clearKey();
      onBooked(booking);
    } catch (reason) {
      const code = lessonErrorCode(reason);
      const status = reason instanceof ApiHttpError ? reason.status : 0;
      if (status === 401) onLogin();
      else if (code === 'insufficient_lesson_credits') {
        clearKey();
        onCreditsChanged();
        setError(copy.lessonInsufficient);
      } else if (status === 404 || code === 'lesson_slot_unavailable') {
        clearKey();
        setSelected(null);
        retry();
        setError(copy.expired);
      } else if (code === 'idempotency_conflict') {
        clearKey();
        setError(copy.lessonRequestConflict);
      } else {
        setError(copy.bookingError);
      }
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  if (!tutor) return <p role="status" className="px-5 py-8 text-sm text-brand-muted sm:px-6">{copy.lessonNoTutors}</p>;

  // 资料随当前老师切换，只展示公开档案中实际填写的内容。
  const bio = tutor.bio?.trim();
  const specialties = tutorSpecialties(tutor, copy.goals);

  return <>
    <div className="min-h-0 overflow-y-auto overscroll-contain px-5 pt-3 pb-5 sm:px-6">
      <section aria-labelledby="formal-lesson-tutor-name" className="grid gap-3 rounded-2xl border border-border bg-brand-soft px-4 py-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <TutorAvatar tutor={tutor}/>
          <div className="min-w-0 flex-1">
            <h3 id="formal-lesson-tutor-name" className="wrap-anywhere text-base font-semibold">{tutor.name}</h3>
            {specialties && <p className="mt-0.5 wrap-anywhere text-sm text-brand-accent">
              <span className="sr-only">{copy.lessonTutorSpecialties} </span>{specialties}
            </p>}
          </div>
          {nextTutor && <div className="w-full sm:w-44">
            <label htmlFor="formal-lesson-tutor" className="sr-only">{copy.lessonChooseTutor}</label>
            <Select id="formal-lesson-tutor" className="w-full bg-card" contentClassName="z-[52]"
              disabled={busy} value={tutorId} placeholder={copy.lessonChooseTutor}
              options={Object.fromEntries(tutors.map(candidate => [candidate.id, candidate.name]))} onValueChange={chooseTutor}/>
          </div>}
        </div>
        {bio && <p className="border-t border-brand-line pt-3 text-sm leading-relaxed wrap-anywhere whitespace-pre-line text-brand-muted">{bio}</p>}
      </section>
      {error && <p role="alert" className="mt-4 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
      <section className="mt-5 grid gap-3" aria-labelledby="formal-lesson-times">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 id="formal-lesson-times" className="text-sm font-semibold">{copy.lessonPickTime}</h3>
          <p className="text-xs text-brand-muted">{copy.zone} · {zone}</p>
        </div>
        {result.phase === 'loading' && <div role="status" className="flex min-h-32 items-center justify-center gap-2 rounded-xl border border-dashed border-brand-line text-sm text-brand-muted">
          <LoaderCircle aria-hidden="true" className="size-4 motion-safe:animate-spin"/>{copy.loading}
        </div>}
        {result.phase === 'failed' && <div className="flex flex-wrap items-center gap-3 rounded-xl border border-brand-line p-4">
          <p role="alert" className="text-sm text-brand-muted">{result.status === 404 ? copy.tutorUnavailable : copy.unavailable}</p>
          <Button type="button" variant="outline" size="sm" onClick={result.status === 401 ? onLogin : retry}>
            {result.status === 401 ? copy.lessonSignIn : copy.retry}
          </Button>
        </div>}
        {result.phase === 'ready' && !activeDay && <div className="grid justify-items-center gap-2 rounded-2xl border border-dashed border-brand-line px-4 py-7 text-center">
          <span className="grid size-10 place-items-center rounded-full bg-brand-soft text-brand-accent">
            <CalendarDays aria-hidden="true" className="size-5"/>
          </span>
          <p role="status" className="text-sm font-semibold">{copy.lessonTutorNoTimes.replace('{name}', tutor.name)}</p>
          <p className="text-sm text-brand-muted">{nextTutor ? copy.lessonTryAnotherTutor : copy.lessonTryLater}</p>
          <Button type="button" variant="outline" size="sm" className="mt-1"
            onClick={() => {
              if (!nextTutor) {
                retry();
                return;
              }
              chooseTutor(nextTutor.id);
              document.getElementById('formal-lesson-tutor')?.focus();
            }}>
            {nextTutor ? copy.lessonSwitchTutor : copy.refreshBookings}
          </Button>
        </div>}
        {activeDay && <>
          <div role="group" aria-label={copy.lessonChooseDate} className="flex gap-2 overflow-x-auto p-1">
            {Array.from(days, ([key, entries]) => {
              const start = new Date(entries[0].slot.starts_at);
              return <Button key={key} type="button" variant="outline" disabled={busy} aria-pressed={key === activeDay}
                className="h-auto min-w-16 shrink-0 flex-col gap-0.5 rounded-xl bg-card px-3 py-2 aria-pressed:border-brand-action aria-pressed:bg-brand-action aria-pressed:text-brand-on-action"
                onClick={() => {
                  setChosenDay(key);
                  if (selectedSlot && dateKey(new Date(selectedSlot.starts_at)) !== key) setSelected(null);
                  setError(undefined);
                }}>
                <span className="text-xs">{weekday.format(start)}</span>
                <span>{date.format(start)}</span>
              </Button>;
            })}
          </div>
          <div role="group" aria-label={copy.lessonPickTime} className="flex flex-wrap gap-2">
            {days.get(activeDay)?.map(({slot}) => <Button key={slot.id} type="button" variant="outline"
              aria-pressed={slot.id === selectedSlot?.id} disabled={busy}
              className="rounded-xl bg-card tabular-nums aria-pressed:border-brand-action aria-pressed:bg-brand-selected aria-pressed:text-brand-accent"
              onClick={() => {setSelected(slot); setError(undefined);}}>
              {formatSlotTime(slot, locale)}
            </Button>)}
          </div>
        </>}
      </section>
    </div>
    {activeDay && <footer className="flex shrink-0 flex-col gap-3 border-t border-border bg-card px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:justify-between sm:px-6">
      <div className="min-w-0" aria-live="polite">
        <p className="flex items-center gap-2 text-sm font-medium">
          <Clock3 aria-hidden="true" className="size-4 shrink-0 text-brand-accent"/>
          {selectedSlot ? formatSlot(selectedSlot, locale) : copy.lessonPickTime}
        </p>
        {selectedSlot && <p className="mt-0.5 pl-6 text-xs text-brand-muted">{copy.lessonBookingCredit}</p>}
      </div>
      <Button type="button" className="shrink-0 rounded-full" disabled={!selectedSlot || busy || !canBook} onClick={() => void confirm()}>
        <CalendarPlus aria-hidden="true"/>{busy ? copy.bookingBusy : copy.confirm}
      </Button>
    </footer>}
  </>;
}
