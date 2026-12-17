'use client';

import {BookOpen, Download, Search, X} from 'lucide-react';
import {brandStyles} from '@/components/layout/brandStyles';
import Link from 'next/link';
import LoginLink from '@/components/Account/LoginLink';
import {useEffect, useRef, useState} from 'react';
import {useAccountSession} from '@/components/Account/AccountSession';
import type {AccountMessages, HomeMessages, TrialMessages} from '@/i18n/messages';
import {importLegacyBooks} from '@/services/bookIndex';
import {listBooks, type BookPage} from '@/services/textbookService';
import type {Job} from '@/types/textbook';
import BookStatus from './BookStatus';

type Copy = TrialMessages['textbook'];
type Modes = HomeMessages['lessonBuilder']['advanced']['modes'];

const pageSize = 6;
const covers = [
  'bg-[#ffe3a2] text-[#774716]',
  'bg-[#c9e5e8] text-[#265a68]',
  'bg-[#dce9cb] text-[#345c49]',
  'bg-[#f4d7cf] text-[#864638]',
];

const rowStyle = 'grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-1 py-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-x-4 sm:py-5';

function LoadingRows({label}: {label: string}) {
  return <div role="status" className="divide-y divide-brand-line/60 motion-safe:animate-pulse">
    <span className="sr-only">{label}</span>
    {['w-2/5', 'w-3/5', 'w-1/3'].map(width => <div key={width} aria-hidden="true" className={rowStyle}>
      <div className="row-span-2 h-16 w-12 rounded-md bg-brand-selected sm:row-span-1 sm:h-18 sm:w-14"/>
      <div className="grid gap-3">
        <div className={'h-4 rounded bg-brand-selected ' + width}/>
        <div className="h-3 w-24 rounded bg-brand-soft"/>
      </div>
      <div className="col-start-2 my-3 h-4 w-20 rounded bg-brand-soft sm:col-start-3 sm:mx-3"/>
    </div>)}
  </div>;
}

function BookRow({job, number, copy, modes, refresh}: {
  job: Job; number: number; copy: Copy; modes: Modes; refresh: () => void;
}) {
  const download = job.status === 'succeeded' && job.download_url && /^https:\/\//i.test(job.download_url)
    ? job.download_url : null;
  return <li className={rowStyle}>
    <div aria-hidden="true" className={'row-span-2 grid h-16 w-12 content-between rounded-r-lg rounded-l-sm border-l-4 border-black/10 p-2 shadow-sm sm:row-span-1 sm:h-18 sm:w-14 ' + covers[(number - 1) % covers.length]}>
      <BookOpen size={17}/><span className="text-right font-serif text-sm">{String(number).padStart(2, '0')}</span>
    </div>
    <div className="min-w-0">
      <h2 className="wrap-anywhere font-semibold leading-snug sm:text-lg">{job.title}</h2>
      <p className="mt-1.5 text-sm text-brand-muted">
        {[job.mode && modes[job.mode], job.pages && job.pages + ' ' + copy.pages].filter(Boolean).join(' · ')}
      </p>
    </div>
    <div className="col-start-2 min-w-0 sm:col-start-3 sm:max-w-56">
      {download ? <a href={download} target="_blank" rel="noreferrer"
        className="inline-flex min-h-10 items-center gap-2 rounded-xl text-sm font-semibold text-brand-accent hover:bg-brand-soft sm:px-3">
        <Download size={16} aria-hidden="true"/>{copy.download}
      </a> : <BookStatus book={{job, busy: false, checking: false, error: undefined, refresh}} copy={copy}/>}
    </div>
  </li>;
}

export function BookLibrary({locale, copy, modes, account}: {locale: string; copy: Copy; modes: Modes; account: AccountMessages}) {
  const {user, phase, retrySession} = useAccountSession();
  const input = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [index, setIndex] = useState<BookPage & {owner: string; page: number; query: string}>();
  const [failed, setFailed] = useState(false);
  const [importFailed, setImportFailed] = useState(false);
  const owner = user?.id;
  const refresh = () => setAttempt(value => value + 1);

  function clearSearch() {
    setSearch('');
    input.current?.focus();
  }

  useEffect(() => {
    const keyword = search.trim();
    if (keyword === query) return;
    const timer = setTimeout(() => {
      setPage(0);
      setQuery(keyword);
    }, keyword ? 300 : 0);
    return () => clearTimeout(timer);
  }, [search, query]);

  useEffect(() => {
    setPage(0);
    setIndex(undefined);
    setImportFailed(false);
    if (!owner) return;
    const controller = new AbortController();
    importLegacyBooks(owner, controller.signal).then(({complete, imported}) => {
      if (controller.signal.aborted) return;
      setImportFailed(!complete);
      if (imported) refresh();
    });
    return () => controller.abort();
  }, [owner]);

  useEffect(() => {
    if (!owner) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    setFailed(false);
    // 整页只发一次列表查询，仅当前页有未完成任务时继续刷新。
    async function load(userId: string) {
      try {
        const result = await listBooks(page + 1, pageSize, query, controller.signal);
        if (controller.signal.aborted) return;
        setIndex({...result, owner: userId, page, query});
        if (result.items.some(job => job.status === 'pending' || job.status === 'running')) {
          timer = setTimeout(() => load(userId), 4000);
        }
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    void load(owner);
    return () => {controller.abort(); clearTimeout(timer);};
  }, [owner, page, query, attempt]);
  const result = index && index.owner === owner && index.page === page && index.query === query ? index : undefined;
  const start = page * pageSize;
  const signedOut = phase === 'ready' && !user;

  return <section>
    <header className="mb-4 flex flex-wrap items-center gap-3 sm:mb-6">
      <h1 className="mr-auto flex items-center gap-2.5 text-2xl font-semibold tracking-tight sm:text-3xl">
        {copy.library}
        {result && !query && <span className="rounded-full bg-brand-selected px-2.5 py-1 text-sm tabular-nums text-brand-muted">{result.total}</span>}
      </h1>
      {!signedOut && <div role="search" className="order-last flex h-10 w-full items-center gap-2 rounded-xl bg-brand-soft px-3 text-brand-muted focus-within:ring-2 focus-within:ring-brand-accent/40 md:order-none md:h-9 md:w-60">
        <Search aria-hidden="true" size={16} className="shrink-0"/>
        <input ref={input} type="search" value={search} maxLength={120} aria-label={copy.search} placeholder={copy.search}
          onChange={event => setSearch(event.target.value)}
          className="min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-brand-muted md:text-sm [&::-webkit-search-cancel-button]:hidden"/>
        {search && <button type="button" onClick={clearSearch} aria-label={copy.clearSearch} className="-mr-2 grid size-8 place-items-center rounded-full hover:bg-brand-selected">
          <X aria-hidden="true" size={15}/>
        </button>}
      </div>}
      <Link className={brandStyles.compactAction} href={'/' + locale + '#materials'}>{copy.new}</Link>
    </header>
    {phase === 'failed' ? <p role="alert">{account.unavailable}
      <button type="button" onClick={retrySession} className="ms-2 underline">{account.retry}</button>
    </p> : signedOut ? <p>{copy.login}
      <LoginLink locale={locale} className="ms-2 underline">{account.login}</LoginLink>
    </p> : <>
      {failed && <p role="alert">{copy.error}
        <button type="button" onClick={refresh} className="ms-2 underline">{account.retry}</button>
      </p>}
      {!result && !failed && <LoadingRows label={copy.checking}/>}
      {result && <>
        {query && result.total > 0 && <p role="status" className="text-sm text-brand-muted">{copy.results.replace('{count}', String(result.total))}</p>}
        {query && !result.total && <div role="status" className="grid justify-items-center gap-3 py-16 text-brand-muted">
          <Search aria-hidden="true" size={28} strokeWidth={1.5}/>{copy.noMatches}
          <button type="button" className="text-sm font-semibold text-brand-accent hover:underline" onClick={clearSearch}>{copy.clearSearch}</button>
        </div>}
        {importFailed && <p role="alert" className="mb-4 text-sm text-brand-muted">{copy.local}
          <button type="button" onClick={() => window.location.reload()} className="ms-2 underline">{account.retry}</button>
        </p>}
        {!query && !result.total && !importFailed && <div className="grid justify-items-center gap-4 py-20 text-brand-muted">
          <BookOpen aria-hidden="true" size={36} strokeWidth={1.5}/>{copy.empty}
        </div>}
        {!!result.items.length && <ul className="divide-y divide-brand-line/70">
          {result.items.map((job, position) =>
            <BookRow key={job.id} job={job} refresh={refresh} number={result.total - start - position} copy={copy} modes={modes}/>)}
        </ul>}
        {result.total > pageSize && <div className="mt-5 flex items-center justify-center gap-5 text-sm">
          <button disabled={!page} className="min-h-10 disabled:opacity-40" onClick={() => setPage(page - 1)}>{copy.previous}</button>
          <span>{page + 1} / {Math.ceil(result.total / pageSize)}</span>
          <button disabled={start + pageSize >= result.total} className="min-h-10 disabled:opacity-40" onClick={() => setPage(page + 1)}>{copy.next}</button>
        </div>}
      </>}
    </>}
  </section>;
}
