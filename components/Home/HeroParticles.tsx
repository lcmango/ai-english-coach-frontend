'use client';

import {useEffect, useRef} from 'react';

const frameInterval = 1000 / 30;
const interactionRadius = 140;

export default function HeroParticles() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const hero = canvas?.parentElement;
    if (!canvas || !hero) return;

    const preference = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
    let stop = () => {};

    const syncPreference = () => {
      stop();
      if (preference.matches) stop = animate(canvas, hero);
    };

    syncPreference();
    preference.addEventListener('change', syncPreference);
    return () => {
      preference.removeEventListener('change', syncPreference);
      stop();
    };
  }, []);

  return <canvas ref={canvasRef} className="home-hero-particles" aria-hidden="true"/>;
}

function animate(canvas: HTMLCanvasElement, hero: HTMLElement) {
  const context = canvas.getContext('2d');
  if (!context) return () => {};

  const particles = Array.from({length: 22}, () => ({
    x: .06 + Math.random() * .86,
    y: .2 + Math.random() * .71,
    radius: 1.25 + Math.random() * 2,
    phase: Math.random() * Math.PI * 2,
    dx: 0,
    dy: 0,
  }));
  let width = 0;
  let height = 0;
  let frame = 0;
  let lastDraw = 0;
  let elapsed = 0;
  let inView = false;
  let pointer: {x: number; y: number} | null = null;

  const draw = (time: number) => {
    frame = requestAnimationFrame(draw);
    const delta = time - lastDraw;
    if (delta < frameInterval - 1) return;
    lastDraw = time;

    // 暂停后继续从原处漂浮，避免后台停留时间累积成画面跳动。
    elapsed += Math.min(delta, frameInterval * 2) / 1000;
    context.clearRect(0, 0, width, height);
    context.fillStyle = '#ae781d';

    for (const particle of particles) {
      const wave = elapsed * .4 + particle.phase;
      const x = particle.x * width + Math.cos(wave) * 9;
      const y = particle.y * height + Math.sin(wave) * 13;
      let pushX = 0;
      let pushY = 0;
      if (pointer) {
        const dx = x - pointer.x;
        const dy = y - pointer.y;
        const distance = Math.hypot(dx, dy);
        if (distance > 0 && distance < interactionRadius) {
          const force = (1 - distance / interactionRadius) * 46 / distance;
          pushX = dx * force;
          pushY = dy * force;
        }
      }

      // 逐帧靠近目标偏移，移开鼠标后同样平滑归位。
      particle.dx += (pushX - particle.dx) * .13;
      particle.dy += (pushY - particle.dy) * .13;
      context.globalAlpha = .42 + Math.sin(wave) * .12 + particle.radius * .07;
      context.beginPath();
      context.arc(x + particle.dx, y + particle.dy, particle.radius, 0, Math.PI * 2);
      context.fill();
    }
  };

  function syncAnimation() {
    // 首屏离开视口或标签页进入后台时，取消绘制和下一帧调度。
    if (!inView || document.hidden || width <= 0 || height <= 0) {
      cancelAnimationFrame(frame);
      frame = 0;
      pointer = null;
    } else if (!frame) {
      lastDraw = performance.now() - frameInterval;
      frame = requestAnimationFrame(draw);
    }
  }

  const visibility = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    syncAnimation();
  });
  visibility.observe(hero);

  const size = new ResizeObserver(([entry]) => {
    ({width, height} = entry.contentRect);
    // 限制高分屏的画布像素量，粒子的位置与大小仍按 CSS 像素计算。
    const scale = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);
    syncAnimation();
  });
  size.observe(canvas);

  function move(event: PointerEvent) {
    if (!frame || event.pointerType !== 'mouse') return;
    const bounds = canvas.getBoundingClientRect();
    pointer = {x: event.clientX - bounds.left, y: event.clientY - bounds.top};
  }

  function leave() {
    pointer = null;
  }

  document.addEventListener('visibilitychange', syncAnimation);
  hero.addEventListener('pointermove', move, {passive: true});
  hero.addEventListener('pointerleave', leave);
  return () => {
    cancelAnimationFrame(frame);
    visibility.disconnect();
    size.disconnect();
    document.removeEventListener('visibilitychange', syncAnimation);
    hero.removeEventListener('pointermove', move);
    hero.removeEventListener('pointerleave', leave);
    context.clearRect(0, 0, width, height);
  };
}
