'use client';

import Link from 'next/link';
import {usePathname, useRouter, useSearchParams} from 'next/navigation';
import type {ReactNode} from 'react';
import {loginHref} from './loginRedirect';

export default function LoginLink({locale, children, className, onNavigate}: {
  locale: string; children: ReactNode; className?: string; onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const router = useRouter();
  const href = loginHref(locale, {pathname, search: search ? '?' + search : '', hash: ''});

  return <Link className={className} href={href} onNavigate={event => {
    onNavigate?.();
    // 服务端读不到锚点，且同页切换栏目可能不触发渲染。点击时以浏览器最新地址为准。
    const current = loginHref(locale, window.location);
    if (current !== href) {
      event.preventDefault();
      router.push(current);
    }
  }}>{children}</Link>;
}
