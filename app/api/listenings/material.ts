import {createHmac, timingSafeEqual} from 'node:crypto';
import {durations, levels, optionLetter, type Line, type Question, type Result, type Review} from '@/types/listening';

// 查询接口未承诺返回 user_id。创建时把任务与当前用户绑定，之后只接受本站签发的凭据。
// 签名包含业务前缀，避免与共用密钥的其他用途混淆。密钥轮换后旧凭据失效。
export function issueTicket(id: string, user: string, key: string) {
  if (!/^[\w-]{1,128}$/.test(id)) throw new Error('Invalid listening id');
  const mac = createHmac('sha256', key).update(JSON.stringify(['listening', user, id])).digest('hex');
  return id + '.' + mac;
}

export function readTicket(ticket: unknown, user: string, key: string) {
  if (typeof ticket !== 'string' || !/^[\w-]{1,128}\.[a-f0-9]{64}$/.test(ticket)) return null;
  const id = ticket.split('.')[0];
  return timingSafeEqual(Buffer.from(ticket), Buffer.from(issueTicket(id, user, key))) ? id : null;
}

// 只转发允许的字段。禁止从客户端指定用户、回调地址和任意上游参数。
export function creationBody(input: Record<string, unknown>, user: string) {
  const {mode, content, level, duration_minutes, speaker_count, question_count} = input;
  if (typeof content !== 'string' || !content.trim() || content.length > 10000
    || typeof level !== 'string' || !levels.includes(level)
    || typeof question_count !== 'number' || !Number.isInteger(question_count)
    || question_count < 0 || question_count > 20) return null;
  const body = {content, level, mode, question_count, language: 'English', user_id: user};
  if (mode === 'verbatim') return body;
  if (mode !== 'create' || typeof duration_minutes !== 'number' || !durations.includes(duration_minutes)
    || typeof speaker_count !== 'number' || !Number.isInteger(speaker_count)
    || speaker_count < 1 || speaker_count > 6) return null;
  return {...body, duration_minutes, speaker_count};
}

export type Material = {
  status: Result['status'];
  progress: number;
  stage: string;
  title: string;
  audio_url: string;
  questions: (Question & Review['solutions'][number])[];
  script: {lines: Line[]};
  transcript: string;
};

// 即使上游日后增加字段，未交卷的响应也只包含播放和答题所需内容。
export function publicResult(job: Material): Result {
  const {status, progress, stage, title, audio_url, questions} = job;
  if (status === 'failed') return {status};
  if (status === 'pending' || status === 'running') return {status, progress, stage};
  if (status !== 'succeeded' || !/^https:\/\//i.test(audio_url)) throw new Error('Invalid material');
  return {status, title, audio: audio_url, questions: questions.map(({question, options}) => ({question, options}))};
}

export function grade(job: Material, answers: unknown): Review | null {
  // 选项数量随题目变化，逐题校验。零题模式允许提交空数组查看原文。
  if (job.status !== 'succeeded' || !Array.isArray(answers) || answers.length !== job.questions.length
    || !job.questions.every(({options}, i) => options.some((_, j) => optionLetter(j) === answers[i]))) return null;
  const solutions = job.questions.map(({answer, explanation, lines}) => ({answer, explanation, lines}));
  return {
    score: solutions.filter(({answer}, i) => answer === answers[i]).length,
    solutions, transcript: job.transcript,
    lines: job.script?.lines.map(({speaker, text, start, end}) => ({speaker, text, start, end})) ?? [],
  };
}
