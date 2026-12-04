import {getMessages} from 'next-intl/server';
import type {AppMessages} from '@/i18n/messages';
import SiteHeader from '@/components/layout/SiteHeader';
import {AccountSessionProvider} from './AccountSession';
import StudentAccount from './StudentAccount';

export default async function AccountPage({locale}: {locale: string}) {
  const messages = await getMessages() as AppMessages;

  return <AccountSessionProvider>
    <div className="booking-surface min-h-svh">
      <SiteHeader locale={locale} page="account" messages={messages}/>
      <main className="account-ui account-form mx-auto w-full max-w-3xl px-5 pt-[clamp(36px,6vw,88px)] pb-16">
        <StudentAccount copy={messages.account} locale={locale}/>
      </main>
    </div>
  </AccountSessionProvider>;
}
