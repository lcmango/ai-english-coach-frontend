// 表单使用稳定的选项键。切换界面语言时保留教材本身的语言和生成模式。
export type RenderMode = 'html' | 'image_pages';
export type BookSettings = {
  chapters: number; minutes: string; pages: string; language: 'zh' | 'en' | 'both';
  style: 'scenario' | 'story' | 'structured' | 'custom'; customStyle: string;
  figures: 'auto' | 'rich' | 'minimal' | 'custom'; customFigures: string;
  exercises: boolean; points: string[]; proficiency: string; purpose: string; notes: string; mode: RenderMode;
};

export type Requirements = {
  topic: string; audience: string; level: string; goals: string[]; key_points: string[];
  chapter_count: number; lesson_minutes?: number; target_pages?: number | null;
  language: string; style: string; include_exercises: boolean; figure_preference: string;
  proficiency?: string; purpose?: string; extra_notes?: string;
};

export type BookInput = {
  audienceKey: string; levelKey: string; requirements: Requirements;
  options: Pick<BookSettings, 'language' | 'style' | 'figures' | 'mode'>;
};

export type Plan = {
  requirements: Requirements | null;
  estimate?: {pages: number; generation_minutes: number} | null;
};
export type Reply = Plan & {session_id: string; reply: string; ready: boolean; confirmed: boolean};
export type ChatMessage = {role: 'user' | 'assistant'; content: string};
export type ChatHistory = Pick<Plan, 'requirements'> & {
  status: 'collecting' | 'ready'; messages: ChatMessage[];
};
export type Session = ChatHistory & {user_id: string};
export type Job = {
  id: string; session_id: string; status: 'pending' | 'running' | 'failed' | 'succeeded';
  pages?: number | null; mode?: RenderMode; progress: number; stage: string; title: string | null; download_url: string | null;
};
