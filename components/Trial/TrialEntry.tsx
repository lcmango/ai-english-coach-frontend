'use client';

import Link from 'next/link';
import LoginLink from '@/components/Account/LoginLink';
import type {ReactNode} from 'react';
import {useAccountSession} from '@/components/Account/AccountSession';
import {useTrialQuota} from './TrialQuotaProvider';
import type {TrialCopy} from './trialUtils';

// 课程导航只依赖账户身份，预约或取消试听时保持位置不变。
export function CourseNavLink({locale, copy, current}: {
  locale: string; copy: Pick<TrialCopy, 'myBookings' | 'tutorSchedule'>; current: boolean;
}) {
  const {user} = useAccountSession();
  if (!user) return null;
  return <Link href={'/' + locale + '/bookings'} aria-current={current ? 'page' : undefined}>
    {user.is_tutor ? copy.tutorSchedule : copy.myBookings}
  </Link>;
}

export default function TrialEntry({locale, copy, loginLabel, className, inHeader, children}: {
  locale: string;
  copy: Pick<TrialCopy, 'entry' | 'myBookings' | 'loading' | 'refreshQuota'>;
  loginLabel: string;
  className?: string; inHeader?: boolean; children?: ReactNode;
}) {
  const {phase, user, retrySession} = useAccountSession();
  const {result, retry} = useTrialQuota();

  const href = '/' + locale;
  if (user?.is_tutor) return null;

  // 页头已有课程导航，额度不明确或已用完时留空。首页正文仍提供重试或查看课程的入口。
  if (inHeader && user && (result.phase !== 'ready' || result.data.remaining <= 0)) return null;

  // 会话或额度仍在确认时，不提前显示「预约免费试听」。
  const loading = phase === 'checking' || (user && result.phase === 'loading');
  if (loading || phase === 'failed' || (user && result.phase === 'failed' && result.status !== 401)) {
    return <button type="button" className={className} disabled={Boolean(loading)}
      onClick={phase === 'failed' ? retrySession : retry}>{loading ? copy.loading : copy.refreshQuota}</button>;
  }

  if (user && result.phase === 'failed') {
    return <LoginLink className={className} locale={locale} onNavigate={retrySession}>{loginLabel}{children}</LoginLink>;
  }
  const exhausted = Boolean(user && result.phase === 'ready' && result.data.remaining === 0);
  return <Link className={className} href={href + (exhausted ? '/bookings' : '/trial')}>
    {exhausted ? copy.myBookings : copy.entry}{children}
  </Link>;
}
