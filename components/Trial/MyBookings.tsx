'use client';

import Link from 'next/link';
import {ArrowLeft} from 'lucide-react';
import {useRef, useState} from 'react';
import {useAccountSession} from '@/components/Account/AccountSession';

import type {AccountMessages} from '@/i18n/messages';
import type {TrialCopy} from './trialUtils';
import {useMyBookings} from '@/stores/trialStore';
import BookingList from './BookingList';
import AccountLoginDialog from '@/components/Account/AccountLoginDialog';
import {trialStyles} from './trialStyles';

// 从后端重新读取本人预约。会话失效时登录，成功后自动重新查询。
export default function MyBookings({copy, account, locale, onBack}: {
  copy: TrialCopy; account: AccountMessages; locale: string; onBack?: () => void;
}) {
  const {user} = useAccountSession();
  // 从页头登录也会切换查询标识，旧访客响应不能覆盖新会话的预约。
  const {result, retry, replaceBooking} = useMyBookings(user?.id ?? '');
  const [showLogin, setShowLogin] = useState(false);
  const loginButton = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const Heading = onBack ? 'h2' : 'h1';
  // 官网试听里的内嵌面板保留边框和返回动作，独立课程页直接使用页面网格。
  return <section className={onBack
    ? trialStyles.trialBody + ' grid gap-4 rounded-3xl border border-brand-line bg-brand-panel shadow-sm'
    : 'grid gap-5 sm:gap-6'} aria-labelledby="my-bookings-title">
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <Heading ref={heading} tabIndex={-1} className={trialStyles.courseHeading} id="my-bookings-title">{copy.myBookings}</Heading>
      {onBack && <Link className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-brand-line px-3 text-sm font-semibold text-brand-accent hover:bg-brand-soft"
        href={'/' + locale + '/trial'} onNavigate={event => {
          event.preventDefault();
          onBack();
        }}>
        <ArrowLeft aria-hidden="true" className="size-4"/>{copy.backToTrial}
      </Link>}
    </div>
    {result.phase === 'loading' && <p role="status">{copy.loading}</p>}
    {result.phase === 'failed' && (result.status === 401 ? <>
      <p>{copy.loginToView}</p>
      <button ref={loginButton} type="button" className={trialStyles.trialPrimary + ' justify-self-start'}
        onClick={() => setShowLogin(true)}>{account.login}</button>
    </> : <>
      <p role="alert">{copy.unavailable}</p>
      <button type="button" className={trialStyles.trialSecondary + ' justify-self-start'} onClick={retry}>{copy.retry}</button>
    </>)}
    {result.phase === 'ready' && <div>
      <BookingList bookings={result.data} copy={copy} locale={locale}
        onCancelled={replaceBooking} onRefresh={retry} onBookNew={onBack}/>
    </div>}
    {/* 独立预约页和会话过期共用这个入口，登录后重新查询当前账户的预约。 */}
    <AccountLoginDialog open={showLogin} onOpenChange={setShowLogin}
      title={copy.myBookings} description={copy.loginToView} closeLabel={copy.close}
      account={account} locale={locale} onAuthenticated={() => {
        setShowLogin(false);
        retry();
      }} onCloseFocus={() => (loginButton.current ?? heading.current)?.focus({preventScroll: true})}/>
  </section>;
}
