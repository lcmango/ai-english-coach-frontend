'use client';

import AccountAvatar from './AccountAvatar';
import Image from 'next/image';
import {LogOut} from 'lucide-react';
import {Tabs} from 'radix-ui';
import {useRouter, useSearchParams} from 'next/navigation';
import {loginDestination, loginHref} from './loginRedirect';
import {type FormEvent, useCallback, useEffect, useId, useState} from 'react';
import {ApiHttpError} from '@/services/api';
import type {AccountMessages} from '@/i18n/messages';
import {AccountSessionProvider, useAccountSession} from './AccountSession';
import type {AuthUser, ContactInput, ProfileUpdate} from '@/types/auth';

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
function ContactFields({copy, initial, required = true}: {
  copy: AccountMessages;
  initial?: ContactInput;
  required?: boolean;
}) {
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
        autoComplete={kind === 'phone' ? 'tel' : 'email'} maxLength={kind === 'phone' ? 24 : 254} required={required}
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
  const {user, phase, busy, sessionExpired, retrySession, login, register, updateProfile, changePassword, logout} = useAccountSession();
  // 表单模式和提示文案只影响当前界面的呈现。
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [feedbackArea, setFeedbackArea] = useState<'auth' | 'profile' | 'password' | 'logout'>('auth');
  const [profileRevision, setProfileRevision] = useState(0);
  const id = useId();
  const redirect = useSearchParams().get('redirect');
  // 独立登录或注册成功后返回来源页，直接访问登录页则回当前语言首页。
  // 试听弹窗没有独立页面标识，登录后通过回调继续处理当前预约。
  const signedInOnLoginPage = page === 'login' && Boolean(user);
  const signedOutOnAccountPage = page === 'account' && !user;
  const redirecting = signedInOnLoginPage || signedOutOnAccountPage;

  // 等待会话确认，避免角色查询尚未完成就离开登录页。
  useEffect(() => {
    if (phase !== 'ready') return;
    if (signedInOnLoginPage) router.replace(loginDestination(locale, redirect));
    else if (signedOutOnAccountPage) router.replace(loginHref(locale, window.location));
    else if (user) onAuthenticated?.(user);
  }, [locale, redirect, signedInOnLoginPage, signedOutOnAccountPage, onAuthenticated, phase, router, user]);

  // 同一个 401 在登录和已登录操作中代表不同情形，由界面选择相应文案。
  async function act(action: () => Promise<void>, area: typeof feedbackArea = 'auth') {
    setFeedbackArea(area);
    setError('');
    setNotice('');
    try {
      await action();
    } catch (reason) {
      const status = reason instanceof ApiHttpError ? reason.status : 0;
      const messages: Record<number, string> = {401: area === 'auth' && mode === 'login' ? copy.badLogin : copy.signedOut,
        403: copy.forbidden, 409: copy.conflict, 422: copy.invalid, 429: copy.limited};
      if (area === 'password') {
        messages[400] = copy.passwordRejected;
        messages[409] = copy.passwordMissing;
      }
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
    });
  }

  function submitProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || busy) return;

    const form = new FormData(event.currentTarget);
    const username = String(form.get('username') ?? '');
    const contact = contactFrom(form);
    const profile: ProfileUpdate = {};
    // 按原始字符串比较用户名，保留大小写，只发送实际改动。
    if (username !== (user.username ?? '')) profile.username = username;
    if (contact.value && (contact.kind !== user.contact?.kind || contact.value !== user.contact.value)) {
      profile.contact = contact;
    }

    void act(async () => {
      if (!contact.value && (user.contact || form.get('contactValue'))) {
        setError(copy.invalid);
        return;
      }
      if (profile.username === undefined && profile.contact === undefined) {
        setNotice(copy.noProfileChanges);
        return;
      }
      await updateProfile(profile);
      // 重建非受控字段，显示后端保存的值，包括可能规范化后的联系方式。
      setProfileRevision(revision => revision + 1);
      setNotice(copy.saved);
    }, 'profile');
  }

  function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const form = new FormData(event.currentTarget);
    const currentPassword = String(form.get('currentPassword') ?? '');
    const newPassword = String(form.get('newPassword') ?? '');
    void act(async () => {
      // 按 Unicode 字符计数，避免把一个代理对算成两个字符。确认值只在前端使用。
      const length = Array.from(newPassword).length;
      if (length < 12 || length > 128) {
        setError(copy.passwordLength);
        return;
      }
      if (newPassword !== form.get('confirmPassword')) {
        setError(copy.passwordMismatch);
        return;
      }
      await changePassword(currentPassword, newPassword);
    }, 'password');
  }

  const feedback = <>
    {error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">{error}</p>}
    {notice && <p className="text-sm text-brand-accent" role="status">{notice}</p>}
  </>;

  if (redirecting || phase !== 'ready' || (onAuthenticated && user)) {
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
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 items-center gap-3">
          <AccountAvatar username={user.username} className="size-12 text-base"/>
          <h1 id={id + '-title'} className="text-2xl font-semibold tracking-tight sm:text-3xl">{copy.settings}</h1>
        </div>
        <Button type="button" variant="ghost" className="h-11 text-muted-foreground" disabled={busy}
          onClick={() => void act(logout, 'logout')}><LogOut aria-hidden="true"/>{copy.logout}</Button>
      </header>
      {feedbackArea === 'logout' && <div className="mt-3">{feedback}</div>}
      {/* 标签切换时保留资料草稿。密码页离开后卸载，返回时需重新输入。 */}
      <Tabs.Root defaultValue="profile" activationMode="manual" className="mt-6 min-w-0">
        {/* 导航和表单使用同一列，选中标签用底色区分，表单分组用间距区分。 */}
        <Tabs.List aria-label={copy.settings} className="mb-7 flex flex-wrap gap-2">
          {(['profile', 'security'] as const).map(tab =>
            <Tabs.Trigger key={tab} value={tab}
              className="min-h-11 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground data-[state=active]:bg-brand-selected data-[state=active]:text-brand-accent">
              {copy[tab]}
            </Tabs.Trigger>)}
        </Tabs.List>
        <Tabs.Content value="profile" forceMount className="data-[state=inactive]:hidden">
          <form key={user.id + ':' + profileRevision} onSubmit={submitProfile}>
            <fieldset disabled={busy} className="grid gap-5">
              <div className="grid gap-2">
                <Label htmlFor={id + '-username'}>{copy.username}</Label>
                <Input id={id + '-username'} className="h-11" name="username" autoComplete="username"
                  autoCapitalize="none" spellCheck={false} required={Boolean(user.username)} defaultValue={user.username}/>
              </div>
              <ContactFields initial={user.contact} required={Boolean(user.contact)} copy={copy}/>
              {feedbackArea === 'profile' && feedback}
              <Button type="submit" className="h-11 w-fit">{busy && feedbackArea === 'profile' ? copy.busy : copy.save}</Button>
            </fieldset>
          </form>
        </Tabs.Content>
        <Tabs.Content value="security">
          <header className="mb-5 grid gap-1.5">
            <h2 className="text-base font-semibold">{copy.changePassword}</h2>
            <p className="text-sm text-muted-foreground">{copy.passwordSessionHint}</p>
          </header>
          <form onSubmit={submitPassword}>
            <fieldset disabled={busy} className="grid gap-4">
              {(['currentPassword', 'newPassword', 'confirmPassword'] as const).map(field => <div className="grid gap-2" key={field}>
                <Label htmlFor={id + '-' + field}>{copy[field]}</Label>
                <Input id={id + '-' + field} className="h-11" name={field} type="password" required
                  autoComplete={field === 'currentPassword' ? 'current-password' : 'new-password'}
                  aria-describedby={field === 'newPassword' ? id + '-password-length' : undefined}/>
                {field === 'newPassword' && <p id={id + '-password-length'} className="text-sm text-muted-foreground">
                  {copy.passwordLength}
                </p>}
              </div>)}
              {feedbackArea === 'password' && feedback}
              <Button type="submit" className="mt-1 h-11 w-fit">
                {busy && feedbackArea === 'password' ? copy.busy : copy.changePassword}
              </Button>
            </fieldset>
          </form>
        </Tabs.Content>
      </Tabs.Root>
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
        {page === 'login' && sessionExpired && !error && <p className="text-sm text-muted-foreground" role="status">{copy.signedOut}</p>}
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
