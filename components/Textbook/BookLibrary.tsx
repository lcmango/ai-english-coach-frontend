'use client';

import Link from 'next/link';
import {useEffect, useState} from 'react';
import {useAccountSession} from '@/components/Account/AccountSession';
import type {HomeMessages, TrialMessages} from '@/i18n/messages';
import {readEntries, readCurrentBook} from '@/services/bookIndex';
import {useTextbook} from '@/stores/useTextbook';
import BookStatus from './BookStatus';

type Copy = TrialMessages['textbook'];
type Modes = HomeMessages['lessonBuilder']['advanced']['modes'];

// 展开某一本时才查询上游，收起后停止轮询，避免一次加载所有历史任务。
function RecordStatus({id, copy, modes}: {id: string; copy: Copy; modes: Modes}) {
  const book = useTextbook({recordId: id});
  const {job} = book;
  return <div className="mt-2 grid justify-items-start gap-2">
    {job && <p className="text-sm text-brand-muted">
      {[job.mode && modes[job.mode], job.pages && job.pages + ' ' + copy.pages].filter(Boolean).join(' · ')}
    </p>}
    <BookStatus book={book} copy={copy}/>
  </div>;
}

export function BookLibrary({locale, copy, modes}: {locale: string; copy: Copy; modes: Modes}) {
  const {user} = useAccountSession();
  const [selected, setSelected] = useState<string>();
  const [index, setIndex] = useState<{owner: string; entries: ReturnType<typeof readEntries>}>();
  useEffect(() => {
    if (!user) return;
    const entries = readEntries(user.id);
    setIndex({owner: user.id, entries});
    // 从生成页进入时直接展开最近的教材，其他记录按需加载。
    const latest = entries[0]?.id;
    const current = [readCurrentBook(user.id, 'home'), readCurrentBook(user.id, 'trial')];
    setSelected(current.some(book => book?.id === latest) ? latest : undefined);
  }, [user]);
  if (!user || index?.owner !== user.id) return null;
  const href = '/' + locale + '#materials';
  return <section className="mt-6 rounded-2xl border border-brand-line bg-brand-panel p-5">
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-lg font-semibold">{copy.library}</h2>
      <Link className="text-sm font-semibold text-brand-accent hover:underline" href={href}>{copy.new}</Link>
    </div>
    <p className="my-2 text-sm text-brand-muted">{copy.local}</p>
    {index.entries.map(({id, title}) => <div key={id} className="border-t border-brand-line py-3">
      <button className="max-w-full truncate hover:underline" aria-expanded={selected === id}
        onClick={() => setSelected(selected === id ? undefined : id)}>{title}</button>
      {selected === id && <RecordStatus id={id} copy={copy} modes={modes}/>}
    </div>)}
  </section>;
}
