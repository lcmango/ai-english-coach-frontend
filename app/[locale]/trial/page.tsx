import type {Metadata} from 'next';
import {getMessages, setRequestLocale} from 'next-intl/server';
import type {AppMessages} from '@/i18n/messages';
import TrialPage from '@/components/Trial/TrialPage';

type Props = {params: Promise<{locale: string}>};

// 试听预约页面使用独立标题，搜索索引仍以正式首页为入口。
export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {locale} = await params;
  const messages = await getMessages({locale}) as AppMessages;
  return {title: messages.trial.title, description: messages.trial.subtitle, robots: {index: false, follow: true}};
}

// 预约路由只解析语言并挂载试听业务页面。
export default async function TrialRoute({params}: Props) {
  const {locale} = await params;
  setRequestLocale(locale);
  return <TrialPage locale={locale}/>;
}
