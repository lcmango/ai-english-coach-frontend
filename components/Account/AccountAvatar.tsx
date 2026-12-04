import {UserRound} from 'lucide-react';

export default function AccountAvatar({username}: {username?: string}) {
  // 账户接口暂未提供头像，使用用户名首字生成默认头像。
  const initial = Array.from(username?.trim() ?? '')[0];

  return <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-selected text-sm font-semibold text-brand-accent">
    {initial ? initial.toLocaleUpperCase() : <UserRound size={16}/>}
  </span>;
}
