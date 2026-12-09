import {apiClient} from './api';
import type {TrialBooking, TrialNeeds, TrialQuota, TutorTrialBooking, TutorTrialSlot, TutorSlotChange} from '@/types/trial';

const tutorSlotsPath = '/tutor/me/trial-slots';

// 预约操作由后端使用 Cookie 鉴权。重复提交同一时段时返回原预约。
export const trialService = {
  list: (signal?: AbortSignal) => apiClient.get<TrialBooking[]>('/trial-bookings', {signal}),
  getQuota: (signal?: AbortSignal) => apiClient.get<TrialQuota>('/trial-bookings/quota', {signal}),
  listForTutor: (signal?: AbortSignal) =>
    apiClient.get<TutorTrialBooking[]>('/tutor/me/trial-bookings', {signal}),
  listTutorSlots: (signal?: AbortSignal) => apiClient.get<TutorTrialSlot[]>(tutorSlotsPath, {signal}),
  // 批量更新只发送变动格子，重新开放时由后端复用原时段。
  updateTutorSlots: (changes: TutorSlotChange[]) => apiClient.patch<TutorTrialSlot[]>(tutorSlotsPath, {changes}),
  cancel: (bookingId: string) =>
    apiClient.post<TrialBooking>('/trial-bookings/' + encodeURIComponent(bookingId) + '/cancel'),
  create: (slotId: string, needs: TrialNeeds) =>
    apiClient.post<TrialBooking>('/trial-bookings', {slot_id: slotId, needs}),
};
