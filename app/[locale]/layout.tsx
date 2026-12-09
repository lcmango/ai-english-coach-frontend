import type {Metadata} from 'next';
import {hasLocale} from 'next-intl';
import {getTranslations, setRequestLocale} from 'next-intl/server';
import {cookies} from 'next/headers';
import {notFound} from 'next/navigation';
import type {ReactNode} from 'react';
import {routing} from '@/i18n/routing';
import {isThemePreference, themeStorageKey} from '@/components/layout/theme';
import {AccountSessionProvider} from '@/components/Account/AccountSession';
import {TrialQuotaProvider} from '@/components/Trial/TrialQuotaProvider';
import {SuccessToastProvider} from '@/components/ui/success-toast';
import {readInitialAccountSession} from '@/services/serverAccountSession';
import '../globals.css';

export const metadata: Metadata = {
  title: {default: 'Popcorn', template: 'Popcorn · %s'},
  // 从页眉的 /logo.png 裁掉外圈透明留白，让图案在固定大小的浏览器标签页里更容易辨认。
  icons: {icon: {url: '/popcorn-favicon.png', type: 'image/png', sizes: '64x64'}},
};

// 声明两种语言参数。会话状态随每次页面请求读取。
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
  const [initialSession, common] = await Promise.all([
    readInitialAccountSession(),
    getTranslations({locale, namespace: 'common'}),
  ]);
  // 服务端直接输出主题属性，让首屏使用已保存的配色。
  const preference = (await cookies()).get(themeStorageKey)?.value;
  return <html lang={locale === 'zh' ? 'zh-CN' : 'en'} data-theme={isThemePreference(preference) ? preference : undefined}>
    <body>
      <AccountSessionProvider initialSession={initialSession}>
        <TrialQuotaProvider>
          <SuccessToastProvider label={common('notifications')}>{children}</SuccessToastProvider>
        </TrialQuotaProvider>
      </AccountSessionProvider>
    </body>
  </html>;
}
