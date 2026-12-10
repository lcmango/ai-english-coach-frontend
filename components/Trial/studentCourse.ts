import type {LessonBooking} from '@/types/lesson';
import type {TrialBooking, Tutor} from '@/types/trial';
import type {TrialCopy} from './trialUtils';

// 只为列表与日历补充展示字段，详情和取消仍使用各自接口的预约 ID。
export type StudentCourse = (TrialBooking & {kind: 'trial'; tutorName: string}) |
  (LessonBooking & {kind: 'formal'; tutor?: Tutor; tutorName: string});

export function studentCourseKey(course: StudentCourse) {
  return course.kind + ':' + course.id;
}

export function studentCourseSubject(course: StudentCourse, copy: TrialCopy) {
  return course.kind === 'formal' ? copy.formalLesson :
    [copy.trialLesson, copy.goals[course.needs.goal]].filter(Boolean).join(' · ');
}
