import type {BookSettings, Requirements} from '@/types/textbook';

// 课时和页数在编辑时保留空字符串，避免用户清空数字后立即被填回默认值。
export function defaultSettings(locale: string): BookSettings {
  return {
    chapters: 1, minutes: '40', pages: '', language: locale === 'en' ? 'en' : 'zh',
    style: 'scenario', customStyle: '', figures: 'auto', customFigures: '',
    exercises: true, points: [], proficiency: '', purpose: '', notes: '', mode: 'html',
  };
}

// 服务端返回自然语言，选项键用于跨语言恢复。自定义说明只从已验证归属的会话回填。
export type SavedOptions = Pick<BookSettings, 'language' | 'style' | 'figures' | 'mode'>;

export function restoreSettings(data: Requirements, keys?: SavedOptions): BookSettings {
  const defaults = defaultSettings(data.language === 'English' ? 'en' : 'zh');
  return {
    ...defaults, ...keys,
    chapters: data.chapter_count, minutes: String(data.lesson_minutes ?? 40),
    pages: String(data.target_pages ?? ''), exercises: data.include_exercises ?? true,
    customStyle: keys?.style === 'custom' ? data.style : '',
    customFigures: keys?.figures === 'custom' ? data.figure_preference : '',
    points: data.key_points ?? [], proficiency: data.proficiency ?? '',
    purpose: data.purpose ?? '', notes: data.extra_notes ?? '',
  };
}

// 表单与服务端共用数值约束。页数留空交给生成服务估算。
export function validSchedule(chapters: number, minutes: number, pages?: number | null) {
  return Number.isInteger(chapters) && chapters >= 1 && chapters <= 10
    && Number.isSafeInteger(minutes) && minutes > 0
    && (pages == null || (Number.isSafeInteger(pages) && pages >= 2));
}
