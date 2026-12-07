// 后端公开的老师资料。specialties 是方向编码，显示名称由前端按语言翻译。
export type Tutor = {
  id: string;
  name: string;
  avatar_url: string | null;
  bio: string | null;
  // 旧接口可能省略此字段；只有老师资料附带实际录音地址时才提供试听。
  intro_audio_url?: string | null;
  specialties: string[];
};

// 时间字段为带时区的 ISO 8601 字符串，显示时转换为用户本地时间。
export type TrialSlot = {id: string; starts_at: string; ends_at: string};

// 表单可以暂时缺少答案，创建预约时三项都必须有值。
export type TrialNeeds = {audience: 'child' | 'adult'; level: number; goal: number};
export type TrialDraft = {[K in keyof TrialNeeds]: TrialNeeds[K] | null};

// 老师课表使用专用响应，只包含授课所需的学员显示名和课程信息。
export type TutorTrialBooking = {
  id: string;
  status: 'confirmed' | 'cancelled';
  slot: TrialSlot;
  student_display_name: string;
  meeting_url: string | null;
};

export type TrialBooking = {
  id: string;
  status: 'confirmed' | 'cancelled';
  cancellation_deadline: string;
  cancelled_at: string | null;
  tutor: Tutor;
  slot: TrialSlot;
  needs: TrialNeeds;
  created_at: string;
  meeting_url: string | null;
};
