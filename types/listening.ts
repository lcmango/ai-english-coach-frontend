// 服务端与表单共用可选值。原文照读由上游识别角色和时长。
export const levels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
export const durations = [0.5, 1, 1.5, 2, 3, 5, 10];
export type ListeningInput = {
  content: string;
  mode: 'create' | 'verbatim';
  level: string;
  duration_minutes: number;
  speaker_count: number;
  question_count: number;
};

export type Question = {question: string; options: string[]};
export type Line = {speaker: string; text: string; start: number | null; end: number | null};
export type Exercise = {status: 'succeeded'; title: string; audio: string; questions: Question[]};
export type Progress = {status: 'running' | 'pending'; progress: number; stage: string};
export type Result = Exercise | Progress | {status: 'failed'};

// 答案与原文单独建模，避免练习页依赖上游完整响应。
export type Review = {
  score: number;
  solutions: {answer: string; explanation: string; lines: number[]}[];
  lines: Line[];
  transcript: string;
};
export const optionLetter = (index: number) => String.fromCharCode(65 + index);
