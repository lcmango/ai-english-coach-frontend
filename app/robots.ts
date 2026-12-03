import type {MetadataRoute} from 'next';
import {publicUrl, siteUrl} from '@/config/site';

// 预览站默认禁止抓取，正式部署设置 NEXT_PUBLIC_SITE_URL 后开放。
export default function robots(): MetadataRoute.Robots {
  return publicUrl
    ? {rules: {userAgent: '*', allow: '/'}, sitemap: new URL('/sitemap.xml', siteUrl).href}
    : {rules: {userAgent: '*', disallow: '/'}};
}
