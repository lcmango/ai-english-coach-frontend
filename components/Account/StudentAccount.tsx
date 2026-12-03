'use client';

import Link from 'next/link';
import {type FormEvent, useEffect, useState} from 'react';
import {ApiHttpError} from '@/services/api';
import type {AccountMessages} from '@/i18n/messages';
import {useAuthStore} from '@/stores/authStore';
import type {ContactInput} from '@/types/auth';

const field = 'mt-1 w-full rounded-xl border border-[#c9ded0] bg-white dark:border-emerald-800 dark:bg-emerald-950 px-3 py-2.5 text-base focus-visible:outline-[#16704c]';
const primary = 'rounded-full bg-[#176846] px-5 py-2.5 font-semibold text-white hover:bg-[#104b32] disabled:opacity-60';
const secondary = 'rounded-full border border-[#bdd6c6] px-4 py-2 font-medium hover:bg-[#edf5ed] dark:border-emerald-800 dark:hover:bg-emerald-950 disabled:opacity-60';

// 两种表单使用相同字段名，在提交时读取并去掉联系方式两端的空白。
function contactFrom(form: FormData): ContactInput {
  return {kind: form.get('contactKind') === 'phone' ? 'phone' : 'email', value: String(form.get('contactValue') ?? '').trim()};
}

// 联系方式类型决定输入控件、自动填充提示和长度限制。
function ContactFields({copy, initial}: {copy: AccountMessages; initial?: ContactInput}) {
  const [kind, setKind] = useState<ContactInput['kind']>(initial?.kind ?? 'email');
  return <fieldset className="grid gap-2">
    <legend className="mb-2 font-medium">{copy.contact}</legend>
    {/* 自定义选项按钮负责切换字段，隐藏字段保留原有 FormData 接口。 */}
    <input type="hidden" name="contactKind" value={kind}/>
    <div className="flex flex-wrap gap-2" role="group" aria-label={copy.contact}>
      {(['email', 'phone'] as const).map(option => <button type="button" key={option}
        aria-pressed={kind === option} className={secondary + ' aria-pressed:border-emerald-700 aria-pressed:bg-emerald-100 dark:aria-pressed:border-emerald-400 dark:aria-pressed:bg-emerald-900'}
        onClick={() => setKind(option)}>{copy[option]}</button>)}
    </div>
    <label className="block text-sm font-medium">{kind === 'phone' ? copy.phone : copy.email}
      <input key={kind} className={field} type={kind === 'phone' ? 'tel' : 'email'} name="contactValue"
        autoComplete={kind === 'phone' ? 'tel' : 'email'} maxLength={kind === 'phone' ? 24 : 254} required
        defaultValue={kind === initial?.kind ? initial.value : ''}/>
    </label>
    <p className="text-sm text-[#4e6b60] dark:text-emerald-100/75">{copy.contactHint}</p>
  </fieldset>;
}

export default function StudentAccount({copy, locale, onAuthenticated}: {
  copy: AccountMessages; locale: string; onAuthenticated?: () => void;
}) {
  const {user, phase, busy, retrySession, login, register, updateContact, logout} = useAuthStore();
  // 表单模式和提示文案只影响当前界面的呈现。
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // 嵌入预约时，已有会话、密码登录和新注册都回到预约流程。
  useEffect(() => {
    if (phase === 'ready' && user) onAuthenticated?.();
  }, [onAuthenticated, phase, user]);

  // 同一个 401 在登录和已登录操作中代表不同情形，由界面选择相应文案。
  async function act(action: () => Promise<void>, loginAttempt = false) {
    setError('');
    setNotice('');
    try {
      await action();
    } catch (reason) {
      const status = reason instanceof ApiHttpError ? reason.status : 0;
      const messages: Record<number, string> = {401: loginAttempt ? copy.badLogin : copy.signedOut,
        403: copy.forbidden, 409: copy.conflict, 422: copy.invalid, 429: copy.limited};
      setError(messages[status] ?? copy.unavailable);
    }
  }

  function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get('password') ?? '');
    // 密码按用户原样提交，无需由组件存入 React 状态或浏览器存储。
    void act(async () => {
      if (mode === 'register') {
        await register(String(form.get('username') ?? ''), password, contactFrom(form));
      } else {
        await login(String(form.get('identifier') ?? ''), password);
      }
    }, mode === 'login');
  }

  function submitContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const contact = contactFrom(new FormData(event.currentTarget));
    void act(async () => {
      await updateContact(contact);
      setNotice(copy.saved);
    });
  }

  return <section className={onAuthenticated ? 'rounded-2xl border border-emerald-200 p-4 dark:border-emerald-800' :
    'mt-7 rounded-3xl border border-[#d9e8dc] bg-white p-5 shadow-sm sm:p-8 dark:border-emerald-900 dark:bg-[#102a24]'}>
    {/* 会话确认后才显示账户表单，避免刷新时先看到登录入口。 */}
    {(phase === 'checking' || (onAuthenticated && user)) && <p role="status">{copy.loading}</p>}
    {phase === 'failed' && <div className="grid gap-4">
      <p role="alert">{copy.unavailable}</p>
      <button type="button" className={secondary} onClick={retrySession}>{copy.retry}</button>
    </div>}
    {phase === 'ready' && !(onAuthenticated && user) && (user ? <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold">{user.username ?? user.email ?? user.phone ?? copy.entry}</h2>
        <button type="button" className={secondary} disabled={busy} onClick={() => void act(async () => {
          await logout();
          setMode('login');
        })}>{copy.logout}</button>
      </div>
      {user.contact && <p className="mt-2 break-all text-sm text-[#4e6b60] dark:text-emerald-100/75">
        {user.contact.value} · {user.contact.verified ? copy.verified : copy.unverified}
      </p>}
      <form className="mt-5" onSubmit={submitContact}>
        <fieldset disabled={busy} className="grid gap-4">
          <ContactFields key={user.contact?.kind + ':' + user.contact?.value} initial={user.contact} copy={copy}/>
          <button className={primary} type="submit">{busy ? copy.busy : copy.save}</button>
        </fieldset>
      </form>
      <Link className="mt-5 inline-block font-medium text-[#176846] dark:text-emerald-300 hover:underline" href={'/' + locale + '/trial'}>{copy.trial}</Link>
    </> : <>
      <div className="mb-5 flex flex-wrap gap-2">
        {(['login', 'register'] as const).map(item => <button key={item} type="button" aria-pressed={item === mode}
          disabled={busy} className={item === mode ? primary : secondary}
          onClick={() => {setMode(item); setError('');}}>{copy[item]}</button>)}
      </div>
      <form key={mode} onSubmit={submitAuth}>
        <fieldset disabled={busy} className="grid gap-4">
          <label className="block text-sm font-medium">{mode === 'register' ? copy.username : copy.identifier}
            <input className={field} name={mode === 'register' ? 'username' : 'identifier'}
              autoComplete="username" autoCapitalize="none" required maxLength={mode === 'register' ? 32 : 254}
              minLength={mode === 'register' ? 3 : undefined}/>
          </label>
          <label className="block text-sm font-medium">{copy.password}
            <input className={field} name="password" type="password" required maxLength={128}
              minLength={mode === 'register' ? 12 : undefined}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}/>
          </label>
          {mode === 'register' && <><p className="-mt-2 text-sm text-[#4e6b60] dark:text-emerald-100/75">{copy.passwordHint}</p>
            <ContactFields copy={copy}/></>}
          <button type="submit" className={primary}>{busy ? copy.busy : copy[mode]}</button>
        </fieldset>
      </form>
    </>)}
    {error && <p className="mt-4 text-sm text-red-800 dark:text-red-300" role="alert">{error}</p>}
    {notice && <p className="mt-4 text-sm text-[#176846] dark:text-emerald-300" role="status">{notice}</p>}
  </section>;
}
