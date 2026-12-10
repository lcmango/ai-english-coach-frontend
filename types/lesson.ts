import type {TrialSlot} from './trial';

export type LessonCredits = {available: number; frozen: number; consumed: number};
export type LessonBookingStatus = 'confirmed' | 'cancelled' | 'completed' | 'student_no_show';
export type TutorBooking = {
  id: string;
  slot: TrialSlot;
  student_display_name: string;
  meeting_url: string | null;
} & (
  {lesson_type: 'trial'; status: 'confirmed' | 'cancelled'} |
  {lesson_type: 'formal'; status: LessonBookingStatus}
);
export type LessonBooking = {
  id: string;
  tutor_id: string;
  status: LessonBookingStatus;
  slot: TrialSlot;
  cancellation_deadline: string;
  cancelled_at: string | null;
  meeting_url: string | null;
};
