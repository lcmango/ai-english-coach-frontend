'use client';

import {useEffect, useRef, useState} from 'react';
import {Pause, Volume2} from 'lucide-react';
import type {HomeMessages} from '@/i18n/messages';

type Copy = Pick<HomeMessages, 'listenToTutor' | 'listenToTutorSample' | 'pauseTutorAudio' | 'tutorAudioUnavailable'>;

export default function TutorIntroAudio({src, sample, copy, onInteract}: {
  src: string; sample: boolean; copy: Copy; onInteract: () => void;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  // 切换主卡或离开页面时停止当前录音，避免两位老师的声音重叠。
  useEffect(() => {
    const audio = audioRef.current;
    return () => audio?.pause();
  }, []);

  async function toggle() {
    const audio = audioRef.current;
    if (!audio) return;
    onInteract();
    if (!audio.paused) {
      audio.pause();
      return;
    }
    setFailed(false);
    try {
      // 媒体加载失败后允许用户重试，只有点击按钮才请求播放。
      if (audio.error) audio.load();
      await audio.play();
    } catch (error) {
      if (audioRef.current === audio && !(error instanceof DOMException && error.name === 'AbortError')) {
        setFailed(true);
      }
    }
  }

  const listenLabel = sample ? copy.listenToTutorSample : copy.listenToTutor;

  return <>
    <audio ref={audioRef} src={src} preload="none"
      onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}
      onError={() => {setPlaying(false); setFailed(true);}}/>
    <button type="button" className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-black/45 px-2 py-1.5 text-start text-xs font-semibold text-white hover:bg-black/65"
      onClick={toggle}>
      {playing ? <Pause size={14} aria-hidden="true" className="shrink-0"/> : <Volume2 size={14} aria-hidden="true" className="shrink-0"/>}
      {playing ? copy.pauseTutorAudio : listenLabel}
    </button>
    {failed && <span role="status" className="mt-1 block text-xs">{copy.tutorAudioUnavailable}</span>}
  </>;
}
