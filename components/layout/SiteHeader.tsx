import Link from 'next/link';
import Image from 'next/image';
import HeaderAccount from '@/components/Account/HeaderAccount';
import type {AppMessages} from '@/i18n/messages';
import {brandStyles} from './brandStyles';

export default function SiteHeader({locale, page, messages}: {
  locale: string;
  page: 'home' | 'account' | 'trial' | 'bookings';
  messages: Pick<AppMessages, 'common' | 'home' | 'trial' | 'account'>;
}) {
  const {common, home, trial, account} = messages;
  const homeHref = '/' + locale;
  const other = locale === 'zh' ? 'en' : 'zh';
  const pagePath = page === 'home' ? '' : '/' + page;
  const sectionHref = page === 'home' ? '' : homeHref;

  return <header className="sticky top-0 z-40 bg-[#061a17]/95 text-[#f1fcf5] backdrop-blur-md">
    <div className={brandStyles.shell + ' flex min-h-[74px] items-center gap-2.5 max-[720px]:min-h-16 max-[760px]:grid max-[760px]:grid-cols-[minmax(0,1fr)_auto] max-[760px]:gap-y-2 max-[760px]:py-2'}>
      <Link href={homeHref} className={brandStyles.brand}>
        <Image src="/logo.png" alt="" width={56} height={56} sizes="(max-width: 720px) 44px, 56px" className={brandStyles.brandMark}/>
        <span>{common.brand}</span>
      </Link>
      {/* 内页的栏目链接回到首页对应位置，切换语言则保留当前页面。 */}
      <nav className="ml-[clamp(8px,2vw,42px)] flex flex-1 items-center gap-[clamp(14px,2.4vw,42px)] whitespace-nowrap text-[15px] text-[#d3e8de] [&_a:hover]:text-brand-mint max-[760px]:ml-1 max-[760px]:text-xs max-[760px]:col-start-1 max-[760px]:row-start-2 max-[760px]:ml-0 max-[365px]:gap-2 max-[365px]:text-[11px]">
        <Link href={sectionHref + '#materials'}>{home.materials}</Link>
        <Link href={sectionHref + '#teachers'}>{home.teachers}</Link>
      </nav>
      <div className="ml-auto flex items-center gap-2.5 max-[365px]:gap-1.5 max-[760px]:col-start-2 max-[760px]:row-start-1">
        <Link className="whitespace-nowrap rounded-full bg-brand-mint px-4 py-2 text-sm font-bold text-[#082d20] hover:bg-[#d1ffe8] aria-[current=page]:bg-[#a3f5cc12] aria-[current=page]:text-brand-mint max-[760px]:px-3 max-[760px]:text-xs max-[365px]:whitespace-normal max-[365px]:px-2 max-[365px]:text-center"
          href={homeHref + '/trial'} aria-current={page === 'trial' ? 'page' : undefined}>{trial.entry}</Link>
        <Link className="whitespace-nowrap rounded-full bg-[#a3f5cc12] px-4 py-2 text-[13px] hover:text-brand-mint max-[760px]:px-2 max-[760px]:text-xs"
          href={'/' + other + pagePath} lang={other === 'zh' ? 'zh-CN' : 'en'}>{common.language}</Link>
      </div>
      <div className="min-w-0 max-[760px]:col-start-2 max-[760px]:row-start-2 max-[760px]:justify-self-end">
        <HeaderAccount href={homeHref + '/account'} copy={account} bookingsLabel={trial.myBookings} bookingsHref={homeHref + '/bookings'} bookingsCurrent={page === 'bookings'}
          current={page === 'account'} signOutHref={page === 'trial' || page === 'bookings' ? homeHref : undefined}/>
      </div>
    </div>
  </header>;
}
