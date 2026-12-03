import type {TrialMessages} from '@/i18n/messages';
import type {TrialDraft, TrialSlot, Tutor} from '@/types/trial';

export type TrialCopy = TrialMessages;

// 月历按设备本地日期分组，提交时仍使用后台时段 UUID。
export function dateKey(date: Date): string {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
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

// 标签编码按后台公开字段读取，未知编码保留原值，避免新标签阻碍预约。
const specialtyGoals: Record<string, number> = {
  conversation: 0, speaking: 0, pronunciation: 1, listening: 2,
  business: 3, travel: 4, interview: 5,
};

export function specialtyGoal(code: string): number | undefined {
  return Object.hasOwn(specialtyGoals, code) ? specialtyGoals[code] : undefined;
}

// 老师卡片和顾问回复使用同一份方向翻译。
export function tutorSpecialties(tutor: Tutor, copy: TrialCopy): string {
  return tutor.specialties.map(code => copy.goals[specialtyGoal(code) ?? -1] ?? code).join(' · ');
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
