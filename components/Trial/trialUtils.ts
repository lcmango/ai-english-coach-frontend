import type {TrialMessages} from '@/i18n/messages';
import type {TrialBooking, TrialDraft, TrialSlot} from '@/types/trial';
import type {LessonBookingStatus} from '@/types/lesson';

export type TrialCopy = TrialMessages;

// 月历按设备本地日期分组，提交时仍使用后台时段 UUID。
export function dateKey(date: Date): string {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

// 按传入顺序分组，保留时间轴的正序或倒序；日历和列表都按设备时区分日。
export function groupBookingsByDay<T extends {slot: TrialSlot}>(bookings: readonly T[]) {
  const groups = new Map<string, T[]>();
  for (const booking of bookings) {
    const day = dateKey(new Date(booking.slot.starts_at));
    const entries = groups.get(day);
    if (entries) entries.push(booking);
    else groups.set(day, [booking]);
  }
  return groups;
}

export function isUpcomingBooking(booking: Pick<TrialBooking, 'slot'> & {status: LessonBookingStatus}, now: number) {
  return booking.status === 'confirmed' && Date.parse(booking.slot.ends_at) > now;
}

export function compareBookingStart(a: {slot: TrialSlot}, b: {slot: TrialSlot}) {
  return Date.parse(a.slot.starts_at) - Date.parse(b.slot.starts_at);
}

// 师生列表统一按开课时间排：待上课从近到远，历史和取消记录从新到旧。
export function orderBookingList<T extends Parameters<typeof isUpcomingBooking>[0]>(bookings: readonly T[], now: number) {
  const upcoming: T[] = [];
  const history: T[] = [];
  for (const booking of bookings) {
    (isUpcomingBooking(booking, now) ? upcoming : history).push(booking);
  }
  return {upcoming: upcoming.sort(compareBookingStart), history: history.sort((a, b) => compareBookingStart(b, a))};
}

// 两个月历共用周一开头的网格。用本地年月日构造日期，跨夏令时也不按固定毫秒数推进。
export function calendarMonth(date: Date) {
  const year = date.getFullYear();
  const month = date.getMonth();
  const start = new Date(year, month, 1);
  const offset = (start.getDay() + 6) % 7;
  const count = new Date(year, month + 1, 0).getDate();
  return {start, offset, days: Array.from({length: count}, (_, i) => new Date(year, month, i + 1))};
}

export function formatSlotTime(slot: TrialSlot, locale: string): string {
  const clock = new Intl.DateTimeFormat(locale, {hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
  return clock.formatRange(new Date(slot.starts_at), new Date(slot.ends_at));
}
export const emptyNeeds: TrialDraft = {audience: null, level: null, goal: null};

// 中英文自由输入与快捷回答使用同一套需求编码。
const levels = [/零基础|初学|入门|beginner|just starting|starting from scratch|new to english/i, /有一点|有点基础|有基础|基础交流|简单交流|basic|some english/i, /进阶|中级|高级|流利|intermediate|advanced/i];
const goals = [/日常|口语|开口|对话|conversation|speaking/i, /发音|音标|pronunciation/i, /听力|listening/i, /职场|工作|商务|business|workplace/i, /旅行|旅游|travel/i, /面试|interview/i];
export function parseNeeds(text: string): Partial<TrialDraft> {
  // 英文水平选项含 conversation，不能把水平误记成口语目标。
  if (text === 'Basic conversations') return {level: 1};
  if (text === 'Ready to advance') return {level: 2};
  const update: Partial<TrialDraft> = {};
  if (/家长|孩子|儿童|child|parent|kid/i.test(text)) update.audience = 'child';
  else if (/成人|自己学|我自己|adult|myself/i.test(text)) update.audience = 'adult';
  const level = levels.findIndex(pattern => pattern.test(text));
  // 优先识别具体场景，例如「商务口语」应匹配商务主题。
  const goal = [5, 3, 4, 1, 2, 0].find(index => goals[index].test(text));
  if (level >= 0) update.level = level;
  if (goal !== undefined) update.goal = goal;
  return update;
}

// 统一用后台给出的结束时间显示区间。日期和时钟按学员设备时区格式化。
export function formatSlot(slot: TrialSlot, locale: string): string {
  const start = new Date(slot.starts_at);
  const day = new Intl.DateTimeFormat(locale, {dateStyle: 'full'});
  return day.format(start) + ' · ' + formatSlotTime(slot, locale);
}

// 上课链接只接受 HTTP(S)。空值表示运营尚未配置链接。
export function meetingLink(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch {
    return null;
  }
}
