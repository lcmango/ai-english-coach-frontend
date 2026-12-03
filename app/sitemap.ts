import type {MetadataRoute} from 'next';
import {languages, publicUrl, siteUrl} from '@/config/site';

// 域名配置完成后，输出双语页面及其互译关系。
export default function sitemap(): MetadataRoute.Sitemap {
  if (!publicUrl) return [];
  const alternates = Object.fromEntries(Object.entries(languages).map(([lang, path]) => [lang, new URL(path, siteUrl).href]));
  return ['/zh', '/en'].map(path => ({url: new URL(path, siteUrl).href, alternates: {languages: alternates}}));
}
