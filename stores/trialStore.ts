'use client';

import {useEffect, useRef, useState} from 'react';
import {ApiHttpError} from '@/services/api';
import {tutorService} from '@/services/tutorService';
import {trialService} from '@/services/trialService';
import type {TrialBooking, TrialNeeds} from '@/types/trial';

type Result<T> = {phase: 'loading'} | {phase: 'ready'; data: T} | {phase: 'failed'; status: number};
type Loader<T> = (key: string, signal: AbortSignal) => Promise<T>;

function statusOf(error: unknown) {
  return error instanceof ApiHttpError ? error.status : 0;
}

// 读取数据随资源标识和重试次数更新。切换老师后取消旧请求，也隐藏旧时段。
function useTrialQuery<T>(load: Loader<T>, key = '') {
  const [attempt, setAttempt] = useState(0);
  const [snapshot, setSnapshot] = useState<{key: string; attempt: number; result: Result<T>}>();
  useEffect(() => {
    const controller = new AbortController();
    void load(key, controller.signal).then(data => {
      if (!controller.signal.aborted) setSnapshot({key, attempt, result: {phase: 'ready', data}});
    }).catch(error => {
      if (!controller.signal.aborted) setSnapshot({key, attempt, result: {phase: 'failed', status: statusOf(error)}});
    });
    return () => controller.abort();
  }, [attempt, key, load]);
  const result: Result<T> = snapshot?.key === key && snapshot.attempt === attempt ? snapshot.result : {phase: 'loading'};
  function updateReady(update: (data: T) => T) {
    setSnapshot(current => current?.key === key && current.attempt === attempt && current.result.phase === 'ready'
      ? {...current, result: {phase: 'ready', data: update(current.result.data)}}
      : current);
  }

  return {result, retry: () => setAttempt(value => value + 1), updateReady};
}

const loadTutors = (_key: string, signal: AbortSignal) => tutorService.list(signal);
const loadBookings = (_key: string, signal: AbortSignal) => trialService.list(signal);

const loadTutorBookings = (_accountId: string, signal: AbortSignal) => trialService.listForTutor(signal);

// 账号 ID 只用于隔离前端查询，老师身份和预约归属由后端按 Cookie 判断。
// 开发预览是独立数据源，避免请求真实课表或把样例混入账号数据。
async function loadTutorPreview() {
  const {createTutorSchedulePreview} = await import('./tutorSchedulePreview');
  return createTutorSchedulePreview(new Date());
}

export const useTutorBookings = (accountId: string, preview = false) =>
  useTrialQuery(preview ? loadTutorPreview : loadTutorBookings, accountId);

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
      return {status: statusOf(error)} as const;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return {busy, submit};
}
