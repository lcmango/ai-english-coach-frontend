'use client';

import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Globe} from 'lucide-react';
import {useLayoutEffect} from 'react';
import {localeCookieMaxAge, localeCookieName} from '@/i18n/routing';

const positionKey = 'home-language-position';

// 通过 <Link> 客户端切换语言时不会触发完整 document 请求，next-intl 服务端不会主动写 Cookie；
// 因此在前端同步写入 NEXT_LOCALE，保证用户手动切换后再次访问根路径 / 时优先记住本次选择。
function saveLocaleCookie(locale: string) {
  try {
    const secure = location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${localeCookieName}=${locale}; Path=/; Max-Age=${localeCookieMaxAge}; SameSite=Lax${secure}`;
  } catch {
    // 浏览器禁用 Cookie 时不影响本次页面切换。
  }
}

// 两种语言的标题、段落高度不同，优先保留当前栏目相对视口的位置。
function rememberPosition(destination: string) {
  const section = ['teachers', 'materials'].map(id => document.getElementById(id))
    .find(node => node && node.getBoundingClientRect().top <= window.innerHeight / 2);
  try {
    sessionStorage.setItem(positionKey, JSON.stringify({
      destination, section: section?.id, top: section?.getBoundingClientRect().top, y: window.scrollY,
    }));
  } catch {
    // 存储受限时仍由 Link 保持当前滚动位置。
  }
}

export default function LanguageLink({href, home, label, lang, locale}: {
  href: string; home: boolean; label: string; lang: string; locale: string;
}) {
  // 两个顾问只保留自己页面的会话编号。
  const params = useSearchParams();
  const chat = params.get('chat');
  const trial = href.endsWith('/trial') && params.get('sessionId');
  const redirect = params.get('redirect');
  const destination = href.endsWith('/login') && redirect
    ? href + '?redirect=' + encodeURIComponent(redirect)
    : home && chat ? href + '?chat=' + encodeURIComponent(chat) + '#materials'
    : trial ? href + '?sessionId=' + encodeURIComponent(trial) : href;

  useLayoutEffect(() => {
    if (!home) return;
    try {
      const saved = JSON.parse(sessionStorage.getItem(positionKey) ?? 'null');
      sessionStorage.removeItem(positionKey);
      if (saved?.destination !== location.pathname) return;
      const section = saved.section && document.getElementById(saved.section);
      const top = section ? window.scrollY + section.getBoundingClientRect().top - saved.top : saved.y;
      window.scrollTo({top, behavior: 'instant'});
    } catch {
      // 不影响首次访问或普通导航。
    }
  }, [home, href]);

  return <Link className="inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-md px-2 text-sm text-brand-accent hover:bg-brand-soft max-[760px]:text-xs max-[365px]:px-1"
    href={destination} lang={lang} scroll={false} onNavigate={() => {
      saveLocaleCookie(locale);
      if (home) rememberPosition(href);
    }}>
    <Globe size={16} aria-hidden="true" className="max-[760px]:hidden"/>
    {label}
  </Link>;
}
