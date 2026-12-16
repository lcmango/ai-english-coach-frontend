import {useEffect, useRef, useState} from 'react';
import * as api from '@/services/textbookService';
import {forgetCurrentBook, readCurrentBook, saveCurrentBook} from '@/services/bookIndex';
import type {BookInput, Job, Plan} from '@/types/textbook';

export type BookState = {
  job: Job | null;
  busy: boolean;
  error?: 'submit' | 'poll' | 'restore';
};

type Options = {owner?: string} & (
  | {source: 'home' | 'trial'}
  | {source: 'chat'; book: BookState; updateBook: (patch: Partial<BookState>) => void}
);

// 对话的任务与会话同寿命。轮询仍只在页面挂载时运行，切换语言后从已有任务继续。
export function useTextbook(options: Options) {
  const {owner, source} = options;
  const [local, setLocal] = useState<BookState>({job: null, busy: false});
  const {job, busy, error} = source === 'chat' ? options.book : local;
  const update = source === 'chat' ? options.updateBook
    : (patch: Partial<BookState>) => setLocal(previous => ({...previous, ...patch}));
  const [restored, setRestored] = useState<{id: string; requirements: NonNullable<Plan['requirements']>}>();
  const [attempt, setAttempt] = useState(0);
  const session = useRef('');
  const submitting = useRef<string | undefined>(undefined);
  const revision = useRef(0);

  useEffect(() => {
    if (source === 'chat') return;
    // 弹窗登录成功后会立即继续提交。此时不能让登录触发的恢复覆盖新表单。
    if (owner && submitting.current === owner) return;
    const current = ++revision.current;
    const id = owner && source === 'trial' ? readCurrentBook(owner)?.id : undefined;
    session.current = id ?? '';
    setRestored(undefined);
    setLocal({job: null, busy: Boolean(id)});
    if (!id) return;

    // 刷新只读取服务端已有任务，绝不自动重发生成请求。账号变化后丢弃旧响应。
    api.restoreSession(id).then(({job, requirements}) => {
      if (revision.current !== current) return;
      if (requirements) setRestored({id, requirements});
      if (job) update({job});
      else update({error: requirements ? 'submit' : 'restore'});
    }).catch(() => {
      if (revision.current === current) update({error: 'restore'});
    }).finally(() => {
      if (revision.current === current) update({busy: false});
    });
    return () => {revision.current++;};
  }, [owner, source, attempt]);

  // 串行轮询，避免慢请求覆盖较新的进度。离开页面只取消本地查询，后台仍继续生成。
  const running = job?.status === 'pending' || job?.status === 'running';
  useEffect(() => {
    if (!job || !running || error || busy) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api.poll(job.id, controller.signal).then(result => {
        if (!controller.signal.aborted) update({job: result});
      }).catch(() => {
        if (!controller.signal.aborted) update({error: 'poll'});
      });
    }, 4000);
    return () => {clearTimeout(timer); controller.abort();};
  }, [job, running, error, busy]);

  async function generate(account: string, input: BookInput | {id: string; title: string}) {
    if (busy || submitting.current || (job && job.status !== 'failed')) return;
    const current = ++revision.current;
    submitting.current = account;
    update({busy: true, error: undefined});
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
      if (source === 'trial') saveCurrentBook(account, {id});
      const result = await api.generate(id, 'id' in input ? undefined : input.mode);
      if (revision.current === current) update({job: result});
    } catch {
      if (revision.current === current) update({error: 'submit'});
    } finally {
      submitting.current = undefined;
      if (revision.current === current) update({busy: false});
    }
  }

  function reset() {
    if (owner && source === 'trial' && session.current) forgetCurrentBook(owner, session.current);
    revision.current++;
    session.current = '';
    setRestored(undefined);
    update({job: null, busy: false, error: undefined});
  }

  async function refresh() {
    // 查询失败只重读当前任务，不能恢复另一份教材，也不能重新提交生成。
    if (!job) {
      if (source === 'trial') setAttempt(value => value + 1);
      return;
    }
    const current = ++revision.current;
    update({busy: true, error: undefined});
    try {
      const result = await api.poll(job.id);
      if (current === revision.current) update({job: result});
    } catch {
      if (current === revision.current) update({error: 'poll'});
    } finally {
      if (current === revision.current) update({busy: false});
    }
  }

  return {job, restored, busy, checking: source !== 'chat' && busy && !submitting.current, running, error, generate, reset, refresh};
}
