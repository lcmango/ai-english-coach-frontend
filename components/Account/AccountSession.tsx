'use client';

import {createContext, useContext, useLayoutEffect, type ReactNode} from 'react';
import {syncChatOwner} from '@/stores/lessonChat';
import {useAuthStore} from '@/stores/authStore';
import type {InitialAccountSession} from '@/types/auth';

const AccountSession = createContext<ReturnType<typeof useAuthStore> | null>(null);

// 同一页面的表单和页头共享一次会话查询，登录或退出后同步更新。
export function AccountSessionProvider({children, initialSession}: {children: ReactNode; initialSession?: InitialAccountSession}) {
  const session = useAuthStore(initialSession);
  const owner = session.user?.id;
  // 即使在其他页面退出也要清除对话。临时查询失败不等于退出登录。
  useLayoutEffect(() => {
    if (session.phase === 'ready') syncChatOwner(owner);
  }, [owner, session.phase]);
  return <AccountSession value={session}>{children}</AccountSession>;
}

export function useAccountSession() {
  const session = useContext(AccountSession);
  if (!session) throw new Error('AccountSessionProvider is required');
  return session;
}
