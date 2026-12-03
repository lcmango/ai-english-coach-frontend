import {apiClient} from './api';
import type {TrialSlot, Tutor} from '@/types/trial';

// 两个接口均向游客开放。空数组表示当前没有老师或可约时段。
export const tutorService = {
  list: (signal?: AbortSignal) => apiClient.get<Tutor[]>('/tutors', {signal}),
  availability: (id: string, signal?: AbortSignal) =>
    apiClient.get<TrialSlot[]>('/tutors/' + encodeURIComponent(id) + '/availability', {signal}),
};
