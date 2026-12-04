import type {Metadata} from 'next';
import {getTranslations, setRequestLocale} from 'next-intl/server';
import HomePage from '@/components/Home/HomePage';
import {languages, publicUrl, siteUrl} from '@/config/site';

type Props = {params: Promise<{locale: string}>};

// 保持每个语言页面具备独立的标题、摘要和互译链接。
export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {locale} = await params;
  const t = await getTranslations({locale, namespace: 'home'});
  return {
    metadataBase: siteUrl,
    title: {absolute: 'Popcorn'}, description: t('description'),
    alternates: {canonical: '/' + locale, languages},
    openGraph: {type: 'website', url: '/' + locale, title: t('title'), description: t('description'), locale: locale === 'zh' ? 'zh_CN' : 'en'},
    robots: publicUrl ? undefined : {index: false, follow: false}
  };
}

// 路由层解析语言，首页布局和业务展示由 Home 模块负责。
export default async function HomeRoute({params}: Props) {
  const {locale} = await params;
  setRequestLocale(locale);
  return <HomePage locale={locale}/>;
}
