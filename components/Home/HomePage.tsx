import SiteHeader from '@/components/layout/SiteHeader';
import {homeStyles} from './homeStyles';
import {getMessages} from 'next-intl/server';
import {ArrowDown, ArrowRight} from 'lucide-react';
import LessonDemo from './LessonDemo';
import LessonDeck from './LessonDeck';
import HeroParticles from './HeroParticles';
import TeacherCarousel from './TeacherCarousel';
import TrialEntry from '@/components/Trial/TrialEntry';
import type {AppMessages} from '@/i18n/messages';
import {siteUrl} from '@/config/site';
import './home-effects.css';

// 首屏文案和教材卡沿用首页正文宽度。
export default async function HomePage({locale}: {locale: string}) {
  const messages = await getMessages() as AppMessages;
  const {home: t, trial} = messages;
  const schema = {
    '@context': 'https://schema.org', '@type': 'WebPage', name: t.title,
    description: t.description, url: new URL('/' + locale, siteUrl).href,
    inLanguage: locale === 'zh' ? 'zh-CN' : 'en'
  };

  return <>
    <SiteHeader locale={locale} page="home" messages={messages}/>
    <main className="home-content">
      <section className="home-hero-section" aria-labelledby="hero-title">
        <HeroParticles/>
        <div className={homeStyles.shell + ' home-hero'}>
          <div>
            <p className="mb-3 text-sm font-medium text-brand-muted">{t.eyebrow}</p>
            <h1 id="hero-title" className="home-title">{t.headline}</h1>
            <p className="mt-5 max-w-[34rem] text-pretty text-lg leading-relaxed text-brand-muted">{t.tagline}</p>
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
              <TrialEntry className={homeStyles.primary} locale={locale} copy={trial} loginLabel={messages.account.login}>
                <ArrowRight size={17} aria-hidden="true"/>
              </TrialEntry>
              <a className="inline-flex items-center gap-2 py-2 text-sm font-medium underline-offset-4 hover:underline" href="#materials">{t.cta}<ArrowDown size={15} aria-hidden="true"/></a>
            </div>
          </div>
          <LessonDeck copy={{
            deckLabel: t.deckLabel,
            deckCards: t.deckCards,
            deckDownload: t.deckDownload,
          }}/>
        </div>
      </section>
      <div className="bg-brand-panel">
        <div className={homeStyles.shell + ' home-section'}>
          <LessonDemo copy={t.lessonBuilder} locale={locale} trial={trial} account={messages.account}/>
        </div>
      </div>
      <TeacherCarousel copy={t} specialties={trial.goals}/>
    </main>
    <footer className={homeStyles.shell + " " + "flex justify-between items-center gap-3 py-[21px] text-brand-muted text-[13px] [&_a]:inline-flex [&_a]:items-center [&_a]:gap-[5px] [&_span]:tracking-[.18em]"}>
      <span>Popcorn</span>
      <nav className="flex flex-wrap justify-end gap-[8px_18px]">
        <a href="#hero-title">{t.title}</a>
        <TrialEntry className="inline-flex items-center gap-[5px]" locale={locale} copy={trial} loginLabel={messages.account.login}>
          <ArrowRight size={14} aria-hidden="true"/>
        </TrialEntry>
      </nav>
    </footer>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify(schema).replace(/</g, '\\u003c')}}/>
  </>;
}
