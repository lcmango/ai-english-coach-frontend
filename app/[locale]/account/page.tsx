import type {Metadata} from 'next';
import {setRequestLocale} from 'next-intl/server';
import AccountPage from '@/components/Account/AccountPage';

// 账号页独立于公开着陆页，由浏览器通过 /me 恢复会话。
type Props = {params: Promise<{locale: string}>};

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {locale} = await params;
  return {title: locale === 'zh' ? '账号' : 'Account', robots: {index: false, follow: true}};
}

export default async function AccountRoute({params}: Props) {
  const {locale} = await params;
  setRequestLocale(locale);
  return <AccountPage locale={locale} page="account"/>;
}
