'use client';

import Link from 'next/link';

import StudentAccount from '@/components/Account/StudentAccount';
import type {AccountMessages} from '@/i18n/messages';
import type {TrialCopy} from './trialUtils';
import {useMyBookings} from '@/stores/trialStore';
import BookingList from './BookingList';
import {trialStyles} from './trialStyles';

// 从后端重新读取本人预约。会话失效时登录，成功后自动重新查询。
export default function MyBookings({copy, account, locale, onBack}: {
  copy: TrialCopy; account: AccountMessages; locale: string; onBack?: () => void;
}) {
  const {result, retry, replaceBooking} = useMyBookings();
  const backClass = trialStyles.trialSecondary + ' justify-self-start';
  const Heading = onBack ? 'h2' : 'h1';
  return <section className={trialStyles.trialBody + ' grid gap-4 rounded-3xl border border-emerald-100 bg-white shadow-sm dark:border-emerald-900 dark:bg-[#102a24]'} aria-labelledby="my-bookings-title">
    {/* 两个入口都渲染链接。只有试听内的普通点击才拦截跳转，保留当前进度。 */}
    <Link className={backClass} href={'/' + locale + '/trial'} onNavigate={onBack ? event => {
      event.preventDefault();
      onBack();
    } : undefined}>{copy.backToTrial}</Link>
    <Heading className="text-2xl font-semibold" id="my-bookings-title">{copy.myBookings}</Heading>
    {result.phase === 'loading' && <p role="status">{copy.loading}</p>}
    {result.phase === 'failed' && (result.status === 401 ? <>
      <p>{copy.loginToView}</p>
      <StudentAccount copy={account} locale={locale} onAuthenticated={retry}/>
    </> : <>
      <p role="alert">{copy.unavailable}</p>
      <button type="button" className={trialStyles.trialSecondary + ' justify-self-start'} onClick={retry}>{copy.retry}</button>
    </>)}
    {result.phase === 'ready' && <div className="account-ui">
      <BookingList bookings={result.data} copy={copy} locale={locale}
        onCancelled={replaceBooking} onRefresh={retry} onBookNew={onBack}/>
    </div>}
  </section>;
}
