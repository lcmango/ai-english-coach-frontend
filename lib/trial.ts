import type {TrialMessages} from '@/i18n/messages';

export type TrialCopy = TrialMessages;
export type Audience = 'child' | 'adult';
export type Needs = {audience: Audience | null; level: number | null; goal: number | null};
export type Booking = {teacher: number; time: number; needs: Needs};
export const emptyNeeds: Needs = {audience: null, level: null, goal: null};
export const duration = 25;

// 本地演示可识别中英文的常见需求，同一句话中可同时提取身份、基础和目标。
const levels = [/零基础|初学|入门|beginner|just starting|starting from scratch|new to english/i, /有一点|有点基础|有基础|基础交流|简单交流|basic|some english/i, /进阶|中级|高级|流利|intermediate|advanced/i];
const goals = [/日常|口语|开口|对话|conversation|speaking/i, /发音|音标|pronunciation/i, /听力|listening/i, /职场|工作|商务|business|workplace/i, /旅行|旅游|travel/i, /面试|interview/i];
export function parseNeeds(text: string): Partial<Needs> {
  const update: Partial<Needs> = {};
  if (/家长|孩子|儿童|child|parent|kid/i.test(text)) update.audience = 'child';
  else if (/成人|自己学|adult|myself/i.test(text)) update.audience = 'adult';
  const level = levels.findIndex(pattern => pattern.test(text));
  // 优先识别具体场景，例如「商务口语」应匹配商务主题。
  const goal = [5, 3, 4, 1, 2, 0].find(index => goals[index].test(text));
  if (level >= 0) update.level = level;
  if (goal !== undefined) update.goal = goal;
  return update;
}

// 按学习主题确定首选方向，再按学习对象和基础补齐三位不同的示例教师。
export function matchTeachers(needs: Needs) {
  const first = [2, 3, 5, 1, 0, 4][needs.goal ?? 0];
  const audiencePick = needs.audience === 'child' ? 2 : 1;
  const levelPick = needs.level === 0 ? 3 : 5;
  return [...new Set([first, audiencePick, levelPick, 2, 4, 0])].slice(0, 3);
}

// 排期先用 UTC 时间生成，再由界面按用户本地时区分组，跨月和夏令时均使用真实日期。
export function availableSlots(now: number, teacher: number): number[] {
  const anchor = new Date(now);
  anchor.setUTCHours(0, 0, 0, 0);
  const slots: number[] = [];
  for (let day = 0; day < 21; day++) {
    for (const hour of [2, 8, 12]) {
      const time = anchor.getTime() + ((day * 24 + hour) * 60 + (teacher % 3) * 30) * 60000;
      if (time > now) slots.push(time);
    }
  }
  return slots;
}

// 日期键只用于本地日历分组；预约结果始终保存绝对时间戳。
export function dateKey(date: Date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

export function timeRange(time: number, locale: string) {
  const clock = new Intl.DateTimeFormat(locale, {hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
  return clock.format(time) + '–' + clock.format(time + duration * 60000);
}

// 只恢复当前浏览器会话里结构完整且尚未开始的预约演示。
export function readBooking(value: string | null, teacherCount: number): Booking | null {
  if (!value) return null;
  try {
    const data = JSON.parse(value);
    const within = (n: unknown, size: number) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < size;
    if (!within(data?.teacher, teacherCount) || !Number.isSafeInteger(data.time) || data.time <= Date.now() || !Number.isFinite(new Date(data.time).getTime()) ||
        !['child', 'adult'].includes(data.needs?.audience) || !within(data.needs?.level, levels.length) || !within(data.needs?.goal, goals.length)) return null;
    return data;
  } catch { return null; }
}
