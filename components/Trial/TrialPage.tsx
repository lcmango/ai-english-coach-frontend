import SiteHeader from '@/components/layout/SiteHeader';
import {trialStyles} from './trialStyles';
import {getMessages} from 'next-intl/server';
import type {AppMessages} from '@/i18n/messages';
import TrialAdvisor from './TrialAdvisor';
import './trial-layout.css';

// 导航由服务端输出，标题随顾问的欢迎页和会话布局切换。
export default async function TrialPage({locale}: {locale: string}) {
  const messages = await getMessages() as AppMessages;
  const {trial, account} = messages;

  return <div className="booking-surface trial-page min-h-svh">
    <SiteHeader locale={locale} page="trial" messages={messages}/>
    <main className={trialStyles.trialWrap + ` trial-main
      py-[clamp(16px,2vw,30px)] [&_button]:leading-[1.35] [&_button:disabled]:opacity-[.52]
      [&_button:disabled]:cursor-default [&_:focus-visible]:[outline-color:var(--brand-accent)]`}>
      <TrialAdvisor copy={trial} account={account} locale={locale}/>
    </main>
  </div>;
}
