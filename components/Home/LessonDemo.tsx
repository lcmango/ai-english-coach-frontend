'use client';

import {useEffect, useId, useRef, useState, type FormEvent} from 'react';
import Link from 'next/link';
import LessonSettings, {splitItems, type SettingsTab} from './LessonSettings';
import {defaultSettings, validSchedule} from '@/lib/textbook';
import {Tabs} from 'radix-ui';
import {useMaterialsEntry} from './useMaterialsEntry';
import LessonChat from './LessonChat';
import {ArrowRight, FileText, MessageCircleMore, SlidersHorizontal} from 'lucide-react';
import {useAccountSession} from '@/components/Account/AccountSession';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Select} from '@/components/ui/select';
import AccountLoginDialog from '@/components/Account/AccountLoginDialog';
import BookStatus from '@/components/Textbook/BookStatus';
import {useTextbook} from '@/stores/useTextbook';
import type {BookInput, BookSettings} from '@/types/textbook';
import type {HomeMessages, TrialMessages, AccountMessages} from '@/i18n/messages';

type Copy = HomeMessages['lessonBuilder'];

const emptyDraft = {audienceKey: '', levelKey: '', goal: '', topic: ''};
const fieldNames = ['audience', 'level', 'goal', 'topic'] as const;
type Field = typeof fieldNames[number];

export default function LessonDemo({copy, locale, trial, account}: {
  copy: Copy; locale: string; trial: TrialMessages; account: AccountMessages;
}) {
  const {phase, user} = useAccountSession();
  const id = useId();
  const [mode, setMode] = useState('chat');
  const book = useTextbook({owner: user?.id, source: 'home'});
  const locked = book.busy || book.running;
  const t = copy.advanced;
  const defaults = defaultSettings(locale);
  const [settings, setSettings] = useState(defaults);
  const [settingsError, setSettingsError] = useState<{tab: SettingsTab}>();
  const [draft, setDraft] = useState(emptyDraft);
  const [pending, setPending] = useState<BookInput>();
  const submitButton = useRef<HTMLButtonElement>(null);
  const [errors, setErrors] = useState<Field[]>([]);

  // 导航进入默认打开 AI 对话。只清理已入库的任务，不丢弃未提交的表单草稿。
  useMaterialsEntry(() => {
    setMode('chat');
    if (book.job && !book.busy && book.job.status !== 'failed') {
      book.reset();
      setDraft(emptyDraft);
      setSettings(defaults);
    }
  });

  // 访客登录后继续提交，切换账号时清空上一位用户的输入。
  const previousUser = useRef(user?.id);
  useEffect(() => {
    if (previousUser.current && previousUser.current !== user?.id) {
      setDraft(emptyDraft);
      setSettings(defaultSettings(locale));
      setSettingsError(undefined);
      setErrors([]);
    }
    previousUser.current = user?.id;
  }, [user?.id, locale]);
  function changeSettings(next: BookSettings) {
    if (locked) return;
    if (book.job || book.error) book.reset();
    setSettingsError(undefined);
    setSettings(next);
  }

  function edit(field: Field, value: string) {
    // 修改需求意味着开始新教材，原教材仍可从「我的教材」下载。
    if (locked) return;
    if (book.job || book.error) book.reset();
    const key = field === 'audience' || field === 'level' ? field + 'Key' : field;
    setDraft(current => ({...current, [key]: value}));
    setErrors(current => current.filter(error => error !== field));
  }

  // 用受控表单的值校验，避免下拉框的隐藏输入尚未同步。
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked) return;
    const data = {audience: draft.audienceKey, level: draft.levelKey, goal: draft.goal, topic: draft.topic};
    const goals = draft.goal.split(/[；;]+/).map(goal => goal.trim()).filter(Boolean);
    const missing = fieldNames.filter(field => field === 'goal' ? !goals.length : !data[field].trim());
    setErrors(missing);

    if (missing.length) {
      document.getElementById(id + '-' + missing[0])?.focus();
      return;
    }
    const {chapters, minutes, pages, language, style, figures, mode, customStyle, customFigures} = settings;
    const target = pages === '' ? undefined : Number(pages);
    // 每次提交都定位到首个错误，即使用户已切换标签或收起设置。
    const errorTab = !validSchedule(chapters, Number(minutes), target) ? 'schedule'
      : style === 'custom' && !customStyle.trim() ? 'content'
      : figures === 'custom' && !customFigures.trim() ? 'appearance' : undefined;
    if (errorTab) {
      setSettingsError({tab: errorTab});
      return;
    }

    // 提交给模型的是明确的教学指令，教材语言独立于界面语言。
    const pendingPoint = new FormData(event.currentTarget).get('pendingPoint');
    const keyPoints = [...new Set([...settings.points, ...splitItems(String(pendingPoint ?? ''))])];
    // 若失败后补填了知识点，创建新会话，避免重试时复用旧需求。
    if (book.error === 'submit' && keyPoints.length !== settings.points.length) book.reset();
    const fields: BookInput = {
      mode,
      requirements: {
        audience: copy.audiences[draft.audienceKey as keyof Copy['audiences']],
        level: copy.levels[draft.levelKey as keyof Copy['levels']],
        goals,
        topic: draft.topic.trim(), key_points: keyPoints,
        chapter_count: chapters, lesson_minutes: Number(minutes), target_pages: target,
        language: {zh: '简体中文', en: 'English', both: '简体中文 / English'}[language],
        style: style === 'custom' ? customStyle.trim() : t.styles[style],
        figure_preference: figures === 'custom' ? customFigures.trim() : t.figureOptions[figures],
        include_exercises: settings.exercises, proficiency: settings.proficiency.trim() || undefined,
        purpose: settings.purpose.trim() || undefined, extra_notes: settings.notes.trim() || undefined,
      },
    };
    // 输入框中的最后一个知识点也属于本次提交，重新定制时继续显示。
    if (keyPoints.length !== settings.points.length) changeSettings({...settings, points: keyPoints});
    if (user) void book.generate(user.id, fields);
    else setPending(fields);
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

  // 生成中、完成后均展示本次配置。实际页数优先于用户预期页数。
  const pages = book.job?.pages ?? settings.pages;
  const summary = [
    settings.chapters + ' ' + (settings.chapters === 1 ? t.lesson : t.lessons),
    settings.minutes && settings.minutes + ' ' + t.min, t.languages[settings.language],
    t.modes[settings.mode], pages && pages + ' ' + t.pageUnit,
    settings.exercises ? t.withExercises : t.withoutExercises,
  ].filter(Boolean).join(' · ');
  const showingTask = locked || book.job?.status === 'succeeded';

  // 与首页导航共享当前会话，只在已确认没有会话时提示登录生成。
  const downloadNote = user ? copy.downloadSignedIn : phase === 'ready' ? copy.downloadSignedOut : null;

  return <section id="materials" className="grid w-full gap-5"
    aria-labelledby="materials-title">
    <div className="text-center">
      <h2 id="materials-title" className="text-balance text-[clamp(28px,3.4vw,44px)] font-bold leading-tight tracking-tight">{copy.title}</h2>
    </div>
    {/* 两个入口分别保存草稿，切换时不卸载正在收取流式回复的对话。 */}
    <Tabs.Root value={mode} onValueChange={setMode} className="grid min-w-0 gap-6">
      <Tabs.List aria-labelledby="materials-title" className="mx-auto inline-grid max-w-full grid-cols-2 gap-1 rounded-lg bg-brand-soft p-1">
        {(['chat', 'form'] as const).map(mode => {
          const Icon = mode === 'chat' ? MessageCircleMore : SlidersHorizontal;
          return <Tabs.Trigger key={mode} value={mode}
            className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-4 text-sm font-medium text-brand-muted outline-none transition-colors hover:text-brand-accent focus-visible:outline-none data-[state=active]:bg-brand-panel data-[state=active]:font-semibold data-[state=active]:text-brand-accent data-[state=active]:shadow-xs sm:px-5">
            <Icon size={15}/>{copy.advisor[mode]}
          </Tabs.Trigger>;
        })}
      </Tabs.List>
      <Tabs.Content value="chat" forceMount className="min-w-0 data-[state=inactive]:hidden">
        <LessonChat copy={copy} account={account} trial={trial} locale={locale}/>
      </Tabs.Content>
      <Tabs.Content value="form" forceMount className="grid w-full gap-5 data-[state=inactive]:hidden">
        <div className="text-center">
          <p className="mx-auto max-w-2xl text-balance leading-relaxed text-brand-muted">{copy.description}</p>
          {downloadNote && <p className="mt-2 flex justify-center items-start gap-2 text-sm text-brand-muted">
            <FileText size={16} className="mt-0.5 shrink-0" aria-hidden="true"/>{downloadNote}
          </p>}
        </div>

        {/* 登录弹窗保留原表单。登录成功后继续刚才的提交，取消时不创建任务。 */}
        <AccountLoginDialog open={Boolean(pending)} onOpenChange={open => {if (!open) setPending(undefined);}}
          title={copy.generate} description={trial.textbook.login} closeLabel={trial.close} account={account} locale={locale}
          onAuthenticated={user => {
            if (pending) void book.generate(user.id, pending);
            setPending(undefined);
          }} onCloseFocus={() => submitButton.current?.focus()}/>
        <form className="grid min-w-0 gap-5 rounded-xl border-brand-line bg-brand-soft p-5 shadow-sm sm:p-8" noValidate onSubmit={submit}>
          {showingTask ? <>
            <h3 className="text-xl font-semibold wrap-anywhere">{book.job?.title || draft.topic || copy.title}</h3>
            {!book.checking && !book.error && <p className="text-sm leading-6 text-brand-muted">{summary}</p>}
            {book.job?.status === 'succeeded' && <p role="status" className="font-semibold">{t.ready}</p>}
            <div className="grid justify-items-start"><BookStatus book={book} copy={trial.textbook}/></div>
            <div className="flex flex-wrap items-center gap-4 text-sm font-semibold text-brand-accent">
              {book.job?.status === 'succeeded' && <button type="button" className="hover:underline" onClick={book.reset}>{t.revise}</button>}
              <Link href={'/' + locale + '/textbooks'} className="inline-flex items-center gap-1 hover:underline">{t.library}<ArrowRight size={15}/></Link>
            </div>
          </> : <>
            <div className="grid items-start gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor={id + '-audience'}>{copy.audienceLabel}</Label>
                <Select id={id + '-audience'} name="audience" placeholder={copy.chooseAudience} options={copy.audiences}
                  className="h-11" disabled={locked} required invalid={errors.includes('audience')}
                  describedBy={fieldProps('audience')['aria-describedby']} value={draft.audienceKey} onValueChange={value => edit('audience', value)}/>
                {fieldError('audience')}
              </div>
              <div className="grid gap-2">
                <Label htmlFor={id + '-level'}>{copy.levelLabel}</Label>
                <Select id={id + '-level'} name="level" placeholder={copy.chooseLevel} options={copy.levels}
                  className="h-11" disabled={locked} required invalid={errors.includes('level')}
                  describedBy={fieldProps('level')['aria-describedby']} value={draft.levelKey} onValueChange={value => edit('level', value)}/>
                {fieldError('level')}
              </div>
              <div className="grid gap-2">
                <Label htmlFor={id + '-goal'}>{copy.goalLabel}</Label>
                <Input {...fieldProps('goal')} className="h-11 bg-background" placeholder={copy.goalPlaceholder}
                  disabled={locked} maxLength={160} value={draft.goal} onChange={event => edit('goal', event.target.value)}/>
                {fieldError('goal')}
              </div>
              <div className="grid gap-2">
                <Label htmlFor={id + '-topic'}>{copy.topicLabel}</Label>
                <Input {...fieldProps('topic')} className="h-11 bg-background" placeholder={copy.topicPlaceholder}
                  disabled={locked} maxLength={160} value={draft.topic} onChange={event => edit('topic', event.target.value)}/>
                {fieldError('topic')}
              </div>
            </div>
            <LessonSettings copy={t} value={settings} defaults={defaults} onChange={changeSettings} error={settingsError}/>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm leading-6 text-brand-muted">{summary}</p>
              <Button ref={submitButton} type="submit" size="lg"
                disabled={phase === 'checking'} className="h-11 shrink-0 px-6 font-semibold">
                {book.job?.status === 'failed' || book.error === 'submit' ? account.retry : copy.generate}
                <ArrowRight size={16} aria-hidden="true"/>
              </Button>
            </div>
            <BookStatus book={book} copy={trial.textbook}/>
          </>}
        </form>
      </Tabs.Content>
    </Tabs.Root>
  </section>;
}
