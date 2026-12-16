import {defineRouting} from 'next-intl/routing';

// 记住用户手动选择的语言偏好；名称与 next-intl 默认值一致，供服务端中间件和客户端切换共用。
export const localeCookieName = 'NEXT_LOCALE';
// Cookie 有效期 1 年，与主题偏好 Cookie（themeStorageKey）保持同一留存周期。
export const localeCookieMaxAge = 60 * 60 * 24 * 365;

// 双语页面均保留显式语言前缀；访问无前缀路径（如 /、/trial）时按
// 「NEXT_LOCALE Cookie（手动选择） -> 浏览器 Accept-Language -> defaultLocale（zh 兜底）」自动跳转。
export const routing = defineRouting({
  locales: ['zh', 'en'],
  defaultLocale: 'zh',
  localePrefix: 'always',
  localeDetection: true,
  localeCookie: {
    name: localeCookieName,
    maxAge: localeCookieMaxAge,
    sameSite: 'lax',
  },
});
