import type {TrialMessages} from '@/i18n/messages';
import type {useTextbook} from '@/stores/useTextbook';

// 三处共用状态展示。查询失败只刷新已有任务，生成失败才允许调用方重新提交。
export default function BookStatus({book, copy}: {
  book: Pick<ReturnType<typeof useTextbook>, 'job' | 'busy' | 'checking' | 'error'> & {refresh: () => void};
  copy: TrialMessages['textbook'];
}) {
  const {job, busy, error} = book;
  if (error) return <p role="alert" className="text-sm">{copy.error}
    {error !== 'submit' && <button type="button" className="ms-2 font-semibold text-brand-accent underline"
      onClick={book.refresh}>{copy.refresh}</button>}
  </p>;
  if (book.checking) return <div role="status" className="flex min-h-10 w-full items-center gap-2">
    <span className="sr-only">{copy.checking}</span>
    <span aria-hidden="true" className="h-3 w-28 rounded-full bg-brand-selected motion-safe:animate-pulse"/>
  </div>;
  if (busy) return <p role="status" className="text-sm text-brand-muted">{copy.running + '…'}</p>;
  if (!job) return null;
  if (job.status === 'failed') return <p role="alert">{copy.failed}</p>;
  if (job.status === 'succeeded') {
    return job.download_url && /^https:\/\//i.test(job.download_url)
      ? <a className="inline-flex min-h-11 items-center rounded-lg bg-brand-action px-4 text-sm font-semibold text-brand-on-action hover:bg-brand-action-hover"
          href={job.download_url} target="_blank" rel="noreferrer">{copy.download}</a>
      : <p role="alert">{copy.error} <button type="button" className="underline" onClick={book.refresh}>{copy.refresh}</button></p>;
  }

  // 原生 progress 在部分浏览器里会使用系统绿色。显式画出轨道和品牌色填充，保留读屏语义。
  const percent = Math.min(100, Math.max(0, Math.round(job.progress || 0)));
  const stage = job.status === 'pending' ? copy.queued : job.stage || copy.running;
  return <div className="grid w-full min-w-0 gap-2 text-sm">
    <div className="flex items-start justify-between gap-3">
      <span role="status" className="wrap-anywhere">{stage}</span>
      <span className="font-semibold tabular-nums">{percent}%</span>
    </div>
    <div role="progressbar" aria-label={stage} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}
      className="h-2 overflow-hidden rounded-full bg-brand-selected">
      <div className="h-full rounded-full bg-brand-action motion-safe:transition-[width] motion-safe:duration-500"
        style={{width: percent + '%'}}/>
    </div>
    <p className="text-xs text-brand-muted">{copy.background}</p>
  </div>;
}
