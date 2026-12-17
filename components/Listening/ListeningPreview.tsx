import Image from 'next/image';
import LoginLink from '@/components/Account/LoginLink';
import {ArrowRight, AudioLines, BookOpen, Check, ChevronDown, Compass, Headphones, Pause, Play, SlidersHorizontal, X} from 'lucide-react';
import {useRef, useState} from 'react';
import type {ListeningMessages} from '@/i18n/messages';
import {primary} from './styles';

const waveform = [33,40,51,43,20,14,33,30,28,63,37,42,35,32,54,40,28,20,10,61,46,37,33,48,14,24,35,50,53,30,34,42,18,9,33,58,55,40,44,42,35,52,51,55,57,31,33,14,9,35,22,38,51,48,37,33,9,41,30,34,32,45,30,39];
const choices = ['It was too late.', 'The water was too cold.', 'They missed the train.'];
type Preview = ListeningMessages['preview'];

export default function ListeningPreview({locale, copy}: {locale: string; copy: ListeningMessages}) {
  const t = copy.preview;
  const [answer, setAnswer] = useState<number>();
  return <div className="grid items-center gap-9 md:grid-cols-[4fr_5fr] lg:gap-16 lg:py-6">
    <section>
      <p className="flex items-center gap-2 font-bold text-brand-accent"><Headphones size={20}/>{copy.title}</p>
      <h1 className="mt-4 text-4xl leading-[1.3] font-bold tracking-tight lg:text-5xl">
        {t.headline}<br/><span className="relative isolate after:absolute after:inset-x-0 after:bottom-0 after:-z-10 after:h-[28%] after:-rotate-2 after:rounded-full after:bg-brand-action/70">{t.highlight}</span>
      </h1>
      <p className="mt-5 max-w-sm leading-7 text-brand-muted">{t.description}</p>
      <ul className="my-6 flex flex-wrap gap-4 text-sm font-medium">
        {[Compass, SlidersHorizontal, AudioLines].map((Icon, i) => <li key={i} className="flex items-center gap-1.5">
          <Icon size={17} className="text-brand-accent"/>{[t.topics, t.level, t.voices][i]}
        </li>)}
      </ul>
      <LoginLink locale={locale} className={primary + ' w-full sm:w-auto'}>{t.login}<ArrowRight size={18}/></LoginLink>
    </section>
    <section className="overflow-hidden rounded-3xl border border-brand-line bg-brand-panel shadow-[0_14px_42px_var(--brand-shadow)]">
      <div className="relative flex aspect-[3/1] flex-col items-start justify-center gap-1 px-4 text-stone-800 sm:px-6">
        <Image fill src="/images/listening-coast.png" sizes="(min-width: 768px) 500px, 100vw" alt="" className="object-cover"/>
        <span className="relative flex items-center gap-1.5 text-xs font-semibold text-amber-900"><AudioLines size={15}/>{t.sample} · A2</span>
        <h2 className="relative max-w-[48%] text-lg leading-tight font-bold sm:text-2xl">{t.title}</h2>
        <p lang="en" className="relative text-xs sm:text-sm">A Day on the Coast</p>
      </div>
      <div className="px-5 pb-6 sm:px-6">
        <Player t={t}/>
        <details className="group border-y border-brand-line">
          <summary className="flex cursor-pointer items-center gap-2 py-4 text-sm font-medium"><BookOpen size={17}/>{t.transcript}<ChevronDown size={16} className="ml-auto group-open:rotate-180"/></summary>
          <p lang="en" className="pb-4 leading-7">On Saturday, I took the train to the beach with my sister. We wanted to swim, but the water was too cold. So we rented two bikes and rode along the coast. Just before sunset, we stopped for ice cream.</p>
          {t.translation && <p className="pb-4 text-sm leading-6 text-brand-muted">{t.translation}</p>}
        </details>
        <h3 className="mt-5 text-xs font-bold tracking-wide text-brand-accent">{t.quiz}</h3>
        <p lang="en" className="mt-2 mb-3 font-semibold">Why didn’t they go swimming?</p>
        <div lang="en" className="grid gap-2">{choices.map((choice, i) => <button key={choice} aria-pressed={answer === i}
          onClick={() => setAnswer(i)} className="flex min-h-11 items-center gap-3 rounded-xl border border-brand-line px-3 text-left text-sm hover:bg-brand-soft aria-pressed:border-brand-accent aria-pressed:bg-brand-selected">
          <span className="font-bold text-brand-accent">{'ABC'[i]}</span>{choice}
          {answer === i && (i === 1 ? <Check className="ml-auto" size={18}/> : <X className="ml-auto" size={18}/>)}
        </button>)}</div>
        <p role="status" className="text-sm text-brand-accent not-empty:mt-3">{answer !== undefined && (answer === 1 ? t.correct : t.retry)}</p>
      </div>
    </section>
  </div>;
}

function Player({t}: {t: Preview}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(13.3);
  const [error, setError] = useState(false);
  function toggle() {
    const player = audio.current;
    if (!player) return;
    if (player.paused) void player.play().catch(() => setError(true));
    else player.pause();
  }
  return <>
    <audio ref={audio} src="/coast.wav" preload="metadata" onLoadedMetadata={e => setDuration(e.currentTarget.duration)}
      onTimeUpdate={e => setTime(e.currentTarget.currentTime)} onPlay={() => setPlaying(true)}
      onPause={() => setPlaying(false)} onError={() => setError(true)}/>
    <div className="flex items-center gap-4 py-5">
      <button aria-label={playing ? t.pause : t.play} onClick={toggle} className="grid size-12 shrink-0 place-items-center rounded-full bg-brand-action text-brand-on-action hover:bg-brand-action-hover">
        {playing ? <Pause fill="currentColor" size={20}/> : <Play fill="currentColor" size={20}/>}
      </button>
      <div className="relative flex h-11 flex-1 items-center justify-between rounded focus-within:ring-2">
        {waveform.map((height, i) => <span key={i} style={{height: height * 1.5 + '%'}}
          className={'w-[1%] rounded-full ' + (i / waveform.length < time / duration ? 'bg-brand-accent' : 'bg-brand-muted/40')}/>)}
        <input type="range" aria-label={t.seek} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" max={duration} step="0.01" value={time}
          onChange={e => {if (audio.current) audio.current.currentTime = e.target.valueAsNumber;}}/>
      </div>
      <span className="text-xs text-brand-muted tabular-nums">0:{String(Math.floor(time)).padStart(2, '0')} / 0:{Math.floor(duration)}</span>
    </div>
    {error && <p role="alert">{t.error}</p>}
  </>;
}
