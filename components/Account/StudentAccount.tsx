'use client';

import AccountAvatar from './AccountAvatar';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {type FormEvent, useCallback, useEffect, useId, useState} from 'react';
import {ApiHttpError} from '@/services/api';
import type {AccountMessages} from '@/i18n/messages';
import {AccountSessionProvider, useAccountSession} from './AccountSession';
import type {ContactInput} from '@/types/auth';

import {Button} from '@/components/ui/button';
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from '@/components/ui/card';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';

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
        variant={kind === option ? 'outline' : 'ghost'} aria-pressed={kind === option}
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

type Props = {copy: AccountMessages; locale: string; onAuthenticated?: () => void};

export default function StudentAccount(props: Props) {
  // 试听已收到 401 才挂载表单，独立查询当前会话，避免使用早先缓存的登录状态。
  if (props.onAuthenticated) {
    return <EmbeddedAccount {...props} onAuthenticated={props.onAuthenticated}/>;
  }
  return <AccountForm {...props}/>;
}

function EmbeddedAccount(props: Props & {onAuthenticated: () => void}) {
  const {retrySession} = useAccountSession();
  const {onAuthenticated} = props;
  const continueTrial = useCallback(() => {
    // 表单用独立会话确认登录，再刷新页头并回到原预约步骤。
    retrySession();
    onAuthenticated();
  }, [onAuthenticated, retrySession]);

  return <AccountSessionProvider><AccountForm {...props} onAuthenticated={continueTrial}/></AccountSessionProvider>;
}

function AccountForm({copy, locale, onAuthenticated}: Props) {
  const router = useRouter();
  const {user, phase, busy, retrySession, login, register, updateContact, logout} = useAccountSession();
  // 表单模式和提示文案只影响当前界面的呈现。
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [returningHome, setReturningHome] = useState(false);
  const id = useId();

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

      // 独立表单提交成功后回到当前语言的首页，试听内嵌表单继续走预约回调。
      if (!onAuthenticated) {
        setReturningHome(true);
        router.replace('/' + locale);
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

  const theme = onAuthenticated ? 'account-ui account-form' : '';
  const feedback = <>
    {error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">{error}</p>}
    {notice && <p className="text-sm text-primary" role="status">{notice}</p>}
  </>;

  // 独立入口展示完整页面，试听内嵌表单沿用外层预约标题。
  if (returningHome || phase !== 'ready' || (onAuthenticated && user)) {
    return <Card className={theme + " rounded-2xl border-border shadow-none"}>
      <CardContent className="grid gap-3 text-sm">
        {phase === 'failed' ? <>
          <p role="alert">{copy.unavailable}</p>
          <Button className="w-fit" variant="outline" onClick={retrySession}>{copy.retry}</Button>
        </> : <p role="status" className="text-muted-foreground">{copy.loading}</p>}
      </CardContent>
    </Card>;
  }

  if (user) {
    return <section className="mx-auto grid w-full max-w-2xl gap-6 text-foreground" aria-labelledby={id + '-title'}>
      <h1 id={id + '-title'} className="text-3xl font-semibold tracking-tight">{copy.title}</h1>
      <Card className="rounded-2xl border-border py-5 shadow-none">
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <AccountAvatar username={user.username}/>
            <h2 className="min-w-0 break-all text-lg font-semibold">{user.username?.trim() || copy.entry}</h2>
          </div>
          <Button type="button" variant="outline" disabled={busy} onClick={() => void act(async () => {
            await logout();
            setMode('login');
          })}>{copy.logout}</Button>
        </CardContent>
      </Card>
      <Card className="rounded-2xl border-border shadow-none">
        <CardContent className="grid gap-5">
          {user.contact && <p className="break-all text-sm text-muted-foreground">
            {user.contact.verified ? copy.verified : copy.unverified}
          </p>}
          <form onSubmit={submitContact}>
            <fieldset disabled={busy} className="grid gap-5">
              <ContactFields key={user.contact?.kind + ':' + user.contact?.value} initial={user.contact} copy={copy}/>
              <Button type="submit" className="w-fit rounded-full">{busy ? copy.busy : copy.save}</Button>
            </fieldset>
          </form>
          {feedback}
        </CardContent>
      </Card>
      <Button asChild variant="link" className="w-fit px-0">
        <Link href={'/' + locale + '/trial'}>{copy.trial}</Link>
      </Button>
    </section>;
  }

  const isRegister = mode === 'register';

  return <Card className={theme + " mx-auto w-full max-w-md gap-6 rounded-[22px] border-border py-7 shadow-none sm:py-8"}>
    {(!onAuthenticated || isRegister) && <CardHeader className="gap-2">
      <CardTitle className="text-3xl tracking-tight">
        {onAuthenticated ? <h4>{copy[mode]}</h4> : <h1>{copy[mode]}</h1>}
      </CardTitle>
      {!onAuthenticated && <CardDescription>{copy.subtitle}</CardDescription>}
    </CardHeader>}
    <CardContent>
      <form key={mode} onSubmit={submitAuth}>
        <fieldset disabled={busy} className="grid gap-5">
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
          <Button type="submit" className="h-11 w-full rounded-full">{busy ? copy.busy : copy[mode]}</Button>
        </fieldset>
      </form>
      <div className="mt-4 flex flex-wrap items-center justify-center text-sm text-muted-foreground">
        {isRegister ? copy.alreadyRegistered : copy.noAccount}
        <Button type="button" variant="link" disabled={busy} className="h-auto px-2 py-1"
          onClick={() => {setMode(isRegister ? 'login' : 'register'); setError('');}}>
          {isRegister ? copy.login : copy.register}
        </Button>
      </div>
    </CardContent>
  </Card>;
}
