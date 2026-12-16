'use client';

import Link from 'next/link';
import type {ReactNode} from 'react';
import {useAccountSession} from '@/components/Account/AccountSession';
import {useTrialQuota} from './TrialQuotaProvider';
import type {TrialCopy} from './trialUtils';

export default function TrialEntry({locale, copy, loginLabel, className, current, headerPage, children}: {
  locale: string;
  copy: Pick<TrialCopy, 'entry' | 'myBookings' | 'tutorSchedule' | 'loading' | 'refreshQuota'>;
  loginLabel: string;
  className?: string; current?: boolean; children?: ReactNode;
  headerPage?: 'home' | 'login' | 'account' | 'trial' | 'bookings' | 'textbooks' | 'listenings';
}) {
  const {phase, user, retrySession} = useAccountSession();
  const {result, retry} = useTrialQuota();

  const href = '/' + locale;
  if (headerPage && user) {
    return <Link className={className} href={href + '/bookings'}
      aria-current={headerPage === 'bookings' ? 'page' : undefined}>
      {user.is_tutor ? copy.tutorSchedule : copy.myBookings}
    </Link>;
  }
  if (headerPage === 'bookings') return null;
  if (user?.is_tutor) return null;

  // 会话或额度仍在确认时，不提前显示「预约免费试听」。
  const loading = phase === 'checking' || (user && result.phase === 'loading');
  if (loading || phase === 'failed' || (user && result.phase === 'failed' && result.status !== 401)) {
    return <button type="button" className={className} disabled={Boolean(loading)}
      onClick={phase === 'failed' ? retrySession : retry}>{loading ? copy.loading : copy.refreshQuota}</button>;
  }

  if (user && result.phase === 'failed') {
    return <Link className={className} href={href + '/login'} onNavigate={retrySession}>{loginLabel}{children}</Link>;
  }
  const exhausted = Boolean(user && result.phase === 'ready' && result.data.remaining === 0);
  return <Link className={className} href={href + (exhausted ? '/bookings' : '/trial')}
    aria-current={current && !exhausted ? 'page' : undefined}>
    {exhausted ? copy.myBookings : copy.entry}{children}
  </Link>;
}
