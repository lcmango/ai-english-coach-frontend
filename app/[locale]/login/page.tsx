import type {Metadata} from 'next';
import {setRequestLocale} from 'next-intl/server';
import AccountPage from '@/components/Account/AccountPage';

type Props = {params: Promise<{locale: string}>};

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {locale} = await params;
  return {title: locale === 'zh' ? '登录' : 'Sign in', robots: {index: false, follow: true}};
}

export default async function LoginRoute({params}: Props) {
  const {locale} = await params;
  setRequestLocale(locale);
  return <AccountPage locale={locale} page="login"/>;
}
