'use client';

import {homeStyles} from './homeStyles';
import {useEffect, useRef, useState} from 'react';
import {AudioLines, BookOpen, ChevronLeft, ChevronRight, MessagesSquare, Pause, Play, Target} from 'lucide-react';
import type {HomeMessages} from '@/i18n/messages';
import TeacherCards from './TeacherCards';
import {useHomeTutors} from './HomeTutors';

type Copy = Pick<HomeMessages,
  'teacherTitle' | 'teacherTitleAccent' | 'teacherTagline' | 'teacherLoading' | 'teacherEmpty' |
  'teacherUnavailable' | 'teacherRetry' | 'teacherPositions' | 'teacherPractice' | 'previous' | 'next' | 'pause' | 'play'>;

const practiceIcons = [MessagesSquare, BookOpen, AudioLines, Target];

// 切换和自动轮播以接口返回的老师数量为准。空列表和单卡片不会启动轮播。
export default function TeacherCarousel({copy, specialties}: {copy: Copy; specialties: string[]}) {
  const section = useRef<HTMLElement>(null);
  const {result, retry} = useHomeTutors();
  const tutors = result.phase === 'ready' ? result.data : [];
  const count = tutors.length;
  const [selected, setSelected] = useState<number | null>(null);
  const initial = Math.max(0, Math.floor((count - 1) / 2));
  const active = count ? (selected ?? initial) % count : 0;
  const [playing, setPlaying] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [visible, setVisible] = useState(false);
  const rotating = count > 1 && playing && visible && !hovered;

  // 跟随系统的减弱动态效果设置，保留手动浏览能力。
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setPlaying(!preference.matches);
    sync();
    preference.addEventListener('change', sync);
    return () => preference.removeEventListener('change', sync);
  }, []);

  // 舞台进入视口后才开始轮播，避免用户还在浏览教材时提前切走主卡。
  useEffect(() => {
    const target = section.current;
    if (!target) return;
    const visibleRatio = .3;
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.intersectionRatio >= visibleRatio);
    }, {threshold: visibleRatio});
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  // 指针悬停和离开视口都会暂停计时，返回时完整保留当前卡的阅读时间。
  useEffect(() => {
    if (!rotating) return;
    const timer = window.setInterval(() => setSelected(index => ((index ?? initial) + 1) % count), 4600);
    return () => window.clearInterval(timer);
  }, [rotating, count, initial]);

  // 箭头和分页圆点共用手动切换逻辑，到末端时循环回第一张。
  function select(index: number) {
    setPlaying(false);
    setSelected((index + count) % count);
  }

  return <section ref={section} id="teachers" className="teacher-section" aria-labelledby="teacher-title"
    onPointerEnter={event => {if (event.pointerType === 'mouse') setHovered(true);}}
    onPointerLeave={() => setHovered(false)}>
    <div className={homeStyles.shell + " " + "teacher-shell"}>
      <header className="teacher-heading">
        <h2 id="teacher-title">{copy.teacherTitle} <em>{copy.teacherTitleAccent}</em></h2>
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
          <TeacherCards tutors={tutors} specialties={specialties} active={active}/>
        </div>
        {/* 播放开关独立于卡片，翻页后保留焦点。 */}
        {count > 1 && <><button className="round-button teacher-playback" type="button" aria-label={playing ? copy.pause : copy.play} onClick={() => setPlaying(value => !value)}>
          {playing ? <Pause aria-hidden="true"/> : <Play aria-hidden="true"/>}
        </button>
        <button className="round-button teacher-next" type="button" aria-label={copy.next} onClick={() => select(active + 1)}><ChevronRight aria-hidden="true"/></button></>}
      </div>}
      <ul className="teacher-practice">
        {copy.teacherPractice.map((practice, index) => {
          const Icon = practiceIcons[index];
          return <li key={practice}><Icon aria-hidden="true"/><span>{practice}</span></li>;
        })}
      </ul>
      {count > 1 && <div className="teacher-controls">
        <div className="teacher-dots" role="group" aria-label={copy.teacherPositions}>
          {tutors.map((tutor, index) => <button key={tutor.id} type="button" aria-label={tutor.name}
            aria-current={index === active ? 'true' : undefined} onClick={() => select(index)}/>)}
        </div>
      </div>}
    </div>
  </section>;
}
