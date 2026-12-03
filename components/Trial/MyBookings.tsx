'use client';

import StudentAccount from '@/components/Account/StudentAccount';
import type {AccountMessages} from '@/i18n/messages';
import type {TrialCopy} from './trialUtils';
import {useMyBookings} from '@/stores/trialStore';
import BookingReceipt from './BookingReceipt';
import {trialStyles} from './trialStyles';

// 从后端重新读取本人预约。会话失效时登录，成功后自动重新查询。
export default function MyBookings({copy, account, locale, onBack}: {
  copy: TrialCopy; account: AccountMessages; locale: string; onBack: () => void;
}) {
  const {result, retry} = useMyBookings();
  return <section className={trialStyles.trialBody + ' grid gap-4 rounded-3xl border border-emerald-100 bg-white shadow-sm dark:border-emerald-900 dark:bg-[#102a24]'} aria-labelledby="my-bookings-title">
    <button type="button" className={trialStyles.trialSecondary + ' justify-self-start'} onClick={onBack}>{copy.backToTrial}</button>
    <h2 className="text-2xl font-semibold" id="my-bookings-title">{copy.myBookings}</h2>
    {result.phase === 'loading' && <p role="status">{copy.loading}</p>}
    {result.phase === 'failed' && (result.status === 401 ? <>
      <p>{copy.loginToView}</p>
      <StudentAccount copy={account} locale={locale} onAuthenticated={retry}/>
    </> : <>
      <p role="alert">{copy.unavailable}</p>
      <button type="button" className={trialStyles.trialSecondary + ' justify-self-start'} onClick={retry}>{copy.retry}</button>
    </>)}
    {result.phase === 'ready' && (result.data.length === 0 ? <p>{copy.bookingsEmpty}</p> :
      <ul className="grid gap-3 sm:grid-cols-2">
        {result.data.map(booking => <li key={booking.id}><BookingReceipt booking={booking} copy={copy} locale={locale}/></li>)}
      </ul>)}
  </section>;
}
