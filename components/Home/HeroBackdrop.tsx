'use client';

import {useEffect, useRef} from 'react';

// 背景随首屏离场收拢，正文和教材卡保持独立。滚动事件合并到单帧处理。
export default function HeroBackdrop() {
  const backdrop = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = backdrop.current;
    const hero = element?.parentElement;
    if (!element || !hero) return;

    let frame = 0;
    const update = () => {
      frame = 0;
      const {top, height} = hero.getBoundingClientRect();
      const progress = Math.max(0, Math.min(1, -top / (height * .85)));
      element.style.setProperty('--media-scale', String(1 - .12 * progress));
      element.style.setProperty('--media-radius', (44 * progress) + 'px');
    };
    const schedule = () => {if (!frame) frame = window.requestAnimationFrame(update);};

    window.addEventListener('scroll', schedule, {passive: true});
    const observer = new ResizeObserver(schedule);
    observer.observe(hero);
    schedule();

    return () => {
      window.removeEventListener('scroll', schedule);
      observer.disconnect();
      window.cancelAnimationFrame(frame);
    };
  }, []);

  // 当前以静态地形图代替视频。取得正式视频后可复用这一容器。
  return <div ref={backdrop} className="hero-media" aria-hidden="true"/>;
}
