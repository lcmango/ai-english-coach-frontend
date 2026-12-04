'use client';

import AccountAvatar from './AccountAvatar';
import Image from 'next/image';
import {LogOut} from 'lucide-react';
import {useRouter} from 'next/navigation';
import {type FormEvent, useCallback, useEffect, useId, useState} from 'react';
import {ApiHttpError} from '@/services/api';
import type {AccountMessages} from '@/i18n/messages';
import {AccountSessionProvider, useAccountSession} from './AccountSession';
import type {AuthUser, ContactInput} from '@/types/auth';

import {Button} from '@/components/ui/button';
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from '@/components/ui/card';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';

// 独立登录与加载占位共用卡片尺寸及对齐方式，避免会话返回后布局跳动。
const signInCard = 'mx-auto my-auto w-full max-w-[420px] gap-6 rounded-3xl border-0 py-6 [box-shadow:0_12px_36px_var(--brand-shadow)] sm:py-8';

// 两种表单使用相同字段名，在提交时读取并去掉联系方式两端的空白。
function contactFrom(form: FormData): ContactInput {
  return {kind: form.get('contactKind') === 'phone' ? 'phone' : 'email', value: String(form.get('contactValue') ?? '').trim()};
}

// 联系方式类型决定输入控件、自动填充提示和长度限制。
function ContactFields({copy, initial}: {copy: AccountMessages; initial?: ContactInput}) {
  const [kind, setKind] = useState<ContactInput['kind']>(initial?.kind ?? 'email');
  const id = useId();

  return <fieldset className="grid gap-3">
    <legend className="mb-2 text-sm font-semibold">{copy.contact}</legend>
    {/* 两种联系方式共用现有 FormData 字段，切换时重建对应输入框。 */}
    <input type="hidden" name="contactKind" value={kind}/>
    <div className="flex w-fit gap-1 rounded-lg bg-muted p-1" role="group" aria-label={copy.contact}>
      {(['email', 'phone'] as const).map(option => <Button type="button" key={option} size="sm"
        variant="ghost" aria-pressed={kind === option}
        className="aria-pressed:bg-brand-panel aria-pressed:text-brand-accent aria-pressed:shadow-sm"
        onClick={() => setKind(option)}>{copy[option]}</Button>)}
    </div>
    <div className="grid gap-2">
      <Label htmlFor={id}>{copy[kind]}</Label>
      <Input key={kind} id={id} type={kind === 'phone' ? 'tel' : 'email'} name="contactValue"
        className="h-11" aria-describedby={id + '-hint'}
        autoComplete={kind === 'phone' ? 'tel' : 'email'} maxLength={kind === 'phone' ? 24 : 254} required
        defaultValue={kind === initial?.kind ? initial.value : ''}/>
      <p id={id + '-hint'} className="text-sm text-muted-foreground">{copy.contactHint}</p>
    </div>
  </fieldset>;
}

type Props = {copy: AccountMessages; locale: string} & (
  {page: 'login' | 'account'; onAuthenticated?: never} |
  {page?: never; onAuthenticated: (user: AuthUser) => void}
);

export default function StudentAccount(props: Props) {
  // 弹窗独立查询当前会话，处理访客登录和会话过期两种情况。
  if (props.onAuthenticated) {
    return <EmbeddedAccount {...props} onAuthenticated={props.onAuthenticated}/>;
  }
  return <AccountForm {...props}/>;
}

function EmbeddedAccount(props: Extract<Props, {onAuthenticated: (user: AuthUser) => void}>) {
  const {acceptSession} = useAccountSession();
  const {onAuthenticated} = props;
  const continueTrial = useCallback((user: AuthUser) => {
    // 将弹窗确认的账户交给共享会话，再继续预约或打开列表。
    acceptSession(user);
    onAuthenticated(user);
  }, [onAuthenticated, acceptSession]);

  return <AccountSessionProvider><AccountForm {...props} onAuthenticated={continueTrial}/></AccountSessionProvider>;
}

function AccountForm({copy, locale, page, onAuthenticated}: Props) {
  const router = useRouter();
  const {user, phase, busy, retrySession, login, register, updateContact, logout} = useAccountSession();
  // 表单模式和提示文案只影响当前界面的呈现。
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const id = useId();
  const homeHref = '/' + locale;
  const destination = page === 'login' && user ? homeHref : page === 'account' && !user ? homeHref + '/login' : null;

  // 独立登录成功后回到当前语言的首页。预约弹窗成功登录后交回原流程。
  useEffect(() => {
    if (phase !== 'ready') return;
    if (destination) router.replace(destination);
    else if (user) onAuthenticated?.(user);
  }, [destination, onAuthenticated, phase, router, user]);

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

  const feedback = <>
    {error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">{error}</p>}
    {notice && <p className="text-sm text-brand-accent" role="status">{notice}</p>}
  </>;

  if (destination || phase !== 'ready' || (onAuthenticated && user)) {
    const sessionFeedback = phase === 'failed' ? <>
      <p role="alert">{copy.unavailable}</p>
      <Button className="w-fit" variant="outline" onClick={retrySession}>{copy.retry}</Button>
    </> : <p role="status" className="text-muted-foreground">{copy.loading}</p>;

    if (onAuthenticated) return <div className="grid gap-3 text-sm">{sessionFeedback}</div>;
    return <Card className={signInCard}>
      <CardHeader className="gap-2 sm:px-8">
        <Image src="/logo.png" width={48} height={48} alt="" className="mb-1 size-12 object-contain"/>
        {phase === 'failed' ? <CardTitle className="text-2xl tracking-tight sm:text-3xl">
          <h1>{page === 'account' ? copy.title : copy.login}</h1>
        </CardTitle> : <div aria-hidden="true" className="grid gap-2">
          <div className="h-6 w-20 rounded bg-muted sm:h-[30px]"/>
          <div className="h-5 w-2/3 rounded bg-muted"/>
        </div>}
      </CardHeader>
      <CardContent className="sm:px-8">
        {phase === 'failed' ? <div className="grid gap-3 text-sm">{sessionFeedback}</div> : <>
          <div className="sr-only">{sessionFeedback}</div>
          <div aria-hidden="true" className="grid gap-5 motion-safe:animate-pulse">
            <div className="grid gap-2"><div className="h-4 w-32 rounded bg-muted"/><div className="h-11 rounded-lg bg-muted"/></div>
            <div className="grid gap-2"><div className="h-4 w-14 rounded bg-muted"/><div className="h-11 rounded-lg bg-muted"/></div>
            <div className="h-11 rounded-lg bg-muted"/>
            <div className="mx-auto h-5 w-36 rounded bg-muted"/>
          </div>
        </>}
      </CardContent>
    </Card>;
  }

  if (user) {
    return <section className="mx-auto w-full max-w-xl text-foreground" aria-labelledby={id + '-title'}>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 id={id + '-title'} className="text-[clamp(1.5rem,4vw,1.875rem)] font-semibold tracking-tight">{copy.title}</h1>
        <Button type="button" variant="ghost" className="text-brand-muted hover:text-brand-accent" disabled={busy}
          onClick={() => void act(logout)}><LogOut size={16} aria-hidden="true"/>{copy.logout}</Button>
      </header>
      {/* 用一块浅底设置区承载身份和表单，以留白组织层次。 */}
      <div className="grid gap-6 rounded-3xl bg-brand-panel p-5 [box-shadow:0_12px_36px_var(--brand-shadow)] sm:gap-8 sm:p-8">
        <div className="flex min-w-0 items-center gap-3 [&>span]:size-11">
          <AccountAvatar username={user.username}/>
          <p className="min-w-0 wrap-anywhere text-lg font-semibold">{user.username?.trim() || copy.entry}</p>
        </div>
        <form onSubmit={submitContact}>
          <fieldset disabled={busy} className="grid gap-4">
            <ContactFields key={user.contact?.kind + ':' + user.contact?.value} initial={user.contact} copy={copy}/>
            {/* 保存只更新联系方式；验证状态始终读后端，并且描述的是已保存的值。 */}
            {user.contact && <p className="text-sm text-brand-muted">
              {user.contact.verified ? copy.verified : copy.unverified}
            </p>}
            <Button type="submit" className="mt-1 w-fit rounded-full">{busy ? copy.busy : copy.save}</Button>
          </fieldset>
        </form>
        {feedback}
      </div>
    </section>;
  }

  const isRegister = mode === 'register';

  const fields = <>
    <form key={mode} onSubmit={submitAuth}>
      <fieldset disabled={busy} className={onAuthenticated ? "grid gap-4" : "grid gap-5"}>
        <div className="grid gap-2">
          <Label htmlFor={id + '-identity'}>{isRegister ? copy.username : copy.identifier}</Label>
          <Input id={id + '-identity'} className="h-11" name={isRegister ? 'username' : 'identifier'}
            autoComplete="username" autoCapitalize="none" required maxLength={isRegister ? 32 : 254}
            minLength={isRegister ? 3 : undefined}/>
        </div>
        <div className="grid gap-2">
          <Label htmlFor={id + '-password'}>{copy.password}</Label>
          <Input id={id + '-password'} className="h-11" name="password" type="password" required maxLength={128}
            minLength={isRegister ? 12 : undefined} aria-describedby={isRegister ? id + '-password-hint' : undefined}
            autoComplete={isRegister ? 'new-password' : 'current-password'}/>
          {isRegister && <p id={id + '-password-hint'} className="text-sm text-muted-foreground">{copy.passwordHint}</p>}
        </div>
        {isRegister && <ContactFields copy={copy}/>}
        {feedback}
        <Button type="submit" className="h-11 w-full">{busy ? copy.busy : copy[mode]}</Button>
      </fieldset>
    </form>
    <div className="mt-4 flex flex-wrap items-center justify-center text-sm text-muted-foreground">
      {isRegister ? copy.alreadyRegistered : copy.noAccount}
      <Button type="button" variant="link" disabled={busy} className="h-auto px-2 py-1 text-brand-accent"
        onClick={() => {setMode(isRegister ? 'login' : 'register'); setError('');}}>
        {isRegister ? copy.login : copy.register}
      </Button>
    </div>
  </>;

  // 弹窗已提供背景、圆角和内边距，直接排列表单以免再套一层卡片。
  if (onAuthenticated) return <div className="account-form">
    {isRegister && <h3 className="mb-3 text-base font-semibold">{copy.register}</h3>}
    {fields}
  </div>;

  return <Card className={signInCard}>
    <CardHeader className="gap-2 sm:px-8">
      <Image src="/logo.png" width={48} height={48} alt="" className="mb-1 size-12 object-contain"/>
      <CardTitle className="text-2xl tracking-tight sm:text-3xl"><h1>{copy[mode]}</h1></CardTitle>
      <CardDescription>{copy.subtitle}</CardDescription>
    </CardHeader>
    <CardContent className="sm:px-8">{fields}</CardContent>
  </Card>;
}
