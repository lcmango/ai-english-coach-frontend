import {styles} from '@/lib/ui-styles';
import type {Metadata} from 'next';
import Link from 'next/link';
import {ArrowLeft, BookOpen} from 'lucide-react';
import {getMessages, setRequestLocale} from 'next-intl/server';
import type {AppMessages} from '@/i18n/messages';
import TrialAdvisor from '@/components/Trial/TrialAdvisor';

type Props = {params: Promise<{locale: string}>};

// 演示预约页面使用独立标题，搜索索引仍以正式首页为入口。
export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {locale} = await params;
  const messages = await getMessages({locale}) as AppMessages;
  return {title: messages.trial.title, description: messages.trial.subtitle, robots: {index: false, follow: true}};
}

// 导航与标题服务端输出，只有对话、试听和排期部分需要客户端状态。
export default async function TrialPage({params}: Props) {
  const {locale} = await params;
  setRequestLocale(locale);
  const {common, trial, account} = await getMessages() as AppMessages;
  const other = locale === 'zh' ? 'en' : 'zh';
  return <div className={`[--forest:#104533] [--green:#176846] [--line:#d3e4da] [--quiet:#527064] min-h-svh scheme-light
    text-[#13392d] [background:radial-gradient(ellipse_at_86%_2%,_#d6eddd,_transparent_42%),_#f1f5ef]
    [&_.trial-heading_h1]:max-w-[none] [&_.trial-heading_h1]:[margin:0]
    [&_.trial-heading_h1]:text-[clamp(33px,_4.3vw,_61px)] [&_.trial-heading_h1]:tracking-[-.045em]
    [&_button]:leading-[1.35] [&_button:disabled]:opacity-[.52] [&_button:disabled]:cursor-default
    [&_:focus-visible]:[outline-color:#16704c]`}>
    <header className={`bg-[#fbfdf8df] [border-bottom:1px_solid_var(--line)] [&_.trial-wrap]:flex [&_.trial-wrap]:items-center
      [&_nav]:flex [&_nav]:items-center [&_a]:flex [&_a]:items-center [&_.trial-wrap]:min-h-[68px]
      [&_.trial-wrap]:justify-between [&_.brand-mark]:text-[#bdf6d4] [&_nav]:gap-[17px] [&_nav]:text-[13px]
      [&_nav_a]:gap-[5px] max-[650.01px]:[&_.trial-wrap]:min-h-[59px]`}><div className={styles.trialWrap}>
      <Link href={'/' + locale} className={styles.brand}><span className={styles.brandMark}><BookOpen size={22} aria-hidden="true"/></span>
        <span>{common.brand}</span></Link>
      <nav className="flex-wrap justify-end"><Link href={'/' + locale}><ArrowLeft size={15} aria-hidden="true"/>{trial.home}</Link>
        <Link href={'/' + locale + '/account'}>{account.entry}</Link>
        <Link className="[padding:5px_12px] bg-[#e8f0e7] rounded-full" lang={other} href={'/' + other + '/trial'}>{common.language}</Link></nav>
    </div></header>
    <main className={styles.trialWrap + " " + "py-[clamp(27px,_4vw,_62px)_58px] max-[650.01px]:pt-[26px]"}>
      <header className="trial-heading [margin:0_0_clamp(18px,_2.6vw,_32px)] [&_p]:mt-[7px] [&_p]:text-[color:var(--quiet)]"><h1>{trial.title}</h1><p>{trial.subtitle}</p></header>
      <TrialAdvisor copy={trial} tracks={common.tracks} locale={locale}/>
    </main>
  </div>;
}
