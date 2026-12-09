'use client';

import {type FormEvent, useId, useState} from 'react';
import {Check, ChevronRight, LoaderCircle, LockKeyhole} from 'lucide-react';
import {useAccountSession} from '@/components/Account/AccountSession';
import {Button} from '@/components/ui/button';
import {Tooltip, TooltipContent, TooltipProvider, TooltipTrigger} from '@/components/ui/tooltip';
import type {useTutorSlots} from '@/stores/trialStore';
import type {TutorSlotChange, TutorSlotConflict, TutorTrialSlot} from '@/types/trial';
import type {TrialCopy} from './trialUtils';

const slotInterval = 30 * 60_000;
const bookingWindow = 21 * 24 * 60 * 60_000;

function dayStarts(day: string) {
  const [year, month, date] = day.split('-').map(Number);
  const dayStart = new Date(year, month - 1, date).getTime();
  const dayEnd = new Date(year, month - 1, date + 1).getTime();
  const starts: number[] = [];
  // 从 UTC 半小时网格生成本地一天的选项，夏令时重复的时间仍有不同的时间戳。
  for (let time = Math.ceil(dayStart / slotInterval) * slotInterval; time < dayEnd; time += slotInterval) {
    starts.push(time);
  }
  return starts;
}

function editableStart(start: number, now: number) {
  return start > now && start <= now + bookingWindow;
}

export function canEditSlotDay(day: string, now: number) {
  return dayStarts(day).some(time => editableStart(time, now));
}

export function slotHourLockReason(day: string, hour: number, now: number) {
  // 和编辑器使用同一份本地日期网格，避免在夏令时或非整点时区误判。
  const starts = dayStarts(day).filter(time => new Date(time).getHours() === hour);
  if (starts.length && starts[starts.length - 1] <= now) return 'past';
  if (starts.length && starts[0] > now + bookingWindow) return 'outside';
  return 'unavailable';
}

export function availableStarts(day: string, now: number, slots: TutorTrialSlot[]) {
  // 已关闭且无人预约的时段和空白格共用入口。保存 true 时由后端恢复原时段。
  const occupied = new Set(slots.filter(slot => slot.is_open || slot.is_booked).map(slot => Date.parse(slot.starts_at)));
  return dayStarts(day).filter(time => editableStart(time, now) && !occupied.has(time))
    .map(time => new Date(time).toISOString());
}

function draftChanges(draft: Map<number, boolean>, slots: Map<number, TutorTrialSlot>, now: number): TutorSlotChange[] {
  // 草稿只记录目标状态。跟最新快照比较，避免重试时重复提交已经生效的变化。
  return Array.from(draft).flatMap(([time, isOpen]) => {
    const slot = slots.get(time);
    return editableStart(time, now) && !slot?.is_booked && isOpen !== (slot?.is_open ?? false)
      ? [{starts_at: new Date(time).toISOString(), is_open: isOpen}] : [];
  });
}

export default function TutorAvailability({day, now, copy, locale, slotQuery, onRefreshBookings, initialHour, slotStart, onCancel, bookingsBySlot, onViewBooking}: {
  day: string; now: number; copy: TrialCopy; locale: string; initialHour?: number; slotStart?: number;
  slotQuery: ReturnType<typeof useTutorSlots>; onRefreshBookings: () => void; onCancel: () => void;
  bookingsBySlot: Map<string, string>; onViewBooking: (bookingId: string) => void;
}) {
  const {retrySession} = useAccountSession();
  const {result, retry, busy, save} = slotQuery;
  const id = useId();
  const [hour, setHour] = useState(initialHour);
  const [draft, setDraft] = useState(new Map<number, boolean>());
  const [conflicts, setConflicts] = useState(new Map<number, TutorSlotConflict['reason']>());
  const [feedback, setFeedback] = useState<{kind: 'success' | 'error'; message: string}>();
  const slots = new Map(result.phase === 'ready' ? result.data.map(slot => [Date.parse(slot.starts_at), slot]) : []);
  const changes = result.phase === 'ready' ? draftChanges(draft, slots, now) : [];
  const clock = new Intl.DateTimeFormat(locale, {hour: '2-digit', minute: '2-digit'});
  const offsetClock = new Intl.DateTimeFormat(locale, {hour: '2-digit', minute: '2-digit', timeZoneName: 'shortOffset'});
  // 直接点时段时按时间戳定位，避免把同一小时的另一格或夏令时重名格带进来。
  const times = dayStarts(day).filter(time => (editableStart(time, now) || slots.has(time) || conflicts.has(time)) &&
    (slotStart === undefined || time === slotStart) && (hour === undefined || new Date(time).getHours() === hour));
  const labels = times.map(time => clock.format(time));
  // 按老师的本地钟表分组，边界是 06:00、12:00 和 18:00。草稿仍按时间戳统一保存。
  const labeledTimes = times.map((time, index) => ({time, label: labels[index], localHour: new Date(time).getHours()}));
  const groups = hour === undefined && slotStart === undefined
    ? [copy.tutorSlotOvernight, copy.tutorSlotMorning, copy.tutorSlotAfternoon, copy.tutorSlotEvening]
      .map((title, index) => ({title, entries: labeledTimes.filter(({localHour}) => Math.floor(localHour / 6) === index)}))
      .filter(({entries}) => entries.length > 0)
    : [{title: copy.tutorSlotStart, entries: labeledTimes}];
  const duplicateLabels = new Set(labels.filter((label, index) => labels.indexOf(label) !== index));
  const conflictLabels = {
    booked: copy.tutorSlotBooked,
    started: copy.tutorSlotStarted,
    outside_booking_window: copy.tutorSlotOutsideWindow,
  };

  function toggle(time: number, checked: boolean) {
    setFeedback(undefined);
    setDraft(current => {
      const next = new Map(current);
      const saved = slots.get(time)?.is_open ?? false;
      if (checked === saved) next.delete(time);
      else next.set(time, checked);
      return next;
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || result.phase !== 'ready') return;
    const pending = draftChanges(draft, slots, Date.now());
    if (!pending.length) return;
    if (pending.length !== changes.length) {
      setFeedback({kind: 'error', message: copy.tutorSlotInvalidTime});
      return;
    }
    setFeedback(undefined);
    const reply = await save(pending);
    if (!reply) return;
    if (reply.saved) {
      setDraft(new Map());
      setConflicts(new Map());
      setFeedback({kind: 'success', message: copy.tutorSlotBatchSaved});
      return;
    }
    if (reply.status === 401) {
      retrySession();
      return;
    }
    if (reply.status === 409) {
      // 用时间戳匹配后端返回的 UTC 时间与本地显示。整批回滚，仅丢弃明确冲突的草稿。
      const rejected = new Map(reply.conflicts.map(item => [Date.parse(item.starts_at), item.reason]));
      setConflicts(current => new Map([...current, ...rejected]));
      setDraft(current => new Map(Array.from(current).filter(([time]) => !rejected.has(time))));
      onRefreshBookings();
    }
    const messages: Record<number, string> = {
      403: copy.tutorScheduleForbidden,
      409: copy.tutorSlotBatchConflict,
      422: copy.tutorSlotInvalidTime,
    };
    setFeedback({kind: 'error', message: messages[reply.status] ?? copy.unavailable});
  }

  return <section className="flex min-h-0 flex-col gap-3" aria-labelledby={id + '-title'}>
    <header className="flex shrink-0 flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <h3 id={id + '-title'} className="font-semibold">{copy.tutorAvailability}</h3>
        {result.phase === 'ready' && <span className="text-sm text-brand-muted">{copy.tutorSlotBatchHint}</span>}
      </div>
      {hour !== undefined && <Button type="button" size="sm" variant="ghost" disabled={busy}
        onClick={() => setHour(undefined)}>{copy.tutorSlotShowDay}</Button>}
    </header>
    {feedback?.kind === 'error' && <p role="alert" className="text-sm text-destructive">{feedback.message}</p>}
    {result.phase === 'loading' && <p role="status" className="text-sm text-brand-muted">{copy.loading}</p>}
    {result.phase === 'failed' && <div className="grid justify-items-start gap-2">
      <p role="alert" className="text-sm text-brand-muted">
        {result.status === 401 ? copy.loginToView : result.status === 403 ? copy.tutorScheduleForbidden : copy.unavailable}
      </p>
      <Button type="button" variant="outline" size="sm" onClick={result.status === 401 ? retrySession : retry}>{copy.retry}</Button>
    </div>}
    {result.phase === 'ready' && <form onSubmit={submit} className="flex min-h-0 flex-col">
      {/* 时间网格单独滚动，底部操作区参与布局，避免覆盖最后几行。 */}
      <TooltipProvider delayDuration={300}>
        <div className="grid min-h-0 gap-3 overflow-y-auto overscroll-contain pb-2">
          <p className="text-xs text-brand-muted">{copy.tutorSlotDuration} · {clock.resolvedOptions().timeZone}</p>
          {times.length ? <div className="grid gap-4">
            {groups.map(({title, entries}) => <fieldset key={title} disabled={busy} className="grid min-w-0 grid-cols-3 gap-1.5 sm:grid-cols-6">
              <legend className="mb-2 text-sm font-semibold">{title}</legend>
              {entries.map(({time, label}) => {
                const slot = slots.get(time);
                const issue = conflicts.get(time);
                const locked = Boolean(issue || slot?.is_booked || !editableStart(time, now));
                const checked = locked ? Boolean(slot?.is_open) : draft.get(time) ?? Boolean(slot?.is_open);
                const state = issue ? conflictLabels[issue] : slot?.is_booked ? copy.tutorSlotBooked :
                  !editableStart(time, now) ? (time <= now ? copy.tutorSlotStarted : copy.tutorSlotOutsideWindow) : '';
                const bookingId = slot?.is_booked ? bookingsBySlot.get(slot.id) : undefined;
                const tile = `flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-md border px-1 py-1 text-center text-sm
                  ${issue ? 'border-destructive text-destructive' : locked ? 'border-transparent bg-muted text-muted-foreground'
                    : checked ? 'cursor-pointer border-brand-accent bg-brand-selected text-brand-accent' : 'cursor-pointer border-border hover:bg-muted'}`;
                const contents = <>
                  <span className="flex items-center justify-center gap-1 tabular-nums">
                    {locked ? <LockKeyhole aria-hidden="true" className="size-3 shrink-0"/> :
                      checked && <Check aria-hidden="true" className="size-3 shrink-0"/>}
                    {duplicateLabels.has(label) ? offsetClock.format(time) : label}
                  </span>
                  {state && <span className="flex items-center gap-0.5 text-[11px] leading-tight">
                    {state}{bookingId && <ChevronRight aria-hidden="true" className="size-3"/>}
                  </span>}
                </>;
                // 锁定格用可聚焦的触发元素显示提示。有预约详情时才提供点击操作。
                if (locked) return <Tooltip key={time}>
                  <TooltipTrigger asChild>
                    {bookingId ? <button type="button" className={tile + ' cursor-pointer hover:bg-brand-selected'}
                      onClick={() => onViewBooking(bookingId)}>{contents}</button> :
                      <div className={tile} tabIndex={0} aria-disabled="true">{contents}</div>}
                  </TooltipTrigger>
                  <TooltipContent>{bookingId ? copy.tutorSlotBookedTooltip : state}</TooltipContent>
                </Tooltip>;
                return <label key={time} className={tile}>
                  <input type="checkbox" className="sr-only" checked={checked} disabled={locked}
                    onChange={event => toggle(time, event.target.checked)}/>
                  {contents}
                </label>;
              })}
            </fieldset>)}
          </div> : <p className="text-sm text-brand-muted">
            {hour === undefined ? copy.tutorSlotNoTimes : copy.tutorSlotHourUnavailable}
          </p>}
        </div>
      </TooltipProvider>
      {/* 保存反馈贴近操作按钮。再次勾选会清除成功状态，回到待保存操作。 */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 pt-3">
        <p className="flex items-center gap-1.5 text-xs text-brand-muted" role="status">
          {feedback?.kind === 'success' ? <>
            <Check aria-hidden="true" className="size-4 text-brand-accent"/>
            <span className="text-brand-accent">{feedback.message}</span>
          </> : changes.length > 0 && copy.tutorSlotPending.replace('{count}', new Intl.NumberFormat(locale).format(changes.length))}
        </p>
        {feedback?.kind === 'success' ?
          <Button type="button" size="sm" onClick={onCancel}>{copy.tutorSlotDone}</Button> :
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={onCancel}>{copy.tutorSlotCancelAdd}</Button>
            <Button type="submit" size="sm" disabled={busy || changes.length === 0} aria-busy={busy}>
              {busy && <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin"/>}
              {busy ? copy.tutorSlotSaving : copy.tutorSlotSave}
            </Button>
          </div>}
      </div>
    </form>}
  </section>;
}
