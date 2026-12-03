import {defineRouting} from 'next-intl/routing';

// 首页入口固定跳到中文，双语页面均保留显式语言前缀。
export const routing = defineRouting({
  locales: ['zh', 'en'], defaultLocale: 'zh', localePrefix: 'always', localeDetection: false
});
