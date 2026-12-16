import type {Metadata} from 'next';
import {getMessages, setRequestLocale} from 'next-intl/server';
import SiteHeader from '@/components/layout/SiteHeader';
import ListeningStudio from '@/components/Listening/ListeningStudio';
import type {AppMessages} from '@/i18n/messages';

type Props = {params: Promise<{locale: string}>};

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {locale} = await params;
  const {listening} = await getMessages({locale}) as AppMessages;
  return {title: listening.title, robots: {index: false}};
}

export default async function ListeningPage({params}: Props) {
  const {locale} = await params;
  setRequestLocale(locale);
  const messages = await getMessages() as AppMessages;
  return <div className="min-h-svh">
    <SiteHeader locale={locale} page="listenings" messages={messages}/>
    <main className="mx-auto max-w-5xl px-5 py-8 sm:px-8 sm:py-14">
      <ListeningStudio locale={locale} copy={messages.listening} account={messages.account}/>
    </main>
  </div>;
}
