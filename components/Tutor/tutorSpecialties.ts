import type {Tutor} from '@/types/trial';

// 标签编码按后台公开字段读取，未知编码保留原值，避免新标签阻碍预约。
const specialtyGoals: Record<string, number> = {
  conversation: 0, speaking: 0, pronunciation: 1, listening: 2,
  business: 3, travel: 4, interview: 5,
};

export function specialtyGoal(code: string): number | undefined {
  return Object.hasOwn(specialtyGoals, code) ? specialtyGoals[code] : undefined;
}

// 老师卡片和顾问回复使用同一份方向翻译。
export function tutorSpecialties(tutor: Tutor, labels: readonly string[]): string {
  return tutor.specialties.map(code => labels[specialtyGoal(code) ?? -1] ?? code).join(' · ');
}
