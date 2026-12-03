import {brandStyles} from '@/components/ui/brandStyles';
import {trialStyles} from './trialStyles';
import Link from 'next/link';
import {ArrowLeft, BookOpen} from 'lucide-react';
import {getMessages} from 'next-intl/server';
import type {AppMessages} from '@/i18n/messages';
import TrialAdvisor from './TrialAdvisor';

// 导航与标题服务端输出，只有对话、试听和排期部分需要客户端状态。
export default async function TrialPage({locale}: {locale: string}) {
  const {common, trial, account} = await getMessages() as AppMessages;
  const other = locale === 'zh' ? 'en' : 'zh';
  return <div className={`[--forest:#104533] [--green:#176846] [--line:#d3e4da] [--quiet:#527064] min-h-svh scheme-light
    dark:[--forest:#d0f3e1] dark:[--green:#8be5b6] dark:[--line:#275144] dark:[--quiet:#a8cbb9] dark:scheme-dark dark:text-emerald-50 dark:[background:#061a17] text-[#13392d] [background:radial-gradient(ellipse_at_86%_2%,_#d6eddd,_transparent_42%),_#f1f5ef]
    [&_.trial-heading_h1]:max-w-[none] [&_.trial-heading_h1]:[margin:0]
    [&_.trial-heading_h1]:text-[clamp(33px,_4.3vw,_61px)] [&_.trial-heading_h1]:tracking-[-.045em]
    [&_button]:leading-[1.35] [&_button:disabled]:opacity-[.52] [&_button:disabled]:cursor-default
    [&_:focus-visible]:[outline-color:#16704c]`}>
    <header className={`bg-[#fbfdf8df] dark:bg-[#102a24] [border-bottom:1px_solid_var(--line)] [&_.trial-wrap]:flex [&_.trial-wrap]:items-center
      [&_nav]:flex [&_nav]:items-center [&_a]:flex [&_a]:items-center [&_.trial-wrap]:min-h-[68px]
      [&_.trial-wrap]:justify-between [&_.brand-mark]:text-[#bdf6d4] [&_nav]:gap-[17px] [&_nav]:text-[13px]
      [&_nav_a]:gap-[5px] max-[650.01px]:[&_.trial-wrap]:min-h-[59px]`}><div className={trialStyles.trialWrap}>
      <Link href={'/' + locale} className={brandStyles.brand}><span className={brandStyles.brandMark}><BookOpen size={22} aria-hidden="true"/></span>
        <span>{common.brand}</span></Link>
      <nav className="flex-wrap justify-end"><Link href={'/' + locale}><ArrowLeft size={15} aria-hidden="true"/>{trial.home}</Link>
        <Link href={'/' + locale + '/account'}>{account.entry}</Link>
        <Link className="[padding:5px_12px] bg-[#e8f0e7] dark:bg-emerald-950 rounded-full" lang={other} href={'/' + other + '/trial'}>{common.language}</Link></nav>
    </div></header>
    <main className={trialStyles.trialWrap + " " + "py-[clamp(27px,_4vw,_62px)_58px] max-[650.01px]:pt-[26px]"}>
      <header className="trial-heading [margin:0_0_clamp(18px,_2.6vw,_32px)] [&_p]:mt-[7px] [&_p]:text-[color:var(--quiet)]"><h1>{trial.title}</h1><p>{trial.subtitle}</p></header>
      <TrialAdvisor copy={trial} account={account} locale={locale}/>
    </main>
  </div>;
}
