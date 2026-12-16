'use client';

import Link from 'next/link';
import {Globe} from 'lucide-react';
import {useLayoutEffect} from 'react';

const positionKey = 'home-language-position';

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

export default function LanguageLink({href, home, label, lang}: {
  href: string; home: boolean; label: string; lang: string;
}) {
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
    href={href} lang={lang} scroll={false} onNavigate={() => {if (home) rememberPosition(href);}}>
    <Globe size={16} aria-hidden="true" className="max-[760px]:hidden"/>
    {label}
  </Link>;
}
