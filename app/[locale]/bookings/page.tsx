import type {Metadata} from 'next';
import {getMessages, setRequestLocale} from 'next-intl/server';
import AccountBookings from '@/components/Trial/AccountBookings';
import SiteHeader from '@/components/layout/SiteHeader';
import type {AppMessages} from '@/i18n/messages';

type Props = {params: Promise<{locale: string}>; searchParams: Promise<{preview?: string | string[]}>};

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {locale} = await params;
  const {trial} = await getMessages({locale}) as AppMessages;
  return {title: trial.courseCenter, robots: {index: false, follow: true}};
}

export default async function BookingsRoute({params, searchParams}: Props) {
  const {locale} = await params;
  setRequestLocale(locale);
  const messages = await getMessages() as AppMessages;
  // 样例仅用于本地开发预览，通过查询参数显式开启。
  const preview = process.env.NODE_ENV === 'development' && (await searchParams).preview === 'tutor';

  // 同一路由按会话身份进入师生各自的课程视图，保留原有预约链接。
  return <div className="booking-surface min-h-svh">
    <SiteHeader locale={locale} page="bookings" messages={messages}/>
    <main className="mx-auto w-full max-w-6xl px-4 py-7 sm:px-8 sm:py-10 lg:px-10">
      <AccountBookings copy={messages.trial} account={messages.account} locale={locale} preview={preview}/>
    </main>
  </div>;
}
