import apiClient from './api';
import type {ListeningInput, Result, Review} from '@/types/listening';

// ticket 是后端保存的任务编号。交空数组表示零题练习交卷，查询时不传 answers。
export const createListening = (input: ListeningInput) => apiClient.post<{ticket: string}>('/listenings', input);
export const queryListening = (ticket: string, signal: AbortSignal) =>
  apiClient.post<Result>('/listenings/result', {ticket}, {signal});
export const gradeListening = (ticket: string, answers: string[]) =>
  apiClient.post<Review>('/listenings/result', {ticket, answers});
