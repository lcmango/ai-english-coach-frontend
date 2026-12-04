import type {Metadata} from 'next';
import {getMessages, setRequestLocale} from 'next-intl/server';
import {AccountSessionProvider} from '@/components/Account/AccountSession';
import MyBookings from '@/components/Trial/MyBookings';
import {trialStyles} from '@/components/Trial/trialStyles';
import SiteHeader from '@/components/layout/SiteHeader';
import type {AppMessages} from '@/i18n/messages';

type Props = {params: Promise<{locale: string}>};

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {locale} = await params;
  const {trial} = await getMessages({locale}) as AppMessages;
  return {title: trial.myBookings, robots: {index: false, follow: true}};
}

export default async function BookingsRoute({params}: Props) {
  const {locale} = await params;
  setRequestLocale(locale);
  const messages = await getMessages() as AppMessages;

  // 独立路由复用试听中的预约面板，登录后在本页重查预约。
  return <AccountSessionProvider>
    <div className="booking-surface min-h-svh">
      <SiteHeader locale={locale} page="bookings" messages={messages}/>
      <main className={trialStyles.trialWrap + ' [--forest:#104533] dark:[--forest:#d0f3e1] py-[clamp(16px,2vw,30px)]'}>
        <MyBookings copy={messages.trial} account={messages.account} locale={locale}/>
      </main>
    </div>
  </AccountSessionProvider>;
}
