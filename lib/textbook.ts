import type {BookSettings} from '@/types/textbook';

// 课时和页数在编辑时保留空字符串，避免用户清空数字后立即被填回默认值。
export function defaultSettings(locale: string): BookSettings {
  return {
    chapters: 1, minutes: '40', pages: '', language: locale === 'en' ? 'en' : 'zh',
    style: 'scenario', customStyle: '', figures: 'auto', customFigures: '',
    exercises: true, points: [], proficiency: '', purpose: '', notes: '', mode: 'html',
  };
}

// 表单与服务端共用数值约束。页数留空交给生成服务估算。
export function validSchedule(chapters: number, minutes: number, pages?: number | null) {
  return Number.isInteger(chapters) && chapters >= 1 && chapters <= 10
    && Number.isSafeInteger(minutes) && minutes > 0
    && (pages == null || (Number.isSafeInteger(pages) && pages >= 2));
}
