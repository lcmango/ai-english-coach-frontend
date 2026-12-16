import type {Metadata} from 'next';
import {getMessages, setRequestLocale} from 'next-intl/server';
import SiteHeader from '@/components/layout/SiteHeader';
import {BookLibrary} from '@/components/Textbook/BookLibrary';
import type {AppMessages} from '@/i18n/messages';

type Props = {params: Promise<{locale: string}>};

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {locale} = await params;
  const {trial} = await getMessages({locale}) as AppMessages;
  return {title: trial.textbook.library, robots: {index: false, follow: true}};
}

export default async function TextbooksPage({params}: Props) {
  const {locale} = await params;
  setRequestLocale(locale);
  const messages = await getMessages() as AppMessages;
  return <div className="booking-surface min-h-svh">
    <SiteHeader locale={locale} page="textbooks" messages={messages}/>
    <main className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8 sm:py-14">
      <BookLibrary locale={locale} modes={messages.home.lessonBuilder.advanced.modes}
        copy={messages.trial.textbook} account={messages.account}/>
    </main>
  </div>;
}
