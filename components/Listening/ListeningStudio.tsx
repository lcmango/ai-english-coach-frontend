'use client';

import Link from 'next/link';
import {ArrowLeft, ChevronRight, Headphones, History, AudioLines} from 'lucide-react';
import {useCallback, useEffect, useState} from 'react';
import {useAccountSession} from '@/components/Account/AccountSession';
import type {AccountMessages, ListeningMessages} from '@/i18n/messages';
import type {Result} from '@/types/listening';
import {queryListening} from '@/services/listeningService';
import ListeningForm from './ListeningForm';
import Practice from './Practice';
import {panel, subtle} from './styles';

type Entry = {ticket: string; created: number; title?: string};
type Props = {locale: string; copy: ListeningMessages};

export default function ListeningStudio({locale, copy, account}: Props & {account: AccountMessages}) {
  const {phase, user} = useAccountSession();
  if (phase === 'checking') return <p role="status">{account.loading}</p>;
  if (phase === 'failed') return <p role="alert">{account.unavailable}</p>;
  if (!user) return <div className={panel}>
    <h1 className="mb-3 text-2xl font-bold">{copy.title}</h1>
    <p>{copy.intro}</p>
    <Link className={subtle} href={'/' + locale + '/login'}>{account.login} <ChevronRight size={16}/></Link>
  </div>;
  // 用户切换时销毁旧播放器、答案与未完成的轮询。
  return <Workspace key={user.id} storageKey={'listening:v1:' + user.id} copy={copy} locale={locale}/>;
}

function Workspace({locale, copy, storageKey}: Props & {storageKey: string}) {
  const [recent, setRecent] = useState<Entry[]>([]);
  const [storageError, setStorageError] = useState(false);
  const [active, setActive] = useState<string | null>(null);

  // 上游没有列表接口。只缓存签名凭据、创建时间和标题，不持久化原文、音频链接及答案。
  useEffect(() => {
    try {
      const saved: Entry[] = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
      setRecent(saved.filter(item => item && typeof item.ticket === 'string' && Number.isFinite(item.created)
        && (!item.title || typeof item.title === 'string')).slice(0, 10));
    } catch {
      setStorageError(true);
    }
  }, [storageKey]);

  const save = useCallback((entries: Entry[]) => {
    setRecent(entries);
    try {
      localStorage.setItem(storageKey, JSON.stringify(entries));
    } catch {
      setStorageError(true);
    }
  }, [storageKey]);

  const rename = useCallback((ticket: string, title: string) => {
    if (recent.some(item => item.ticket === ticket && item.title !== title)) {
      save(recent.map(item => item.ticket === ticket ? {...item, title} : item));
    }
  }, [recent, save]);

  function open(ticket: string | null) {
    setActive(ticket);
    window.scrollTo({top: 0, behavior: 'instant'});
  }

  return <>
    {storageError && <p role="alert" className="mb-4 text-(--danger)">{copy.storage}</p>}
    {active ? <>
      <button className={subtle + ' mb-4'} onClick={() => open(null)}><ArrowLeft size={16}/>{copy.back}</button>
      <Session locale={locale} copy={copy} ticket={active} rename={rename} canResume={!storageError}/>
    </> : <div className="mx-auto max-w-2xl">
      <div className="mb-8 flex items-center gap-4">
        <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-brand-action text-brand-on-action"><Headphones size={28}/></span>
        <div><h1 className="text-3xl font-bold tracking-tight">{copy.title}</h1>
          <p className="mt-1 text-sm text-brand-muted">{copy.intro}</p></div>
      </div>
      <ListeningForm copy={copy} onCreated={ticket => {
        save([{ticket, created: Date.now()}, ...recent].slice(0, 10));
        open(ticket);
      }}/>
      <section className="mt-10 border-t border-brand-line pt-6">
        <h2 className="flex items-center gap-2 font-bold"><History size={18}/>{copy.recent}</h2>
        <p className="mt-2 text-xs text-brand-muted">{copy.local}</p>
        {!recent.length && <div className="mt-4 text-sm text-brand-muted">
          {copy.empty}
        </div>}
        <ul className="mt-3 divide-y divide-brand-line">
          {recent.map(entry => <li key={entry.ticket}>
            <button className="flex w-full items-center justify-between gap-2 py-4 text-left hover:text-brand-accent" onClick={() => open(entry.ticket)}>
              <span className="min-w-0"><strong className="block truncate text-sm">{entry.title || copy.title}</strong>
                <time className="text-xs text-brand-muted">{new Date(entry.created).toLocaleString(locale, {dateStyle: 'short', timeStyle: 'short'})}</time>
              </span><ChevronRight className="shrink-0" size={16}/>
            </button>
          </li>)}
        </ul>
      </section>
    </div>}
  </>;
}

function Session({locale, copy, ticket, rename, canResume}: Props & {
  ticket: string; rename: (ticket: string, title: string) => void; canResume: boolean;
}) {
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState(false);

  const finished = result?.status === 'succeeded' || result?.status === 'failed';
  useEffect(() => {
    if (error || finished) return;
    const controller = new AbortController();
    let timer: number;
    // 上一轮返回后再计时，避免慢请求堆积。返回列表、卸载或切换账户时停止查询。
    async function poll() {
      try {
        const job = await queryListening(ticket, controller.signal);
        if (controller.signal.aborted) return;
        setResult(job);
        if (job.status === 'succeeded') rename(ticket, job.title);
        else if (job.status !== 'failed') timer = window.setTimeout(poll, 2500);
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }
    void poll();
    return () => {controller.abort(); window.clearTimeout(timer);};
  }, [ticket, rename, error, finished]);

  if (error) return <div className={panel}><p role="alert">{copy.error}</p>
    <button className={subtle} onClick={() => setError(false)}>{copy.retry}</button></div>;
  if (result?.status === 'failed') return <p className={panel} role="alert">{copy.failed}</p>;
  if (result?.status === 'succeeded') return <Practice exercise={result} copy={copy} ticket={ticket}/>;
  return <div className={panel + ' mx-auto max-w-xl text-center'} role="status">
    <AudioLines className="mx-auto mb-5 text-brand-accent motion-safe:animate-pulse" size={40}/>
    <h1 className="font-bold">{result ? copy[result.status] : copy.running} {result?.progress ?? 0}%</h1>
    <progress aria-label={copy.running} className="my-4 h-2 w-full accent-brand-accent" value={result?.progress ?? 0} max={100}/>
    {result?.stage && locale === 'zh' && <p>{result.stage}</p>}
    {canResume && <p className="mt-2 text-sm text-brand-muted">{copy.wait}</p>}
  </div>;
}
