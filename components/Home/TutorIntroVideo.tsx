'use client';

import {useState} from 'react';
import {ArrowRight, Play, X} from 'lucide-react';
import {Dialog} from 'radix-ui';
import type {HomeMessages} from '@/i18n/messages';

export type IntroCopy = Pick<HomeMessages, 'moreTutors' | 'watchTutor' | 'closeVideo' | 'videoUnavailable'>;

export default function TutorIntroVideo({name, copy, onNext, onPlay}: {
  name: string;
  copy: IntroCopy;
  onNext?: () => void;
  onPlay?: () => void;
}) {
  const label = copy.watchTutor.replace('{name}', name);
  const [failed, setFailed] = useState(false);
  return <Dialog.Root onOpenChange={open => {
    setFailed(false);
    if (open) onPlay?.();
  }}>
    <Dialog.Trigger type="button" className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-2 text-xs font-semibold text-black hover:bg-white/90">
      <Play size={14} fill="currentColor" aria-hidden="true"/>
      {label}
    </Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-[100] bg-black/55 backdrop-blur-sm"/>
      <Dialog.Content aria-describedby={undefined}
        className="fixed left-1/2 top-1/2 z-[101] w-[min(88vw,39dvh,340px)] -translate-x-1/2 -translate-y-1/2 rounded-[26px] bg-[#fffaf0] p-2 shadow-2xl">
        <Dialog.Title className="sr-only">{label}</Dialog.Title>
        <Dialog.Close type="button" aria-label={copy.closeVideo}
          className="absolute right-4 top-4 text-white z-10 grid size-10 place-items-center rounded-full bg-black/55 hover:bg-black/80">
          <X size={20} aria-hidden="true"/>
        </Dialog.Close>
        <div className="aspect-[9/16] overflow-hidden rounded-[19px] bg-black text-white">
          {failed ? <p role="alert" className="grid h-full place-items-center px-6 text-center">{copy.videoUnavailable}</p>
            : <video className="size-full" controls playsInline autoPlay aria-label={label}
              src={`/${name}.mp4`} onError={() => setFailed(true)}/>}
        </div>
        <div className="flex items-center justify-between gap-2 px-2 pt-2 pb-0.5 [@media(max-height:540px)]:hidden">
          <strong className="text-xl tracking-tight text-stone-900">{name}</strong>
          {onNext && <Dialog.Close asChild>
            <button type="button" className="inline-flex items-center gap-1.5 rounded-full bg-brand-action px-3 py-2.5 text-xs font-semibold text-brand-on-action hover:bg-brand-action-hover"
              onClick={onNext}>
              {copy.moreTutors}<ArrowRight size={15} aria-hidden="true"/>
            </button>
          </Dialog.Close>}
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
