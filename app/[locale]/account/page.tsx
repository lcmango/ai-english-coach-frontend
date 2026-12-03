import type {Metadata} from 'next';
import {setRequestLocale} from 'next-intl/server';
import AccountPage from '@/components/Account/AccountPage';

// 账号页独立于公开着陆页，由浏览器通过 /me 恢复会话。
export const metadata: Metadata = {title: 'Popcorn Account', robots: {index: false, follow: true}};

export default async function AccountRoute({params}: {params: Promise<{locale: string}>}) {
  const {locale} = await params;
  setRequestLocale(locale);
  return <AccountPage locale={locale}/>;
}
