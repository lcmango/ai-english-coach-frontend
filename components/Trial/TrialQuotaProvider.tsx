'use client';

import {createContext, useContext, useEffect, useEffectEvent, type ReactNode} from 'react';
import {useAccountSession} from '@/components/Account/AccountSession';
import {useTrialQuotaQuery} from '@/stores/trialStore';

const TrialQuotaContext = createContext<ReturnType<typeof useTrialQuotaQuery> | null>(null);

export function TrialQuotaProvider({children}: {children: ReactNode}) {
  const {phase, user} = useAccountSession();
  const accountId = phase === 'ready' ? user?.id : undefined;
  // 语言布局跨页面保留这一份查询，页头、首页和课程页看到同一份账户额度。
  const quota = useTrialQuotaQuery(accountId);
  const refreshOnReturn = useEffectEvent(() => {
    // 回到页面时同步其他标签页的预约或取消，后台刷新期间保留当前界面。
    if (accountId && document.visibilityState === 'visible') quota.refresh();
  });

  useEffect(() => {
    const onVisibilityChange = () => refreshOnReturn();
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  return <TrialQuotaContext value={quota}>{children}</TrialQuotaContext>;
}

export function useTrialQuota() {
  const quota = useContext(TrialQuotaContext);
  if (!quota) throw new Error('TrialQuotaProvider is required');
  return quota;
}
