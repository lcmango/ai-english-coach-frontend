'use client';

import {trialStyles} from './trialStyles';
import {useEffect, useRef, useState} from 'react';
import {ArrowUp, Mic, MicOff} from 'lucide-react';
import type {TrialCopy} from './trialUtils';

type Recognition = {
  lang: string; start(): void; abort(): void; stop(): void;
  onresult: ((event: {results: ArrayLike<ArrayLike<{transcript: string}>>}) => void) | null;
  onerror: (() => void) | null; onend: (() => void) | null;
};
type VoiceWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};

// 支持语音识别的浏览器可以把录音转为草稿，由用户确认发送。
export default function AdvisorComposer({copy, locale, onSend}: {copy: TrialCopy; locale: string; onSend: (value: string) => void}) {
  const [draft, setDraft] = useState('');
  const [voiceAvailable, setVoiceAvailable] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState(false);
  const recognition = useRef<Recognition | null>(null);
  useEffect(() => {
    const env = window as VoiceWindow;
    setVoiceAvailable(Boolean(env.SpeechRecognition || env.webkitSpeechRecognition));
    return () => {const instance = recognition.current; if (instance) {
      instance.onresult = instance.onend = instance.onerror = null; instance.abort();
    }};
  }, []);

  function toggleVoice() {
    if (listening) {recognition.current?.stop(); return;}
    const env = window as VoiceWindow;
    const Constructor = env.SpeechRecognition || env.webkitSpeechRecognition;
    if (!Constructor) return;
    const instance = new Constructor();
    recognition.current = instance;
    instance.lang = locale === 'zh' ? 'zh-CN' : 'en-US';
    instance.onresult = event => setDraft(value => (value + ' ' + event.results[0][0].transcript).trim().slice(0, 500));
    instance.onerror = () => {setVoiceError(true); setListening(false);};
    instance.onend = () => setListening(false);
    setVoiceError(false);
    try {instance.start(); setListening(true);}
    catch {setVoiceError(true); setListening(false);}
  }

  function submit() {
    const message = draft.trim();
    if (!message) return;
    onSend(message);
    setDraft('');
  }

  return <form className={`grid [grid-template-columns:1fr_auto] items-end gap-[7px] [padding:11px_13px] mt-[22px] bg-[#fafcf8] dark:bg-emerald-950
    [border:1px_solid_var(--line)] rounded-[16px] focus-within:[border-color:#5b9675] [&_textarea]:w-full
    [&_textarea]:min-w-0 [&_textarea]:outline-none [&_textarea]:[padding:4px] [&_textarea]:resize-y
    [&_textarea]:text-[15px] [&_textarea]:text-[color:var(--forest)] [&>div]:flex [&>div]:items-center
    [&>div]:gap-[7px] [&>p]:col-span-full [&>p]:text-[12px] max-[650.01px]:grid-cols-1
    max-[650.01px]:[&>div]:justify-end`} onSubmit={event => {event.preventDefault(); submit();}}>
    <textarea maxLength={500} rows={2} aria-label={copy.input} placeholder={copy.input} value={draft} onChange={event => setDraft(event.target.value)}
      onKeyDown={event => {
        // 输入法选词时的回车交给输入法处理；Shift+Enter 保留换行。
        if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && event.nativeEvent.keyCode !== 229) {event.preventDefault(); submit();}
      }}/>
    <div>{voiceAvailable && <button className="grid place-items-center min-w-[30px] h-[34px] text-[color:var(--green)] [&[aria-pressed=true]]:bg-[#dcf4e3] dark:[&[aria-pressed=true]]:bg-emerald-900 [&[aria-pressed=true]]:rounded-full" type="button" aria-label={listening ? copy.micStop : copy.mic} aria-pressed={listening} onClick={toggleVoice}>
      {listening ? <MicOff size={18}/> : <Mic size={18}/>}</button>}
      <button className={trialStyles.trialPrimary} disabled={!draft.trim()}>{copy.send}<ArrowUp size={16}/></button></div>
    {voiceError && <p role="status">{copy.micError}</p>}
  </form>;
}
