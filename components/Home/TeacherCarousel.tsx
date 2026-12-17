'use client';

import {homeStyles} from './homeStyles';
import {useEffect, useRef, useState} from 'react';
import {ChevronLeft, ChevronRight} from 'lucide-react';
import type {HomeMessages} from '@/i18n/messages';
import TeacherCards from './TeacherCards';
import TutorIntroVideo, {type IntroCopy} from './TutorIntroVideo';
import TutorIntroAudio from './TutorIntroAudio';
import {useTutors} from '@/stores/trialStore';

const videoTutors = ['Liam', 'Olivia', 'Mia'];

type Copy = IntroCopy & Pick<HomeMessages,
  'teacherTitle' | 'teacherTagline' | 'teacherLoading' | 'teacherEmpty' |
  'teacherUnavailable' | 'teacherRetry' | 'teacherPositions' | 'previous' | 'next' | 'listenToTutor' | 'listenToTutorSample' | 'pauseTutorAudio' | 'tutorAudioUnavailable'>;

export default function TeacherCarousel({copy, specialties}: {copy: Copy; specialties: string[]}) {
  const section = useRef<HTMLElement>(null);
  const {result, retry} = useTutors();
  const tutors = result.phase === 'ready' ? result.data : [];
  const count = tutors.length;
  const [selected, setSelected] = useState<number | null>(null);
  const [visible, setVisible] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [interacted, setInteracted] = useState(false);
  const [motionAllowed, setMotionAllowed] = useState(false);
  const initial = Math.max(0, Math.floor((count - 1) / 2));
  const active = count ? (selected ?? initial) % count : 0;
  const tutor = tutors[active];
  const firstName = tutor?.name.trim().split(/\s+/)[0].toLowerCase();
  const videoTutor = videoTutors.find(name => name.toLowerCase() === firstName);
  // 真实录音优先，未配置时复用一段明确标注的合成语音示例。
  const introAudio = tutor?.intro_audio_url?.trim();

  useEffect(() => {
    const element = section.current;
    if (!element) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setMotionAllowed(!motion.matches);
    sync();
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.intersectionRatio >= .3), {threshold: .3});
    observer.observe(element);
    motion.addEventListener('change', sync);
    return () => {
      observer.disconnect();
      motion.removeEventListener('change', sync);
    };
  }, []);

  // 浏览时自动切换；操作卡片后停在当前老师，避免切走正在播放的音频。
  const rotating = count > 1 && visible && motionAllowed && !hovered && !interacted;
  useEffect(() => {
    if (!rotating) return;
    const timer = window.setInterval(() => setSelected(index => ((index ?? initial) + 1) % count), 4600);
    return () => window.clearInterval(timer);
  }, [count, initial, rotating]);

  // 箭头和分页圆点共用手动切换逻辑，到末端时循环回第一张。
  function select(index: number) {
    setInteracted(true);
    setSelected((index + count) % count);
  }

  return <section ref={section} id="teachers" className="teacher-section" aria-labelledby="teacher-title"
    onPointerEnter={event => {if (event.pointerType === 'mouse') setHovered(true);}}
    onPointerLeave={() => setHovered(false)}
    onFocusCapture={() => setInteracted(true)}>
    <div className={homeStyles.shell + ' home-section'}>
      <header className="teacher-heading">
        <h2 id="teacher-title">{copy.teacherTitle}</h2>
        <p className={homeStyles.sub}>{copy.teacherTagline}</p>
      </header>
      {result.phase === 'loading' && <p className="py-8 text-center text-brand-muted" role="status">{copy.teacherLoading}</p>}
      {result.phase === 'failed' && <div className="grid justify-items-center gap-3 py-8">
        <p role="alert">{copy.teacherUnavailable}</p>
        <button type="button" className={homeStyles.primary} onClick={retry}>{copy.teacherRetry}</button>
      </div>}
      {result.phase === 'ready' && count === 0 && <p className="py-8 text-center text-brand-muted">{copy.teacherEmpty}</p>}
      {count > 0 && <div className="teacher-layout">
        {count > 1 && <button className="round-button teacher-prev" type="button" aria-label={copy.previous} onClick={() => select(active - 1)}><ChevronLeft aria-hidden="true"/></button>}
        <div className="teacher-live" aria-live={rotating ? 'off' : 'polite'} aria-atomic="true">
          <TeacherCards tutors={tutors} specialties={specialties} active={active}
            introMedia={videoTutor
              ? <TutorIntroVideo name={videoTutor} copy={copy} onNext={count > 1 ? () => select(active + 1) : undefined} onPlay={() => setInteracted(true)}/>
              : <TutorIntroAudio key={tutor.id + ':' + (introAudio ?? '')}
              src={introAudio || '/tutor-intro-demo.wav'} sample={!introAudio} copy={copy}
              onInteract={() => setInteracted(true)}/>}/>
        </div>
        {count > 1 && <button className="round-button teacher-next" type="button" aria-label={copy.next} onClick={() => select(active + 1)}><ChevronRight aria-hidden="true"/></button>}
      </div>}
      {count > 1 && <div className="teacher-controls">
        <div className="teacher-dots" role="group" aria-label={copy.teacherPositions}>
          {tutors.map((tutor, index) => <button key={tutor.id} type="button" aria-label={tutor.name}
            aria-current={index === active ? 'true' : undefined} onClick={() => select(index)}/>)}
        </div>
      </div>}
    </div>
  </section>;
}
