'use client';

import {useCallback, useEffect, useState} from 'react';
import {authService} from '@/services/authService';
import {ApiHttpError} from '@/services/api';
import type {AuthUser, ContactInput, InitialAccountSession} from '@/types/auth';

// checking 和 failed 分别对应首次读取或重试中，以及暂时无法确认会话。
type SessionPhase = 'checking' | 'failed' | 'ready';

// 页面首屏沿用服务端确认的会话；弹窗和手动重试仍通过 /me 查询。
export function useAuthStore(initialSession?: InitialAccountSession) {
  const [user, setUser] = useState<AuthUser | null>(initialSession?.user ?? null);
  const [phase, setPhase] = useState<SessionPhase>(initialSession?.phase ?? 'checking');
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (attempt === 0 && initialSession) return;
    let active = true;
    authService.me().then(account => {
      if (!active) return;
      setUser(account);
      setPhase('ready');
    }).catch(reason => {
      if (!active) return;
      // 401 表示访客。网络故障等其他错误应显示重试入口。
      setUser(null);
      setPhase(reason instanceof ApiHttpError && reason.status === 401 ? 'ready' : 'failed');
    });
    // 页面卸载或发起下一次查询后，丢弃旧查询结果。
    return () => {active = false;};
  }, [attempt, initialSession]);

  // 弹窗已经取得有效账户，直接同步给页头，避免成功登录后再闪回加载态。
  const acceptSession = useCallback((account: AuthUser) => {
    setUser(account);
    setPhase('ready');
  }, []);

  // 立即恢复加载界面，并让 effect 重新读取后端会话。
  const retrySession = useCallback(() => {
    setPhase('checking');
    setAttempt(value => value + 1);
  }, []);

  // 统一维护提交状态。受保护操作返回 401 时清除账户资料，
  // 其余错误继续交给界面处理，登录失败也由界面按凭据错误提示。
  async function run(action: () => Promise<void>, requiresSession = false) {
    setBusy(true);
    try {
      await action();
    } catch (reason) {
      if (requiresSession && reason instanceof ApiHttpError && reason.status === 401) setUser(null);
      throw reason;
    } finally {
      setBusy(false);
    }
  }

  return {
    user,
    phase,
    busy,
    retrySession,
    acceptSession,
    // 登录和注册成功后，直接使用响应中的账户资料更新界面。
    login: (identifier: string, password: string) => run(async () => {
      setUser(await authService.login(identifier, password));
    }),
    register: (username: string, password: string, contact: ContactInput) => run(async () => {
      setUser(await authService.register(username, password, contact));
    }),
    updateContact: (contact: ContactInput) => run(async () => {
      const saved = await authService.updateContact(contact);
      // 更新接口只返回新联系方式。同步登录别名，清除已替换的邮箱或手机号。
      setUser(current => current && {
        ...current,
        contact: saved,
        email: saved.kind === 'email' ? saved.value : undefined,
        phone: saved.kind === 'phone' ? saved.value : undefined,
      });
    }, true),
    logout: () => run(async () => {
      // 后端清除会话 Cookie 后，同步切回访客界面。
      await authService.logout();
      setUser(null);
    }, true),
  };
}
