import {dateKey} from './trialUtils';

export type CourseStatus = 'all' | 'confirmed' | 'completed' | 'cancelled';
type BookingParam = 'tab' | 'type' | 'view' | 'status' | 'month' | 'week' | 'from' | 'to';

// 关联改动一次写入历史，保留其他参数与锚点，避免后退时恢复到只改了一半的筛选。
export function updateBookingUrl(changes: Partial<Record<BookingParam, string | undefined>>) {
  const url = new URL(window.location.href);
  for (const [param, value] of Object.entries(changes)) {
    if (value) url.searchParams.set(param, value);
    else url.searchParams.delete(param);
  }
  // Next.js 会把原生 history 更新同步到 useSearchParams，不必重新导航或滚动。
  if (url.href !== window.location.href) window.history.pushState(null, '', url);
}

export function readBookingStatus(value: string | null, fallback: CourseStatus): CourseStatus {
  return value === 'all' || value === 'confirmed' || value === 'completed' || value === 'cancelled' ? value : fallback;
}

// URL 保存本地日历日期，拒绝无效日期，避免 Date 自动把 2 月 30 日进位到 3 月。
export function readBookingDate(value: string | null): Date | undefined {
  if (!value || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (dateKey(date) === value) return date;
}
