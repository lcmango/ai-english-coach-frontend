'use client';

import Link from 'next/link';
import {ArrowLeft} from 'lucide-react';
import {useRef, useState} from 'react';
import {useAccountSession} from '@/components/Account/AccountSession';

import type {AccountMessages} from '@/i18n/messages';
import type {TrialCopy} from './trialUtils';
import {useMyBookings} from '@/stores/trialStore';
import BookingList from './BookingList';
import type {FormalCourseSource} from './FormalLessons';
import TrialQuotaStatus from './TrialQuotaStatus';
import {useTrialQuota} from './TrialQuotaProvider';
import AccountLoginDialog from '@/components/Account/AccountLoginDialog';
import {trialStyles} from './trialStyles';

// 从后端重新读取本人预约。会话失效时登录，成功后自动重新查询。
export default function MyBookings({copy, account, locale, onBack, hideHeading = false, formal}: {
  copy: TrialCopy; account: AccountMessages; locale: string; onBack?: () => void; hideHeading?: boolean; formal?: FormalCourseSource;
}) {
  const {user, phase} = useAccountSession();
  // 从页头登录也会切换查询标识，旧访客响应不能覆盖新会话的预约。
  const {result, retry, replaceBooking} = useMyBookings(user?.id ?? '');
  const accountId = phase === 'ready' ? user?.id : undefined;
  const {result: quota, retry: refreshQuota} = useTrialQuota();
  // 有余量时提供预约入口，查询失败时保留恢复入口。零额度的说明放在预约流程里。
  const showQuota = Boolean(accountId) &&
    (quota.phase === 'failed' || (quota.phase === 'ready' && quota.data.remaining > 0));
  const [showLogin, setShowLogin] = useState(false);
  const loginButton = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const Heading = onBack || hideHeading ? 'h2' : 'h1';

  function refreshBookings() {
    retry();
    refreshQuota();
  }

  // 官网试听里的内嵌面板保留边框和返回动作，独立课程页直接使用页面网格。
  return <section className={onBack
    ? trialStyles.trialBody + ' grid gap-4 rounded-3xl border border-brand-line bg-brand-panel shadow-sm'
    : 'grid gap-5 sm:gap-6'} aria-labelledby="my-bookings-title">
    <div className={hideHeading ? 'sr-only focus-within:not-sr-only' : 'flex flex-wrap items-center justify-between gap-x-4 gap-y-3'}>
      <Heading ref={heading} tabIndex={-1} className={trialStyles.courseHeading} id="my-bookings-title">{copy.myBookings}</Heading>
      {onBack && <Link className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-brand-line px-3 text-sm font-semibold text-brand-accent hover:bg-brand-soft"
        href={'/' + locale + '/trial'} onNavigate={event => {
          event.preventDefault();
          onBack();
        }}>
        <ArrowLeft aria-hidden="true" className="size-4"/>{copy.backToTrial}
      </Link>}
    </div>
    {!formal && result.phase === 'loading' && <p role="status" className={trialStyles.courseListLoading}>{copy.loading}</p>}
    {result.phase === 'failed' && (result.status === 401 ? <>
      <p>{copy.loginToView}</p>
      <button ref={loginButton} type="button" className={trialStyles.trialPrimary + ' justify-self-start'}
        onClick={() => setShowLogin(true)}>{account.login}</button>
    </> : <>
      <p role="alert">{copy.unavailable}</p>
      <button type="button" className={trialStyles.trialSecondary + ' justify-self-start'} onClick={refreshBookings}>{copy.retry}</button>
    </>)}
    {(result.phase === 'ready' || formal) && <div className="grid gap-4">
      {showQuota && <TrialQuotaStatus result={quota} copy={copy} retry={refreshQuota}
        onLogin={() => setShowLogin(true)} loginLabel={account.login}
        availableAction={!onBack && <Link className={trialStyles.trialPrimary + ' ms-auto shrink-0'}
          href={'/' + locale + '/trial'}>{copy.quotaBookTrial}</Link>}/>}
      <BookingList bookings={result.phase === 'ready' ? result.data : []} trialPhase={result.phase}
        formal={formal} copy={copy} locale={locale} syncUrl={!onBack}
        onCancelled={booking => {
          replaceBooking(booking);
          // 历史账号可能还有其他未取消预约，取消成功后重新查询，不能直接加回一次。
          refreshQuota();
        }} onRefresh={refreshBookings}/>
    </div>}
    {/* 独立预约页和会话过期共用这个入口，登录后重新查询当前账户的预约。 */}
    <AccountLoginDialog open={showLogin} onOpenChange={setShowLogin}
      title={copy.myBookings} description={copy.loginToView} closeLabel={copy.close}
      account={account} locale={locale} onAuthenticated={() => {
        setShowLogin(false);
        refreshBookings();
      }} onCloseFocus={() => (loginButton.current ?? heading.current)?.focus({preventScroll: true})}/>
  </section>;
}
