'use client';

import {useState} from 'react';
import {ArrowUp} from 'lucide-react';
import type {TrialCopy} from './trialUtils';

export default function AdvisorComposer({copy, welcome = false, onSend}: {copy: TrialCopy; welcome?: boolean; onSend: (value: string) => void}) {
  const [draft, setDraft] = useState('');

  function submit() {
    const message = draft.trim();
    if (!message) return;
    onSend(message);
    setDraft('');
  }

  // 两种布局共享提交和输入法处理。首屏留出描述需求的空间，对话中收紧高度。
  return <form className={`grid grid-cols-[minmax(0,1fr)_auto] gap-2 border border-brand-line bg-brand-panel
    focus-within:border-brand-accent focus-within:ring-2 focus-within:ring-brand-selected
    ${welcome ? 'items-end rounded-3xl p-4 shadow-[0_8px_32px_var(--brand-shadow)] focus-within:shadow-[0_4px_28px_light-dark(#ebb64138,#e9b8461a)] sm:p-5' : 'items-center rounded-2xl px-3 py-2'}`}
    onSubmit={event => {event.preventDefault(); submit();}}>
    <textarea className="w-full min-w-0 resize-none p-1 text-base outline-none placeholder:text-brand-muted"
      maxLength={500} rows={welcome ? 4 : 2} aria-label={copy.input} placeholder={welcome ? copy.inputExample : copy.input} value={draft} onChange={event => setDraft(event.target.value)}
      onKeyDown={event => {
        // 输入法选词时的回车交给输入法处理；Shift+Enter 保留换行。
        if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && event.nativeEvent.keyCode !== 229) {event.preventDefault(); submit();}
      }}/>
    <button aria-label={copy.send} className="grid size-10 place-items-center rounded-full bg-brand-action text-brand-on-action enabled:hover:bg-brand-action-hover" disabled={!draft.trim()}><ArrowUp aria-hidden="true" size={19}/></button>
  </form>;
}
