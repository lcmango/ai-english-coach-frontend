import type {ReactNode} from 'react';
import type {useTrialQuota} from './TrialQuotaProvider';
import type {TrialCopy} from './trialUtils';
import {trialStyles} from './trialStyles';

export default function TrialQuotaStatus({result, copy, retry, onLogin, loginLabel, availableAction}: {
  result: ReturnType<typeof useTrialQuota>['result']; copy: TrialCopy;
  retry: () => void; onLogin: () => void; loginLabel: string; availableAction?: ReactNode;
}) {
  const needsLogin = result.phase === 'failed' && result.status === 401;
  const exhausted = result.phase === 'ready' && result.data.remaining === 0;

  return <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl bg-brand-soft px-3 py-2 text-sm">
    {result.phase === 'loading' && <p role="status">{copy.quotaLoading}</p>}
    {result.phase === 'ready' && <p role="status">
      {exhausted ? copy.quotaExhausted : copy.quotaRemaining
        .replace('{remaining}', String(result.data.remaining))}
    </p>}
    {/* 只有已确认的剩余次数才能展示预约入口；取消后由共享查询自动更新。 */}
    {result.phase === 'ready' && result.data.remaining > 0 && availableAction}
    {result.phase === 'failed' && <p role="alert">{needsLogin ? copy.quotaLogin : copy.quotaUnavailable}</p>}
    {result.phase === 'failed' && <button type="button" className={trialStyles.trialTextButton}
      onClick={needsLogin ? onLogin : retry}>{needsLogin ? loginLabel : copy.refreshQuota}</button>}
  </div>;
}
