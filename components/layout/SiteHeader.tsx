import Link from 'next/link';
import Image from 'next/image';
import LanguageLink from './LanguageLink';
import HeaderAccount from '@/components/Account/HeaderAccount';
import TrialEntry, {CourseNavLink} from '@/components/Trial/TrialEntry';
import type {AppMessages} from '@/i18n/messages';
import ThemeToggle from './ThemeToggle';
import {brandStyles} from './brandStyles';

export default function SiteHeader({locale, page, messages}: {
  locale: string;
  page: 'home' | 'login' | 'account' | 'trial' | 'bookings' | 'textbooks' | 'listenings';
  messages: AppMessages;
}) {
  const {common, home, trial, account} = messages;
  const homeHref = '/' + locale;
  const other = locale === 'zh' ? 'en' : 'zh';
  const pagePath = page === 'home' ? '' : '/' + page;
  const sectionHref = page === 'home' ? '' : homeHref;

  return <header className="sticky top-0 z-40 bg-brand-panel">
    <div className={brandStyles.shell + ' flex min-h-[74px] items-center gap-2.5 max-[720px]:min-h-16 max-[1040px]:grid max-[1040px]:grid-cols-[minmax(0,1fr)_auto_auto] max-[1040px]:gap-x-1.5 max-[1040px]:gap-y-2 max-[1040px]:py-2'}>
      <Link href={homeHref} className={brandStyles.brand}>
        <Image src="/logo.png" alt="" width={56} height={56} sizes="(max-width: 720px) 44px, 56px" className={brandStyles.brandMark}/>
        <span>{common.brand}</span>
      </Link>
      {/* 主题和语言共用轻量入口。窄屏把它们和试听放在第一行，账户与栏目放在第二行。 */}
      <div className="order-1 ml-auto flex items-center gap-1 max-[1040px]:col-start-2 max-[1040px]:row-start-1 max-[365px]:gap-0">
        <ThemeToggle locale={locale}/>
        <LanguageLink home={page === 'home'} href={'/' + other + pagePath}
          lang={other === 'zh' ? 'zh-CN' : 'en'} locale={other} label={common.language}/>
      </div>
      <div className="contents max-[1040px]:col-span-full max-[1040px]:row-start-2 max-[1040px]:flex max-[1040px]:items-center max-[1040px]:gap-2">
        {/* 内页的栏目链接回到首页对应位置，切换语言则保留当前页面。 */}
        <nav className="ml-[clamp(8px,2vw,42px)] flex flex-1 flex-wrap items-center gap-x-[clamp(14px,2vw,42px)] whitespace-nowrap text-[15px] text-brand-muted [&_a]:inline-flex [&_a]:min-h-8 [&_a]:items-center [&_a[aria-current=page]]:font-semibold [&_a[aria-current=page]]:text-brand-accent [&_a:hover]:text-brand-accent max-[1040px]:text-xs max-[1040px]:ml-0 max-[1040px]:gap-y-0 max-[540px]:gap-x-2 max-[365px]:text-[11px]">
          <Link href={sectionHref + '#materials'}>{home.materials}</Link>
          <Link href={sectionHref + '#teachers'}>{home.teachers}</Link>
          <Link href={homeHref + '/listenings'} aria-current={page === 'listenings' ? 'page' : undefined}>
            {messages.listening.title}
          </Link>
          <CourseNavLink locale={locale} copy={trial} current={page === 'bookings'}/>
        </nav>
        <div className="order-2 min-w-0 max-[1040px]:max-w-[34%]">
          <HeaderAccount href={homeHref + '/account'} loginHref={homeHref + '/login'} loginCurrent={page === 'login'}
            libraryLabel={trial.textbook.library} libraryHref={homeHref + '/textbooks'} libraryCurrent={page === 'textbooks'}
            copy={account} bookingsLabel={trial.myBookings} tutorBookingsLabel={trial.tutorSchedule} bookingsHref={homeHref + '/bookings'} bookingsCurrent={page === 'bookings'}
            current={page === 'account'} signOutHref={page === 'trial' || page === 'bookings' || page === 'textbooks' || page === 'listenings' ? homeHref : undefined}/>
        </div>
      </div>
      {/* 课程页在剩余次数旁预约，试听流程内避免重复跳转到流程起点。 */}
      {page !== 'bookings' && page !== 'trial' && <div className="order-3 shrink-0 border-s border-brand-line ps-3 empty:hidden max-[1040px]:col-start-3 max-[1040px]:row-start-1 max-[1040px]:border-s-0 max-[1040px]:ps-0">
        <TrialEntry inHeader className={brandStyles.compactAction} locale={locale} copy={trial} loginLabel={account.login}/>
      </div>}
    </div>
  </header>;
}
