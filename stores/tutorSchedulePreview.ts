import type {TutorBooking} from '@/types/lesson';

const names = ['Maya', 'Leo', 'Nora', 'Alex', 'Sofia', 'Kai', 'Ivy', 'Milo', 'Ava', 'Noah', 'Ella', 'Hugo'];
const starts = [[9, 0], [10, 0], [10, 30], [14, 0], [16, 30], [19, 0]];

// 使用当前浏览器的本地周，保证换周后仍可用同一组样例查看时间分组和历史筛选。
export function createTutorSchedulePreview(today: Date): TutorBooking[] {
  const monday = today.getDate() - (today.getDay() + 6) % 7;
  return Array.from({length: 21}, (_, dayIndex) => {
    const offset = dayIndex - 7;
    const dailySlots = dayIndex % 7 < 5 ? starts : starts.slice(2, 4);
    return dailySlots.map(([hour, minute], index): TutorBooking => {
      const start = new Date(today.getFullYear(), today.getMonth(), monday + offset, hour, minute);
      const formal = hour === 19;
      const end = new Date(start.getTime() + (formal ? 50 : 25) * 60_000);
      const id = 'preview-' + dayIndex + '-' + index;
      return {
        id,
        lesson_type: formal ? 'formal' : 'trial',
        status: (dayIndex + index * 2) % 8 === 0 ? 'cancelled' : 'confirmed',
        slot: {id, starts_at: start.toISOString(), ends_at: end.toISOString()},
        student_display_name: names[(dayIndex * 3 + index) % names.length],
        meeting_url: null,
      };
    });
  }).flat();
}
