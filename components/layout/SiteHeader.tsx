import Link from 'next/link';
import Image from 'next/image';
import {Globe} from 'lucide-react';
import HeaderAccount from '@/components/Account/HeaderAccount';
import TrialEntry from '@/components/Trial/TrialEntry';
import type {AppMessages} from '@/i18n/messages';
import ThemeToggle from './ThemeToggle';
import {brandStyles} from './brandStyles';

export default function SiteHeader({locale, page, messages}: {
  locale: string;
  page: 'home' | 'login' | 'account' | 'trial' | 'bookings';
  messages: Pick<AppMessages, 'common' | 'home' | 'trial' | 'account'>;
}) {
  const {common, home, trial, account} = messages;
  const homeHref = '/' + locale;
  const other = locale === 'zh' ? 'en' : 'zh';
  const pagePath = page === 'home' ? '' : '/' + page;
  const sectionHref = page === 'home' ? '' : homeHref;

  return <header className="sticky top-0 z-40 bg-brand-panel">
    <div className={brandStyles.shell + ' flex min-h-[74px] items-center gap-2.5 max-[720px]:min-h-16 max-[760px]:grid max-[760px]:grid-cols-[minmax(0,1fr)_auto_auto] max-[760px]:gap-x-1.5 max-[760px]:gap-y-2 max-[760px]:py-2'}>
      <Link href={homeHref} className={brandStyles.brand}>
        <Image src="/logo.png" alt="" width={56} height={56} sizes="(max-width: 720px) 44px, 56px" className={brandStyles.brandMark}/>
        <span>{common.brand}</span>
      </Link>
      {/* 内页的栏目链接回到首页对应位置，切换语言则保留当前页面。 */}
      <nav className="ml-[clamp(8px,2vw,42px)] flex flex-1 items-center gap-[clamp(14px,2.4vw,42px)] whitespace-nowrap text-[15px] text-brand-muted [&_a:hover]:text-brand-accent max-[760px]:text-xs max-[760px]:col-start-1 max-[760px]:row-start-2 max-[760px]:ml-0 max-[365px]:gap-2 max-[365px]:text-[11px]">
        {page !== 'bookings' && <>
          <Link href={sectionHref + '#materials'}>{home.materials}</Link>
          <Link href={sectionHref + '#teachers'}>{home.teachers}</Link>
        </>}
      </nav>
      {/* 主题和语言共用轻量入口。窄屏把它们和试听放在第一行，账户与栏目放在第二行。 */}
      <div className="ml-auto flex items-center gap-1 max-[760px]:col-start-2 max-[760px]:row-start-1 max-[365px]:gap-0">
        <ThemeToggle locale={locale}/>
        <Link className="inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-md px-2 text-sm text-brand-accent hover:bg-brand-soft max-[760px]:text-xs max-[365px]:px-1"
          href={'/' + other + pagePath} lang={other === 'zh' ? 'zh-CN' : 'en'}>
          <Globe size={16} aria-hidden="true" className="max-[760px]:hidden"/>
          {common.language}
        </Link>
      </div>
      <div className="min-w-0 max-[760px]:col-span-2 max-[760px]:col-start-2 max-[760px]:row-start-2 max-[760px]:justify-self-end">
        <HeaderAccount href={homeHref + '/account'} loginHref={homeHref + '/login'} loginCurrent={page === 'login'}
          copy={account} bookingsLabel={trial.myBookings} tutorBookingsLabel={trial.tutorSchedule} bookingsHref={homeHref + '/bookings'} bookingsCurrent={page === 'bookings'}
          current={page === 'account'} signOutHref={page === 'trial' || page === 'bookings' ? homeHref : undefined}/>
      </div>
      {/* 试听是页头的主操作，沿用首页的品牌黄色和小圆角。 */}
      {page !== 'bookings' && <div className="shrink-0 border-s border-brand-line ps-3 max-[760px]:col-start-3 max-[760px]:row-start-1 max-[760px]:justify-self-end max-[760px]:border-s-0 max-[760px]:ps-0">
        <TrialEntry className="inline-flex min-h-9 items-center whitespace-nowrap rounded-lg bg-brand-action px-3.5 text-sm font-bold text-brand-on-action hover:bg-brand-action-hover aria-[current=page]:bg-brand-action-hover max-[760px]:px-2 max-[760px]:text-xs max-[365px]:text-[11px]"
          locale={locale} copy={trial} loginLabel={account.login} current={page === 'trial'}/>
      </div>}
    </div>
  </header>;
}
