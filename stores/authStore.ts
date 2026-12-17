'use client';

import {useCallback, useEffect, useState, useTransition} from 'react';
import {authService} from '@/services/authService';
import {ApiHttpError} from '@/services/api';
import type {AuthUser, ContactInput, InitialAccountSession, ProfileUpdate} from '@/types/auth';

// checking 和 failed 分别对应首次读取或重试中，以及暂时无法确认会话。
type SessionPhase = 'checking' | 'failed' | 'ready';

// 页面首屏沿用服务端确认的会话；弹窗和手动重试仍通过 /me 查询。
export function useAuthStore(initialSession?: InitialAccountSession) {
  const [user, setUser] = useState<AuthUser | null>(initialSession?.user ?? null);
  const [phase, setPhase] = useState<SessionPhase>(initialSession?.phase ?? 'checking');
  const [attempt, setAttempt] = useState(0);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [busy, setBusy] = useState(false);
  const [leaving, startLeaving] = useTransition();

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
    setSessionExpired(false);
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
      if (requiresSession && reason instanceof ApiHttpError && reason.status === 401) {
        setSessionExpired(true);
        setUser(null);
      }
      throw reason;
    } finally {
      setBusy(false);
    }
  }

  return {
    user,
    phase,
    // 请求结束后，等目标页就绪再允许下一次账户操作。
    busy: busy || leaving,
    sessionExpired,
    retrySession,
    acceptSession,
    // 登录响应缺少授课身份，通过 /me 确认角色后再进入课程页。
    login: (identifier: string, password: string) => run(async () => {
      await authService.login(identifier, password);
      setSessionExpired(false);
      retrySession();
    }),
    register: (username: string, password: string, contact: ContactInput) => run(async () => {
      setUser(await authService.register(username, password, contact));
      setSessionExpired(false);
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
    updateProfile: (profile: ProfileUpdate) => run(async () => {
      const saved = await authService.updateProfile(profile);
      const contact = saved.contact ?? undefined;
      // 用后端确认的资料刷新共享会话，并保留 ID 和授课身份。
      setUser(current => current && {
        ...current,
        username: saved.username,
        contact,
        email: contact?.kind === 'email' ? contact.value : undefined,
        phone: contact?.kind === 'phone' ? contact.value : undefined,
      });
    }, true),
    changePassword: (currentPassword: string, newPassword: string) => run(async () => {
      await authService.changePassword(currentPassword, newPassword);
      // 改密已撤销所有会话，清空共享账户后由账户页跳转登录。
      setUser(null);
    }, true),
    logout: (navigate?: () => void) => run(async () => {
      try {
        await authService.logout();
      } catch (reason) {
        // 401 表示会话已经失效，按退出完成处理。其他错误保留当前账户，交给界面提示重试。
        if (!(reason instanceof ApiHttpError && reason.status === 401)) throw reason;
      }
      // 需要离开当前页时，在同一次过渡中清空账户并导航。
      // 若先清空再等待调用方跳转，首页加载期间会短暂渲染原页面的访客视图。
      if (navigate) {
        startLeaving(() => {
          setUser(null);
          navigate();
        });
      } else {
        setUser(null);
      }
    }),
  };
}
