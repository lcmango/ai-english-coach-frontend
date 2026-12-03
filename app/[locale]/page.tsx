import {styles} from '@/lib/ui-styles';
import type {Metadata} from 'next';
import Link from 'next/link';
import {getMessages, getTranslations, setRequestLocale} from 'next-intl/server';
import {ArrowDown, ArrowRight, ArrowUpRight, AudioLines, BookOpen, Sparkles, Target} from 'lucide-react';
import HeroBackdrop from '@/components/HeroBackdrop';
import LessonDeck from '@/components/LessonDeck';
import LessonDemo from '@/components/LessonDemo';
import TeacherCards from '@/components/TeacherCards';
import TeacherCarousel from '@/components/TeacherCarousel';
import type {AppMessages} from '@/i18n/messages';
import {languages, publicUrl, siteUrl} from '../site';
import './home-effects.css';

type Props = {params: Promise<{locale: string}>};

// 保持每个语言页面具备独立的标题、摘要和互译链接。
export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {locale} = await params;
  const t = await getTranslations({locale, namespace: 'home'});
  return {
    metadataBase: siteUrl,
    title: t('title'), description: t('description'),
    alternates: {canonical: '/' + locale, languages},
    openGraph: {type: 'website', url: '/' + locale, title: t('title'), description: t('description'), locale: locale === 'zh' ? 'zh_CN' : 'en'},
    robots: publicUrl ? undefined : {index: false, follow: false}
  };
}

const benefitIcons = [Sparkles, Target, AudioLines];

// 首屏先呈现教材价值和样例封面，师资缩略区通向下方的完整轮播。
export default async function Home({params}: Props) {
  const {locale} = await params;
  setRequestLocale(locale);
  const {home: t, common, trial, account} = await getMessages() as AppMessages;
  const schema = {
    '@context': 'https://schema.org', '@type': 'WebPage', name: t.title,
    description: t.description, url: new URL('/' + locale, siteUrl).href,
    inLanguage: locale === 'zh' ? 'zh-CN' : 'en'
  };

  return <>
    <header className={styles.shell + " " + "min-h-[74px] flex items-center gap-[clamp(32px,_6vw,_96px)] max-[720.01px]:min-h-[64px] max-[720.01px]:gap-4 max-[365.01px]:gap-[10px] max-[620.01px]:[&:has(.home-actions)]:grid max-[620.01px]:[&:has(.home-actions)]:[grid-template-columns:1fr_auto] max-[620.01px]:[&:has(.home-actions)]:gap-[8px_10px] max-[620.01px]:[&:has(.home-actions)]:py-3 max-[620.01px]:[&_.nav-links]:col-span-full max-[620.01px]:[&_.nav-links]:row-start-2 max-[620.01px]:[&_.nav-links]:gap-5"}>
      <Link href={'/' + locale} className={styles.brand}>
        <span className={styles.brandMark}><BookOpen size={22} strokeWidth={2} aria-hidden="true"/></span>
        <span>{common.brand}</span>
      </Link>
      <nav className={`nav-links flex items-center gap-[clamp(20px,_4vw,_64px)] text-[15px] text-[#d3e8de]
        [&_a:hover]:text-brand-mint max-[720.01px]:gap-3 max-[720.01px]:text-[12px] max-[365.01px]:gap-2
        max-[365.01px]:text-[11px]`}>
        <a href="#materials">{t.materials}</a>
        <a href="#teachers">{t.teachers}</a>
        <Link href={'/' + locale + '/account'}>{account.entry}</Link>
      </nav>
      <div className="home-actions ml-auto flex items-center gap-[10px] max-[620.01px]:col-start-2 max-[620.01px]:row-start-1">
        <Link className={`[padding:8px_16px] rounded-full text-[#082d20] [background:var(--mint)] text-[14px] font-bold
          whitespace-nowrap hover:bg-[#d1ffe8] max-[620.01px]:[padding:7px_12px] max-[620.01px]:text-[12px]`} href={'/' + locale + '/trial'}>{trial.entry}</Link>
        <Link className={`hover:text-brand-mint ml-auto [padding:8px_16px] bg-[#a3f5cc12] rounded-full text-[13px]
          whitespace-nowrap max-[720.01px]:px-[9px] max-[720.01px]:text-[12px]`} href={locale === 'zh' ? '/en' : '/zh'} lang={locale === 'zh' ? 'en' : 'zh-CN'}>{common.language}</Link>
      </div>
    </header>
    <main>
      <section className="relative isolate overflow-clip" aria-labelledby="hero-title">
        <HeroBackdrop/>
        <div className={styles.shell + " " + "[padding:30px_0_0] max-[720.01px]:pt-6"}>
          <div className="grid [grid-template-columns:minmax(0,_.82fr)_minmax(0,_1.18fr)] items-center min-h-[clamp(390px,_38vw,_580px)] max-[720.01px]:grid-cols-1">
            <div className="relative z-10 [padding:36px_0_58px] max-[720.01px]:[padding:14px_0_2px]">
              <p className="flex items-center gap-[9px] text-brand-mint text-[13px] font-[640] tracking-[.13em]"><Sparkles size={15} aria-hidden="true"/>{t.eyebrow}</p>
              <h1 id="hero-title" className={`[margin:15px_0] max-w-[12em] text-[clamp(44px,_5.1vw,_83px)] leading-[1.08] font-[760]
                tracking-[-.055em] text-balance [&_em]:text-brand-mint [&_em]:not-italic
                [&:lang(zh-CN)]:text-[clamp(40px,_4.6vw,_77px)] [&:lang(zh-CN)]:tracking-[-.035em]
                max-[720.01px]:text-[clamp(36px,_9.5vw,_58px)]
                max-[720.01px]:[&:lang(zh-CN)]:text-[clamp(36px,_9.5vw,_58px)]`}><em>{t.headline}</em> {t.accent}</h1>
              <p className="max-w-[34ch] [margin:0_0_26px] text-[#c3ddcf] text-[clamp(15px,_1.5vw,_21px)] [&:lang(zh-CN)]:max-w-[27em] max-[720.01px]:mb-[17px]">{t.tagline}</p>
              <a className={styles.primary} href="#materials">{t.cta}<ArrowDown size={18} aria-hidden="true"/></a>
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
            <a className={`[background-color:#143b2e80] rounded-[22px] relative min-w-0 block [padding:15px_26px_8px]
              [transition:background-color_.2s] hover:[background-color:#245542aa] max-[720.01px]:px-[17px]`} href="#teachers">
              <span className={`absolute [z-index:3] [right:18px] [top:-16px] flex items-center gap-[7px] [padding:7px_15px]
                rounded-full bg-[#104233] text-[#e4fff2] text-[13px] font-[650]`}>{t.teachers}<ArrowUpRight size={16} aria-hidden="true"/></span>
              <TeacherCards tracks={common.tracks} active={2} placeholder={t.teacherPlaceholder} decorative/>
              <span className="block text-center text-[10px] text-[#c5e9da]">{t.teacherPlaceholder}</span>
            </a>
          </div>
          <span className="block w-fit [margin:12px_0_3px_auto] text-[#a8cabb] text-[10px]">{t.background}</span>
        </div>
      </section>
      <div className={styles.shell + " " + "py-[clamp(40px,_6vw,_92px)]"}>
        <LessonDemo copy={{demo: t.demo, demoText: t.demoText, options: t.options, lessons: t.lessons, exercises: t.exercises, generate: t.generate, generating: t.generating, preview: t.preview}}/>
      </div>
      {/* 师资舞台独立铺满视口宽度，内部标题和轮播与首页内容对齐。 */}
      <TeacherCarousel copy={{
        teacherTitle: t.teacherTitle, teacherTitleAccent: t.teacherTitleAccent, teacherTagline: t.teacherTagline, teacherNote: t.teacherNote,
        tracks: common.tracks, teacherPlaceholder: t.teacherPlaceholder, teacherPositions: t.teacherPositions, teacherPractice: t.teacherPractice,
        previous: t.previous, next: t.next, pause: t.pause, play: t.play
      }}/>
    </main>
    <footer className={styles.shell + " " + "flex justify-between items-center gap-3 py-[21px] text-brand-muted text-[13px] [&_a]:inline-flex [&_a]:items-center [&_a]:gap-[5px] [&_span]:tracking-[.18em]"}>
      <span>Popcorn</span>
      <nav className="flex flex-wrap justify-end gap-[8px_18px]">
        <a href="#hero-title">{t.title}</a>
        <Link href={'/' + locale + '/trial'}>{trial.entry}<ArrowRight size={14} aria-hidden="true"/></Link>
      </nav>
    </footer>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify(schema).replace(/</g, '\\u003c')}}/>
  </>;
}
