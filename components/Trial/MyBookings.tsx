'use client';

import Link from 'next/link';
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
  const backClass = trialStyles.trialSecondary + ' justify-self-start';
  const Heading = onBack ? 'h2' : 'h1';
  return <section className={trialStyles.trialBody + ' grid gap-4 rounded-3xl border border-brand-line bg-brand-panel shadow-sm'} aria-labelledby="my-bookings-title">
    {/* 两个入口都渲染链接。只有试听内的普通点击才拦截跳转，保留当前进度。 */}
    <Link className={backClass} href={'/' + locale + '/trial'} onNavigate={onBack ? event => {
      event.preventDefault();
      onBack();
    } : undefined}>{copy.backToTrial}</Link>
    <Heading ref={heading} tabIndex={-1} className="text-2xl font-semibold" id="my-bookings-title">{copy.myBookings}</Heading>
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
