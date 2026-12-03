'use client';

import {homeStyles} from './homeStyles';
import {useEffect, useState} from 'react';
import {BookOpen, Sparkles} from 'lucide-react';
import type {HomeMessages} from '@/i18n/messages';

type Copy = Pick<HomeMessages, 'demo' | 'demoText' | 'options' | 'lessons' | 'exercises' | 'generate' | 'generating' | 'preview'>;

// 教材生成演示使用本地样例。选择当前场景后，点击按钮更新预览。
export default function LessonDemo({copy}: {copy: Copy}) {
  const [selected, setSelected] = useState(0);
  const [result, setResult] = useState(0);
  const [pending, setPending] = useState(false);

  // 播放短暂的生成反馈，切换语言或离开页面时清除计时器。
  useEffect(() => {
    if (!pending) return;
    const timer = window.setTimeout(() => {setResult(selected); setPending(false);}, 850);
    return () => window.clearTimeout(timer);
  }, [pending, selected]);

  return <section id="materials" className={`[scroll-margin-top:28px] rounded-[28px] grid [grid-template-columns:minmax(0,_1fr)_minmax(0,_1fr)]
    items-start gap-[20px_42px] [padding:clamp(24px,_4.4vw,_60px)]
    [background:radial-gradient(ellipse_at_75%_0%,_#26614a60,_transparent_65%),_#0e2a22]
    [&_h2]:[margin:8px_0] [&_h2]:text-[clamp(27px,_3.6vw,_52px)] [&_h2]:leading-[1.08] [&_h2]:font-[730]
    [&_h2]:tracking-[-.035em] max-[720.01px]:grid-cols-1`} aria-labelledby="demo-title">
    <div>
      <span className="grid place-items-center w-10 h-10 mb-[13px] rounded-[13px] bg-[#90ffc622] text-brand-mint"><Sparkles size={22} aria-hidden="true"/></span>
      <h2 id="demo-title">{copy.demo}</h2>
      <p className={homeStyles.sub}>{copy.demoText}</p>
      <fieldset disabled={pending} className={`flex flex-wrap gap-2 mt-5 [&_span]:block [&_span]:[padding:7px_13px] [&_span]:rounded-full
        [&_span]:bg-[#a3f5cc11] [&_span]:text-[#c0ddd0] [&_span]:cursor-pointer [&_span]:text-[13px]
        [&_input:checked+span]:bg-[#a3f5cc34] [&_input:checked+span]:text-brand-mint`}>
        <legend className="sr-only">{copy.demoText}</legend>
        {copy.options.map((label, index) => <label key={label}>
          <input className="sr-only" type="radio" name="scenario" checked={selected === index} onChange={() => setSelected(index)}/>
          <span>{label}</span>
        </label>)}
      </fieldset>
    </div>
    <div>
      <div className={"relative overflow-hidden flex gap-[14px] items-center min-h-[125px] mb-[14px] [padding:17px] rounded-[16px] bg-[#071f19] [&_svg]:flex-none [&_svg]:text-brand-mint [&_span]:text-brand-muted [&_span]:text-[13px] [&_p]:text-brand-muted [&_p]:text-[13px] [&_h3]:[margin:4px_0] [&_h3]:font-[680]" +  (pending ? ' loading' : '')} role="status">
        <BookOpen size={21} aria-hidden="true"/>
        {pending ? <p>{copy.generating}</p> : <div><span>{copy.preview}</span><h3>{copy.lessons[result]}</h3><p>{copy.exercises[result]}</p></div>}
      </div>
      <button type="button" className={homeStyles.primary} disabled={pending} onClick={() => setPending(true)}>{copy.generate}<Sparkles size={17} aria-hidden="true"/></button>
    </div>
  </section>;
}
