import {apiClient, ApiHttpError} from './api';
import type {LessonBooking, LessonCredits, TutorBooking} from '@/types/lesson';
import type {TrialSlot} from '@/types/trial';

const path = '/lesson-bookings';
const bookingPath = (id: string) => path + '/' + encodeURIComponent(id);

export const lessonService = {
  listForTutor: (signal?: AbortSignal) => apiClient.get<TutorBooking[]>('/tutor/me/bookings', {signal}),
  credits: (_accountId: string, signal: AbortSignal) => apiClient.get<LessonCredits>('/lesson-credits', {signal}),
  list: (_accountId: string, signal: AbortSignal) => apiClient.get<LessonBooking[]>(path, {signal}),
  detail: (id: string, signal: AbortSignal) => apiClient.get<LessonBooking>(bookingPath(id), {signal}),
  availability: (id: string, signal: AbortSignal) =>
    apiClient.get<TrialSlot[]>('/tutors/' + encodeURIComponent(id) + '/lesson-availability', {signal}),
  create: (slotId: string, key: string) =>
    apiClient.post<LessonBooking>(path, {slot_id: slotId}, {headers: {'Idempotency-Key': key}}),
  cancel: (id: string) => apiClient.post<LessonBooking>(bookingPath(id) + '/cancel'),
};

export function lessonErrorCode(error: unknown) {
  if (!(error instanceof ApiHttpError) || error.status !== 409) return undefined;
  const detail = (error.body as {detail?: {code?: unknown}} | null)?.detail;
  return typeof detail?.code === 'string' ? detail.code : undefined;
}
