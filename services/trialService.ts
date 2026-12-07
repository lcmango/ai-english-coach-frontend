import {apiClient} from './api';
import type {TrialBooking, TrialNeeds, TutorTrialBooking} from '@/types/trial';

// 预约操作由后端使用 Cookie 鉴权。重复提交同一时段时返回原预约。
export const trialService = {
  list: (signal?: AbortSignal) => apiClient.get<TrialBooking[]>('/trial-bookings', {signal}),
  listForTutor: (signal?: AbortSignal) =>
    apiClient.get<TutorTrialBooking[]>('/tutor/me/trial-bookings', {signal}),
  cancel: (bookingId: string) =>
    apiClient.post<TrialBooking>('/trial-bookings/' + encodeURIComponent(bookingId) + '/cancel'),
  create: (slotId: string, needs: TrialNeeds) =>
    apiClient.post<TrialBooking>('/trial-bookings', {slot_id: slotId, needs}),
};
