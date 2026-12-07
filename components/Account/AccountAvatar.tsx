import {UserRound} from 'lucide-react';
import {cn} from '@/lib/classNames';

export default function AccountAvatar({username, className}: {username?: string; className?: string}) {
  // 账户接口暂未提供头像，使用用户名首字生成默认头像。
  const initial = Array.from(username?.trim() ?? '')[0];

  return <span aria-hidden="true" className={cn('grid size-8 shrink-0 place-items-center rounded-full bg-brand-selected text-sm font-semibold text-brand-accent', className)}>
    {initial ? initial.toLocaleUpperCase() : <UserRound size={16}/>}
  </span>;
}
