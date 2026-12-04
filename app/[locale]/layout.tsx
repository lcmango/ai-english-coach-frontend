import type {Metadata} from 'next';
import {hasLocale} from 'next-intl';
import {setRequestLocale} from 'next-intl/server';
import {notFound} from 'next/navigation';
import type {ReactNode} from 'react';
import {routing} from '@/i18n/routing';
import {restoreThemeScript} from '@/components/layout/theme';
import '../globals.css';

export const metadata: Metadata = {
  title: {default: 'Popcorn', template: 'Popcorn · %s'},
  // 从页眉的 /logo.png 裁掉外圈透明留白，让图案在固定大小的浏览器标签页里更容易辨认。
  icons: {icon: {url: '/popcorn-favicon.png', type: 'image/png', sizes: '64x64'}},
};

// 构建时预生成两种语言的首页。
export function generateStaticParams() {
  return routing.locales.map(locale => ({locale}));
}

// HTML lang 与 URL 的语言保持一致，未知语言返回 404。
export default async function LocaleLayout({children, params}: {
  children: ReactNode;
  params: Promise<{locale: string}>;
}) {
  const {locale} = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return <html lang={locale === 'zh' ? 'zh-CN' : 'en'} suppressHydrationWarning>
    <head><script dangerouslySetInnerHTML={{__html: restoreThemeScript}}/></head>
    <body>{children}</body>
  </html>;
}
