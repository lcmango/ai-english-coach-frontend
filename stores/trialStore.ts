'use client';

import {useEffect, useRef, useState} from 'react';
import {ApiHttpError} from '@/services/api';
import {tutorService} from '@/services/tutorService';
import {trialService} from '@/services/trialService';
import {lessonService} from '@/services/lessonService';
import type {TrialBooking, TrialNeeds, TutorTrialSlot, TutorSlotChange, TutorSlotConflict} from '@/types/trial';

type Result<T> = {phase: 'loading'} | {phase: 'ready'; data: T} | {phase: 'failed'; status: number};
type Loader<T> = (key: string, signal: AbortSignal) => Promise<T>;

function statusOf(error: unknown) {
  return error instanceof ApiHttpError ? error.status : 0;
}

// 读取数据随资源标识和重试次数更新。切换老师后取消旧请求，也隐藏旧时段。
export function useTrialQuery<T>(load: Loader<T>, key = '', enabled = true) {
  const [{attempt, keepReady}, setRequest] = useState({attempt: 0, keepReady: false});
  const [snapshot, setSnapshot] = useState<{key: string; attempt: number; result: Result<T>}>();
  // 切换查询标识时丢弃快照，退出再登录同一账号也不会复用旧额度。
  if (snapshot && snapshot.key !== key) setSnapshot(undefined);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    void load(key, controller.signal).then(data => {
      if (!controller.signal.aborted) setSnapshot({key, attempt, result: {phase: 'ready', data}});
    }).catch(error => {
      if (!controller.signal.aborted) setSnapshot({key, attempt, result: {phase: 'failed', status: statusOf(error)}});
    });
    return () => controller.abort();
  }, [attempt, enabled, key, load]);
  const result: Result<T> = enabled && snapshot?.key === key &&
    (snapshot.attempt === attempt || (keepReady && snapshot.result.phase === 'ready'))
    ? snapshot.result : {phase: 'loading'};
  function updateReady(update: (data: T) => T) {
    setSnapshot(current => current?.key === key && current.attempt === attempt && current.result.phase === 'ready'
      ? {...current, result: {phase: 'ready', data: update(current.result.data)}}
      : current);
  }

  const reload = (keepReady: boolean) => setRequest(current => ({attempt: current.attempt + 1, keepReady}));
  // 后台刷新保留周历和已打开的日期。换账号仍按 key 隔离旧结果。
  return {result, retry: () => reload(false), refresh: () => reload(true), updateReady};
}

const loadTutors = (_key: string, signal: AbortSignal) => tutorService.list(signal);
const loadBookings = (_key: string, signal: AbortSignal) => trialService.list(signal);
const loadTrialQuota = (_accountId: string, signal: AbortSignal) => trialService.getQuota(signal);

// 试听资格由所有老师共享，按已确认的学员会话查询。历史预约如何计入由后端计算。
export const useTrialQuotaQuery = (accountId?: string) =>
  useTrialQuery(loadTrialQuota, accountId, Boolean(accountId));

const loadTutorBookings = (_accountId: string, signal: AbortSignal) => lessonService.listForTutor(signal);

// 账号 ID 只用于隔离前端查询，老师身份和预约归属由后端按 Cookie 判断。
// 开发预览是独立数据源，避免请求真实课表或把样例混入账号数据。
async function loadTutorPreview() {
  const {createTutorSchedulePreview} = await import('./tutorSchedulePreview');
  return createTutorSchedulePreview(new Date());
}

export const useTutorBookings = (accountId: string, preview = false) =>
  useTrialQuery(preview ? loadTutorPreview : loadTutorBookings, accountId);

const loadTutorSlots = (_accountId: string, signal: AbortSignal) => trialService.listTutorSlots(signal);

function tutorSlotConflicts(error: unknown): TutorSlotConflict[] {
  if (!(error instanceof ApiHttpError)) return [];
  const body = error.body as {detail?: {conflicts?: unknown}} | undefined;
  const conflicts = body?.detail?.conflicts;
  if (!Array.isArray(conflicts)) return [];
  return conflicts.filter((item): item is TutorSlotConflict =>
    typeof item?.starts_at === 'string' && Number.isFinite(Date.parse(item.starts_at)) &&
    ['booked', 'started', 'outside_booking_window'].includes(item.reason));
}

export function useTutorSlots(accountId: string, enabled: boolean) {
  const {result, retry, updateReady} = useTrialQuery(loadTutorSlots, accountId, enabled);
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);

  async function save(changes: TutorSlotChange[]) {
    if (pending.current || changes.length === 0) return;
    pending.current = true;
    setBusy(true);
    try {
      const saved = await trialService.updateTutorSlots(changes);
      // 响应只包含本次触及且已存在的格子，其他时段保持原样。
      const updated = new Map(saved.map(slot => [Date.parse(slot.starts_at), slot]));
      updateReady(slots => [...slots.filter(slot => !updated.has(Date.parse(slot.starts_at))), ...saved]
        .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at)));
      return {saved} as const;
    } catch (error) {
      const status = statusOf(error);
      // 409 会回滚整批。重读后由编辑器保留未冲突的勾选草稿。
      if (status === 409) retry();
      return {status, conflicts: status === 409 ? tutorSlotConflicts(error) : []} as const;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return {result, retry, busy, save};
}

export const useTutors = () => useTrialQuery(loadTutors);
export const useAvailability = (id: string) => useTrialQuery(tutorService.availability, id);
export function useMyBookings(accountId: string) {
  const {result, retry, updateReady} = useTrialQuery(loadBookings, accountId);

  // 以取消接口返回的回执替换对应记录，保留其余预约和当前滚动位置。
  function replaceBooking(booking: TrialBooking) {
    updateReady(bookings => bookings.map(item => item.id === booking.id ? booking : item));
  }

  return {result, retry, replaceBooking};
}

// 表单提交期间只发一个请求。服务端负责跨设备并发和预约幂等。
export function useTrialBooking() {
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  async function submit(slotId: string, needs: TrialNeeds) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      return {booking: await trialService.create(slotId, needs)} as const;
    } catch (error) {
      const status = statusOf(error);
      const detail = error instanceof ApiHttpError
        ? (error.body as {detail?: {code?: string}} | null)?.detail
        : undefined;
      // 额度用尽和时段冲突都返回 409，只有时段冲突需要清掉当前选择。
      return {status, quotaExhausted: status === 409 && detail?.code === 'trial_quota_exhausted'} as const;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return {busy, submit};
}
