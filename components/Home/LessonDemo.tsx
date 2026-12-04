'use client';

import {useId, useState, type FormEvent} from 'react';
import {ArrowRight, FileText} from 'lucide-react';
import {useAccountSession} from '@/components/Account/AccountSession';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Select} from '@/components/ui/select';
import type {HomeMessages} from '@/i18n/messages';

type Copy = HomeMessages['lessonBuilder'];

const fieldNames = ['audience', 'level', 'goal', 'topic'] as const;
type Field = typeof fieldNames[number];

export default function LessonDemo({copy}: {copy: Copy}) {
  const {phase, user} = useAccountSession();
  const id = useId();
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState<Field[]>([]);

  function clearFeedback(field: Field) {
    setSubmitted(false);
    setErrors(current => current.filter(error => error !== field));
  }

  // Radix 下拉会将选值放入 FormData，和文本框统一检查，错误定位到可见控件。
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const missing = fieldNames.filter(field => !String(data.get(field) ?? '').trim());
    setErrors(missing);
    setSubmitted(missing.length === 0);
    if (missing.length) document.getElementById(id + '-' + missing[0])?.focus();
  }

  function fieldProps(name: Field) {
    const fieldId = id + '-' + name;
    const invalid = errors.includes(name);
    return {id: fieldId, name, required: true, 'aria-invalid': invalid,
      'aria-describedby': invalid ? fieldId + '-error' : undefined};
  }

  function fieldError(name: Field) {
    return errors.includes(name) && <p id={id + '-' + name + '-error'} className="text-sm text-destructive">{copy.required}</p>;
  }

  // 与首页导航共享当前会话，只在已确认没有会话时提示登录下载。
  const downloadNote = user ? copy.downloadSignedIn : phase === 'ready' ? copy.downloadSignedOut : null;

  return <section id="materials" className="grid items-start gap-x-[clamp(32px,6vw,88px)] gap-y-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]"
    aria-labelledby="materials-title">
    <div className="lg:pt-5">
      <h2 id="materials-title" className="text-balance text-[clamp(30px,3.6vw,50px)] font-bold leading-tight tracking-tight">{copy.title}</h2>
      <p className="mt-3 max-w-[39ch] text-pretty leading-relaxed text-brand-muted">{copy.description}</p>
      {downloadNote && <p className="mt-5 flex items-start gap-2 text-sm text-brand-muted">
        <FileText size={16} className="mt-0.5 shrink-0" aria-hidden="true"/>{downloadNote}
      </p>}
    </div>

    {/* 接口接入前只反馈表单状态，已输入的内容继续留在页面中。 */}
    <form className="grid min-w-0 gap-5 rounded-2xl bg-brand-soft p-[clamp(18px,3vw,36px)]" noValidate onSubmit={submit}>
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor={id + '-audience'}>{copy.audienceLabel}</Label>
          <Select id={id + '-audience'} name="audience" placeholder={copy.chooseAudience} options={copy.audiences}
            className="h-11" required invalid={errors.includes('audience')}
            describedBy={fieldProps('audience')['aria-describedby']} onValueChange={() => clearFeedback('audience')}/>
          {fieldError('audience')}
        </div>
        <div className="grid gap-2">
          <Label htmlFor={id + '-level'}>{copy.levelLabel}</Label>
          <Select id={id + '-level'} name="level" placeholder={copy.chooseLevel} options={copy.levels}
            className="h-11" required invalid={errors.includes('level')}
            describedBy={fieldProps('level')['aria-describedby']} onValueChange={() => clearFeedback('level')}/>
          {fieldError('level')}
        </div>
      </div>
      <div className="grid gap-2">
        <Label htmlFor={id + '-goal'}>{copy.goalLabel}</Label>
        <Input {...fieldProps('goal')} className="h-11 bg-background" placeholder={copy.goalPlaceholder}
          maxLength={160} onChange={() => clearFeedback('goal')}/>
        {fieldError('goal')}
      </div>
      <div className="grid gap-2">
        <Label htmlFor={id + '-topic'}>{copy.topicLabel}</Label>
        <Input {...fieldProps('topic')} className="h-11 bg-background" placeholder={copy.topicPlaceholder}
          maxLength={160} onChange={() => clearFeedback('topic')}/>
        {fieldError('topic')}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="lg" className="h-11 font-semibold">{copy.generate}<ArrowRight size={16} aria-hidden="true"/></Button>
        {submitted && <p role="status" className="text-sm text-brand-muted">{copy.previewNote}</p>}
      </div>
    </form>
  </section>;
}
