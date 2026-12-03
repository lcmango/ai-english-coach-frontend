import Link from 'next/link';
import type {Metadata} from 'next';
import {getMessages, setRequestLocale} from 'next-intl/server';
import type {AppMessages} from '@/i18n/messages';
import StudentAccount from '@/components/Account/StudentAccount';

// 账号页独立于公开着陆页，由浏览器通过 /me 恢复会话。
export const metadata: Metadata = {title: 'Popcorn Account', robots: {index: false, follow: true}};

export default async function AccountPage({params}: {params: Promise<{locale: string}>}) {
  const {locale} = await params;
  setRequestLocale(locale);
  const {common, account} = await getMessages() as AppMessages;
  const other = locale === 'zh' ? 'en' : 'zh';

  return <div className="min-h-svh bg-[#f0f6ee] text-[#153b2e] scheme-light">
    <header className="border-b border-[#d6e6da] bg-white">
      <nav className="mx-auto flex min-h-16 max-w-[960px] flex-wrap items-center gap-x-5 gap-y-2 px-5 py-3 text-sm">
        <Link className="mr-auto text-xl font-bold" href={'/' + locale}>{common.brand}</Link>
        <Link className="font-medium hover:underline" href={'/' + locale}>{account.home}</Link>
        <Link className="rounded-full bg-[#e9f4ea] px-3 py-1.5" href={'/' + other + '/account'} lang={other}>{common.language}</Link>
      </nav>
    </header>
    <main className="mx-auto max-w-[510px] px-5 pt-[clamp(32px,8vw,90px)] pb-14">
      <h1 className="text-4xl font-bold tracking-tight">{account.title}</h1>
      <p className="mt-3 text-[#4e6b60]">{account.subtitle}</p>
      <StudentAccount copy={account} locale={locale}/>
    </main>
  </div>;
}
