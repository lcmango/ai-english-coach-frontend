import {useEffect, useRef, useState} from 'react';
import * as api from '@/services/textbookService';
import {forgetCurrentBook, readCurrentBook, readEntries, rememberBook, saveCurrentBook, type BookSource} from '@/services/bookIndex';
import {restoreSettings} from '@/lib/textbook';
import type {ChatHistory, BookInput, BookSettings, Job, Plan} from '@/types/textbook';

type Options = {owner?: string; source?: BookSource; recordId?: string; startFresh?: boolean};
type Fields = {audienceKey: string; levelKey: string; goal: string; topic: string; settings: BookSettings};

// 首页和试听恢复各自的最近任务。个人中心显式指定会话，只读查询，不改变两个入口的记录。
export function useTextbook({owner, source, recordId, startFresh}: Options) {
  const [job, setJob] = useState<Job | null>(null);
  const [restored, setRestored] = useState<{id: string; requirements: NonNullable<Plan['requirements']>}>();
  const [history, setHistory] = useState<ChatHistory & {id: string}>();
  const [fields, setFields] = useState<Fields>();
  const [busy, setBusy] = useState(Boolean(recordId));
  const [error, setError] = useState<'submit' | 'poll' | 'restore'>();
  const [attempt, setAttempt] = useState(0);
  const session = useRef('');
  const submitting = useRef<string | undefined>(undefined);
  const revision = useRef(0);

  useEffect(() => {
    // 弹窗登录成功后会立即继续提交。此时不能让登录触发的恢复覆盖新表单。
    if (owner && submitting.current === owner) return;
    const current = ++revision.current;
    const saved = owner && source && (!startFresh || attempt > 0) ? readCurrentBook(owner, source) : undefined;
    const id = recordId || saved?.id;
    session.current = id ?? '';
    setJob(null);
    setFields(undefined);
    setRestored(undefined);
    setHistory(undefined);
    setError(undefined);
    setBusy(Boolean(id));
    if (!id) return;

    // 刷新只读取服务端已有任务，绝不自动重发生成请求。账号变化后丢弃旧响应。
    api.restoreSession(id, source === 'chat').then(({job, requirements, history}) => {
      if (revision.current !== current) return;
      // 对话入口恢复方案用于展示和手动重试，不重新发送顾问消息或确认指令。
      if (history) setHistory({...history, id, requirements});
      if (requirements && source === 'trial') setRestored({id, requirements});
      if (requirements && saved?.audienceKey && saved.levelKey) {
        setFields({audienceKey: saved.audienceKey, levelKey: saved.levelKey,
          goal: requirements.goals.join('；'), topic: requirements.topic,
          settings: restoreSettings(requirements, saved.options)});
      }
      if (job) {
        setJob(job);
        // 提交后立即刷新可能错过第一次响应，恢复时补记历史。
        if (owner && source && !readEntries(owner).some(entry => entry.id === id)) {
          rememberBook(owner, {id, title: job.title || requirements?.topic || id});
        }
      } else if (!history) {
        // 对话在收集需求和等待确认时都没有任务，恢复后仍可继续编辑。
        // 需求已写入但提交中断。保留会话，等用户主动重试。
        setError(source && requirements ? 'submit' : 'restore');
      }
    }).catch(() => {
      if (revision.current === current) setError('restore');
    }).finally(() => {
      if (revision.current === current) setBusy(false);
    });
    return () => {revision.current++;};
  }, [owner, source, recordId, attempt, startFresh]);

  // 串行轮询，避免慢请求覆盖较新的进度。离开页面只取消本地查询，后台仍继续生成。
  const running = job?.status === 'pending' || job?.status === 'running';
  useEffect(() => {
    if (!job || !running || error) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api.poll(job.session_id, job.id, controller.signal).then(result => {
        if (!controller.signal.aborted) setJob(result);
      }).catch(() => {
        if (!controller.signal.aborted) setError('poll');
      });
    }, 4000);
    return () => {clearTimeout(timer); controller.abort();};
  }, [job, running, error]);

  async function generate(account: string, input: BookInput | {id: string; title: string}) {
    if (!source || submitting.current || (job && job.status !== 'failed')) return;
    const current = ++revision.current;
    submitting.current = account;
    setBusy(true);
    setError(undefined);
    try {
      // 重试复用会话，服务端会先检查是否已有任务，以免请求超时后再次计费。
      if ('id' in input) session.current = input.id;
      else if (!session.current) {
        const {id} = await api.createSession();
        await api.saveRequirements(id, input);
        if (revision.current !== current) return;
        session.current = id;
      }
      const id = session.current;
      // 在付费请求之前持久化编号，覆盖已提交但响应尚未返回就离开页面的情况。
      saveCurrentBook(account, source, 'id' in input ? {id} : {id, audienceKey: input.audienceKey, levelKey: input.levelKey, options: input.options});
      const result = await api.generate(id, 'id' in input ? undefined : input.options.mode);
      rememberBook(account, {id, title: result.title || ('title' in input ? input.title : input.requirements.topic)});
      if (revision.current === current) setJob(result);
    } catch {
      if (revision.current === current) setError('submit');
    } finally {
      submitting.current = undefined;
      if (revision.current === current) setBusy(false);
    }
  }

  function reset() {
    if (owner && source && session.current) forgetCurrentBook(owner, source, session.current);
    revision.current++;
    session.current = '';
    setJob(null);
    setFields(undefined);
    setRestored(undefined);
    setHistory(undefined);
    setError(undefined);
    setBusy(false);
  }

  function refresh() {
    setBusy(true);
    setAttempt(value => value + 1);
  }

  return {job, fields, restored, history, busy, checking: busy && !submitting.current, running, error, generate, reset, refresh};
}
