import SiteHeader from '@/components/layout/SiteHeader';
import {AccountSessionProvider} from '@/components/Account/AccountSession';
import {trialStyles} from './trialStyles';
import {getMessages} from 'next-intl/server';
import type {AppMessages} from '@/i18n/messages';
import TrialAdvisor from './TrialAdvisor';
import './trial-layout.css';

// 导航与标题服务端输出，只有对话、试听和排期部分需要客户端状态。
export default async function TrialPage({locale}: {locale: string}) {
  const messages = await getMessages() as AppMessages;
  const {trial, account} = messages;

  return <AccountSessionProvider>
    <div className="booking-surface trial-page min-h-svh">
      <SiteHeader locale={locale} page="trial" messages={messages}/>
      <main className={trialStyles.trialWrap + ` trial-main [--forest:#104533] [--green:#176846] [--line:#d3e4da] [--quiet:#527064]
        dark:[--forest:#d0f3e1] dark:[--green:#8be5b6] dark:[--line:#275144] dark:[--quiet:#a8cbb9]
        py-[clamp(16px,2vw,30px)] [&_button]:leading-[1.35] [&_button:disabled]:opacity-[.52]
        [&_button:disabled]:cursor-default [&_:focus-visible]:[outline-color:var(--green)]`}>
        <header className="mb-[clamp(12px,1.6vw,20px)]">
          <h1 className="text-balance text-[clamp(27px,3vw,44px)] leading-[1.12] font-semibold tracking-[-.04em]">{trial.title}</h1>
          <p className="mt-2 text-sm text-[color:var(--quiet)]">{trial.subtitle}</p>
        </header>
        <TrialAdvisor copy={trial} account={account} locale={locale}/>
      </main>
    </div>
  </AccountSessionProvider>;
}
