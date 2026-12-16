import {getMessages} from 'next-intl/server';
import type {AppMessages} from '@/i18n/messages';
import SiteHeader from '@/components/layout/SiteHeader';
import {BookLibrary} from '@/components/Textbook/BookLibrary';
import StudentAccount from './StudentAccount';

export default async function AccountPage({locale, page}: {locale: string; page: 'login' | 'account'}) {
  const messages = await getMessages() as AppMessages;

  return <div className="booking-surface flex min-h-svh flex-col">
    <SiteHeader locale={locale} page={page} messages={messages}/>
    {/* 登录卡片在页头下方的可用空间内居中，内容过高时由页面自然撑开。 */}
    <main className={'account-form mx-auto flex w-full flex-1 flex-col px-5 py-[clamp(24px,7vh,68px)] ' + (page === 'account' ? 'max-w-5xl' : 'max-w-3xl')}>
      <StudentAccount copy={messages.account} locale={locale} page={page}/>
      {page === 'account' && <BookLibrary locale={locale} modes={messages.home.lessonBuilder.advanced.modes} copy={messages.trial.textbook}/>}
    </main>
  </div>;
}
