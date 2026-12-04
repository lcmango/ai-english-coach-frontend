import {AccountSessionProvider} from '@/components/Account/AccountSession';
import SiteHeader from '@/components/layout/SiteHeader';
import {homeStyles} from './homeStyles';
import Link from 'next/link';
import {getMessages} from 'next-intl/server';
import {ArrowDown, ArrowRight, AudioLines, Sparkles, Target} from 'lucide-react';
import HeroBackdrop from './HeroBackdrop';
import LessonDeck from './LessonDeck';
import LessonDemo from './LessonDemo';
import TeacherPreview from './TeacherPreview';
import {HomeTutors} from './HomeTutors';
import TeacherCarousel from './TeacherCarousel';
import type {AppMessages} from '@/i18n/messages';
import {siteUrl} from '@/config/site';
import './home-effects.css';

const benefitIcons = [Sparkles, Target, AudioLines];

// 首屏先呈现教材价值和样例封面，师资缩略区通向下方的完整轮播。
export default async function HomePage({locale}: {locale: string}) {
  const messages = await getMessages() as AppMessages;
  const {home: t, trial} = messages;
  const schema = {
    '@context': 'https://schema.org', '@type': 'WebPage', name: t.title,
    description: t.description, url: new URL('/' + locale, siteUrl).href,
    inLanguage: locale === 'zh' ? 'zh-CN' : 'en'
  };

  return <HomeTutors>
    <AccountSessionProvider>
      <SiteHeader locale={locale} page="home" messages={messages}/>
    </AccountSessionProvider>
    <main className="home-content">
      <section className="relative isolate overflow-clip" aria-labelledby="hero-title">
        <HeroBackdrop/>
        <div className={homeStyles.shell + " " + "[padding:30px_0_0] max-[720.01px]:pt-6"}>
          <div className="grid [grid-template-columns:minmax(0,_.82fr)_minmax(0,_1.18fr)] items-center min-h-[clamp(390px,_38vw,_580px)] max-[720.01px]:grid-cols-1">
            <div className="relative z-10 [padding:36px_0_58px] max-[720.01px]:[padding:14px_0_2px]">
              <p className="flex items-center gap-[9px] text-brand-mint text-[13px] font-[640] tracking-[.13em]"><Sparkles size={15} aria-hidden="true"/>{t.eyebrow}</p>
              <h1 id="hero-title" className={`[margin:15px_0] max-w-[12em] text-[clamp(44px,_5.1vw,_83px)] leading-[1.08] font-[760]
                tracking-[-.055em] text-balance [&_em]:text-brand-mint [&_em]:not-italic
                [&:lang(zh-CN)]:text-[clamp(40px,_4.6vw,_77px)] [&:lang(zh-CN)]:tracking-[-.035em]
                max-[720.01px]:text-[clamp(36px,_9.5vw,_58px)]
                max-[720.01px]:[&:lang(zh-CN)]:text-[clamp(36px,_9.5vw,_58px)]`}><em>{t.headline}</em> {t.accent}</h1>
              <p className="max-w-[34ch] [margin:0_0_26px] text-[#c3ddcf] text-[clamp(15px,_1.5vw,_21px)] [&:lang(zh-CN)]:max-w-[27em] max-[720.01px]:mb-[17px]">{t.tagline}</p>
              <a className={homeStyles.primary} href="#materials">{t.cta}<ArrowDown size={18} aria-hidden="true"/></a>
            </div>
            <LessonDeck label={t.deckLabel} titles={t.deckTitles}/>
          </div>
          <div className={`grid [grid-template-columns:1.05fr_1fr] gap-[clamp(24px,_7vw,_115px)] items-center
            max-[1000.01px]:gap-[30px] max-[720.01px]:grid-cols-1 max-[720.01px]:gap-[26px]`}>
            <ul className={`[background-color:#143b2e80] rounded-[22px] grid [grid-template-columns:repeat(3,_1fr)]
              [padding:22px_0] [&_li]:grid [&_li]:justify-items-center [&_li]:content-center [&_li]:gap-[10px]
              [&_li]:min-h-[57px] [&_li]:[padding:0_7px] [&_li]:text-center [&_li]:text-[clamp(12px,_1.25vw,_17px)]
              [&_svg]:text-brand-mint-strong [&_svg]:[filter:drop-shadow(0_0_9px_#91ffca62)] max-[720.01px]:py-3
              max-[720.01px]:[&_li]:gap-[7px] max-[720.01px]:[&_svg]:w-[22px]`}>
              {t.benefits.map((benefit, index) => {
                const Icon = benefitIcons[index];
                return <li key={benefit}><Icon size={26} strokeWidth={1.7} aria-hidden="true"/><span>{benefit}</span></li>;
              })}
            </ul>
            <TeacherPreview label={t.teachers} specialties={trial.goals}/>
          </div>
          <span className="block w-fit [margin:12px_0_3px_auto] text-[#a8cabb] text-[10px]">{t.background}</span>
        </div>
      </section>
      <div className={homeStyles.shell + " " + "py-[clamp(40px,_6vw,_92px)]"}>
        <LessonDemo copy={{demo: t.demo, demoText: t.demoText, options: t.options, lessons: t.lessons, exercises: t.exercises, generate: t.generate, generating: t.generating, preview: t.preview}}/>
      </div>
      {/* 师资舞台独立铺满视口宽度，内部标题和轮播与首页内容对齐。 */}
      <TeacherCarousel copy={t} specialties={trial.goals}/>
    </main>
    <footer className={homeStyles.shell + " " + "flex justify-between items-center gap-3 py-[21px] text-brand-muted text-[13px] [&_a]:inline-flex [&_a]:items-center [&_a]:gap-[5px] [&_span]:tracking-[.18em]"}>
      <span>Popcorn</span>
      <nav className="flex flex-wrap justify-end gap-[8px_18px]">
        <a href="#hero-title">{t.title}</a>
        <Link href={'/' + locale + '/trial'}>{trial.entry}<ArrowRight size={14} aria-hidden="true"/></Link>
      </nav>
    </footer>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify(schema).replace(/</g, '\\u003c')}}/>
  </HomeTutors>;
}
