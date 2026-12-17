'use client';

import {useState} from 'react';
import Link from 'next/link';
import LoginLink from '@/components/Account/LoginLink';
import {useRouter} from 'next/navigation';
import {BookOpen, CalendarDays, ChevronDown, LogOut, Settings2} from 'lucide-react';
import {DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger} from '@/components/ui/dropdown-menu';
import {useAccountSession} from './AccountSession';
import type {AccountMessages} from '@/i18n/messages';
import AccountAvatar from './AccountAvatar';

export default function HeaderAccount({href, copy, locale, loginCurrent, current, signOutHref, libraryHref, libraryLabel, libraryCurrent,
  bookingsLabel, tutorBookingsLabel, bookingsHref, bookingsCurrent}: {
  href: string;
  copy: AccountMessages;
  locale: string;
  loginCurrent: boolean;
  current: boolean;
  signOutHref?: string;
  libraryHref: string;
  libraryLabel: string;
  libraryCurrent: boolean;
  bookingsLabel: string;
  tutorBookingsLabel: string;
  bookingsHref: string;
  bookingsCurrent: boolean;
}) {
  const router = useRouter();
  const {user, phase, busy, logout} = useAccountSession();
  const [error, setError] = useState(false);

  const loginClass = 'inline-flex min-h-9 items-center whitespace-nowrap rounded-lg border px-3 text-sm font-semibold max-[760px]:text-xs';

  // 占位用本地化按钮文字撑出相同宽度，刷新时提供反馈并减少页头位移。
  if (phase === 'checking') return loginCurrent ? null : <span role="status"
    className={loginClass + ' relative border-transparent bg-brand-soft motion-safe:animate-pulse'}>
    <span aria-hidden="true" className="invisible">{copy.login}</span>
    <span className="sr-only">{copy.loading}</span>
  </span>;

  // 登录页和账户设置使用各自的链接，预约流程内仍使用原地登录。
  if (!user) {
    if (loginCurrent) return null;
    const className = loginClass + ' border-brand-line text-brand-accent hover:bg-brand-soft';
    if (phase === 'failed') return <Link href={href} className={className}>{copy.entry}</Link>;
    return <LoginLink locale={locale} className={className}>{copy.login}</LoginLink>;
  }

  // 旧账户可能缺少用户名，页头不公开展示邮箱或手机号。
  const username = user.username?.trim() || copy.entry;

  async function signOut() {
    setError(false);
    try {
      await logout();
      // 退出时离开可能展示私人预约的页面。
      if (signOutHref) router.replace(signOutHref);
    } catch {
      setError(true);
    }
  }

  return <DropdownMenu onOpenChange={open => {if (open) setError(false);}}>
    <DropdownMenuTrigger className="flex min-w-0 items-center gap-2 rounded-lg py-1 pl-1 pr-2 hover:bg-brand-soft hover:text-brand-accent focus:outline-none">
      <AccountAvatar username={user.username}/>
      <span className="max-w-28 truncate text-sm max-[420px]:sr-only max-[720.01px]:max-w-[76px] max-[720.01px]:text-xs">{username}</span>
      <ChevronDown size={15} aria-hidden="true" className="shrink-0"/>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" sideOffset={8} className="min-w-36 rounded-xl border-border p-1.5">
      <DropdownMenuItem asChild className="cursor-pointer px-3 py-2">
        <Link href={href} aria-current={current ? 'page' : undefined}><Settings2 aria-hidden="true"/>{copy.myAccount}</Link>
      </DropdownMenuItem>
      <DropdownMenuItem asChild className="cursor-pointer px-3 py-2">
        <Link href={libraryHref} aria-current={libraryCurrent ? 'page' : undefined}><BookOpen aria-hidden="true"/>{libraryLabel}</Link>
      </DropdownMenuItem>
      <DropdownMenuItem asChild className="cursor-pointer px-3 py-2">
        <Link href={bookingsHref} aria-current={bookingsCurrent ? 'page' : undefined}><CalendarDays aria-hidden="true"/>{user.is_tutor ? tutorBookingsLabel : bookingsLabel}</Link>
      </DropdownMenuItem>
      {/* 退出请求期间保留菜单，失败提示放在操作旁边。 */}
      <DropdownMenuItem disabled={busy} className="cursor-pointer px-3 py-2" onSelect={event => {
        event.preventDefault();
        void signOut();
      }}>
        <LogOut aria-hidden="true"/>{busy ? copy.busy : copy.logout}
      </DropdownMenuItem>
      {error && <p role="alert" className="px-3 py-2 text-xs text-destructive">{copy.unavailable}</p>}
    </DropdownMenuContent>
  </DropdownMenu>;
}
