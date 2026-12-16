import {useEffect, useId, useState} from 'react';
import {Tabs} from 'radix-ui';
import {Check, ChevronDown, Minus, Plus, SlidersHorizontal, X} from 'lucide-react';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Select} from '@/components/ui/select';
import type {HomeMessages} from '@/i18n/messages';
import type {BookSettings} from '@/types/textbook';

type Copy = HomeMessages['lessonBuilder']['advanced'];
const tabs = ['schedule', 'content', 'appearance'] as const;
export type SettingsTab = typeof tabs[number];
type Props = {
  copy: Copy; value: BookSettings; defaults: BookSettings;
  onChange: (value: BookSettings) => void; error?: {tab: SettingsTab};
};
const grid = 'grid gap-4 sm:grid-cols-2';
const panel = 'grid min-w-0 gap-4 data-[state=inactive]:hidden';
const input = 'h-11 bg-background';

// 知识点支持中英文分隔符和粘贴。未按回车的最后一项也会在提交时写入。
export function splitItems(text: string) {
  return [...new Set(text.split(/[，,；;\n]/).map(item => item.trim()).filter(Boolean))];
}

function Points({copy, points, change}: {copy: Copy; points: string[]; change: (points: string[]) => void}) {
  const [text, setText] = useState('');
  const id = useId();
  function commit() {
    const items = splitItems(text);
    if (items.length) change([...new Set([...points, ...items])]);
    setText('');
  }
  return <div className="grid gap-2">
    <Label htmlFor={id}>{copy.points}</Label>
    {!!points.length && <div className="flex flex-wrap gap-2">
      {points.map(point => <button key={point} type="button" aria-label={copy.remove + ' ' + point}
        className="inline-flex max-w-full items-center gap-1 rounded-full bg-brand-selected px-3 py-1 text-sm"
        onClick={() => change(points.filter(item => item !== point))}>
        <span className="wrap-anywhere">{point}</span><X size={14} className="shrink-0"/>
      </button>)}
    </div>}
    <div className="flex gap-2">
    <Input id={id} name="pendingPoint" className={input} placeholder={copy.pointsHint} value={text}
      onChange={event => setText(event.target.value)}
      onKeyDown={event => {
        if (event.key === 'Enter' && !event.nativeEvent.isComposing && event.nativeEvent.keyCode !== 229) {
          event.preventDefault();
          commit();
        }
      }}/>
      <button type="button" aria-label={copy.addPoint} disabled={!text.trim()} onClick={commit}
        className="grid size-11 shrink-0 place-items-center rounded-lg bg-brand-selected disabled:opacity-50">
        <Plus size={16}/>
      </button>
    </div>
  </div>;
}

// 用两种版式的缩略示意区分模式，不将示意图作为实际教材预览。
function PageSample({art}: {art: boolean}) {
  return <span aria-hidden="true" className="relative grid h-14 w-11 shrink-0 content-start gap-1 overflow-hidden rounded-md border border-brand-line bg-brand-panel p-1.5 shadow-sm">
    <span className="h-1 w-4/5 rounded-full bg-brand-accent"/>
    <span className={art ? 'absolute inset-x-0 bottom-0 h-10 overflow-hidden bg-brand-action/40' : 'relative my-0.5 h-4 overflow-hidden rounded-sm bg-brand-action/40'}>
      <span className="absolute top-0.5 right-1 size-2 rounded-full bg-brand-action"/>
      <span className="absolute -bottom-1 left-0 h-3/4 w-4/5 rotate-45 rounded-sm bg-brand-accent/60"/>
    </span>
    {!art && <><span className="h-0.5 bg-brand-muted/60"/><span className="h-0.5 w-2/3 bg-brand-muted/60"/></>}
  </span>;
}

export default function LessonSettings({copy: t, value: v, defaults, onChange, error}: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('schedule');
  useEffect(() => {
    if (!error) return;
    setOpen(true);
    setTab(error.tab);
  }, [error]);
  const [resetKey, setResetKey] = useState(0);
  const update = (patch: Partial<BookSettings>) => onChange({...v, ...patch});
  // 自定义说明归入对应下拉项，避免同一项设置被重复计数。
  const count = (Object.keys(defaults) as (keyof BookSettings)[]).filter(key =>
    key === 'points' ? v.points.length : key !== 'customStyle' && key !== 'customFigures' && v[key] !== defaults[key]).length;

  function select(key: 'language' | 'style' | 'figures', options: Record<string, string>) {
    return <div className="grid min-w-0 gap-2">
      <Label htmlFor={id + key}>{t[key]}</Label>
      <Select id={id + key} className={input} placeholder={t[key]} value={v[key]} options={options}
        onValueChange={value => {if (value in options) update({[key]: value});}}/>
    </div>;
  }

  function field(key: 'proficiency' | 'purpose' | 'customStyle' | 'customFigures', hint: string) {
    return <div className="grid gap-2">
      <Label htmlFor={id + key}>{t[key]}</Label>
      <Input id={id + key} className={input} value={v[key]} placeholder={hint}
        onChange={event => update({[key]: event.target.value})}/>
    </div>;
  }

  return <div className="border-y border-brand-line">
    <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}
      className="flex w-full items-center gap-2 py-4 text-sm font-semibold">
      <SlidersHorizontal size={17}/>{t.title}
      {count > 0 && <span className="rounded-full bg-brand-action px-2 text-xs text-brand-on-action">{count}</span>}
      <ChevronDown size={17} className={'ms-auto transition-transform ' + (open ? 'rotate-180' : '')}/>
    </button>
    <div id={id} hidden={!open}>
      <Tabs.Root value={tab} onValueChange={setTab} className="grid min-w-0 gap-5 pb-5">
        <Tabs.List aria-label={t.title} className="grid grid-cols-3 rounded-xl border border-brand-line bg-brand-panel p-1">
          {tabs.map(key => <Tabs.Trigger key={key} value={key}
            className="min-h-10 rounded-lg px-1 py-2 text-xs font-semibold text-brand-muted transition-colors hover:text-brand-accent data-[state=active]:bg-brand-action data-[state=active]:text-brand-on-action sm:px-3 sm:text-sm">
            {t[key]}
          </Tabs.Trigger>)}
        </Tabs.List>
        {/* 保留未激活面板，让尚未按回车的知识点仍能通过 FormData 提交。 */}
        <Tabs.Content forceMount value="schedule" className={panel}>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="grid gap-2">
              <span className="text-sm font-medium">{t.chapters}</span>
              <div className="flex h-11 items-center justify-between rounded-lg border border-input bg-background [&_button]:grid [&_button]:size-9 [&_button]:place-items-center [&_button:disabled]:opacity-30">
                <button type="button" aria-label={t.chapters + ' −1'} disabled={v.chapters <= 1} onClick={() => update({chapters: v.chapters - 1})}><Minus size={15}/></button>
                <output className="tabular-nums">{v.chapters}</output>
                <button type="button" aria-label={t.chapters + ' +1'} disabled={v.chapters >= 10} onClick={() => update({chapters: v.chapters + 1})}><Plus size={15}/></button>
              </div>
            </div>
            {(['minutes', 'pages'] as const).map(key => <div key={key} className="grid gap-2">
              <Label htmlFor={id + key}>{t[key]}</Label>
              <Input id={id + key} type="number" inputMode="numeric" min={key === 'minutes' ? 1 : 2}
                className={input} value={v[key]} placeholder={key === 'pages' ? t.auto : '40'}
                onChange={event => update({[key]: event.target.value})}/>
            </div>)}
          </div>
        </Tabs.Content>
        <Tabs.Content forceMount value="content" className={panel}>
          <div className={grid}>{select('language', t.languages)}{select('style', t.styles)}</div>
          {v.style === 'custom' && field('customStyle', t.customStyle)}
          <Points key={resetKey} copy={t} points={v.points} change={points => update({points})}/>
          <div className={grid}>
            {field('proficiency', t.skillHint)}
            {field('purpose', t.purposeHint)}
          </div>
          <button type="button" role="switch" aria-checked={v.exercises} onClick={() => update({exercises: !v.exercises})}
            className="flex items-center justify-between text-sm font-medium">
            {t.exercises}<span className={'rounded-full p-1 w-11 ' + (v.exercises ? 'bg-brand-action' : 'bg-brand-muted/50')}>
              <span className={'block size-4 rounded-full bg-brand-on-action shadow-sm transition-transform ' + (v.exercises ? 'translate-x-5' : '')}/>
            </span>
          </button>
        </Tabs.Content>
        <Tabs.Content forceMount value="appearance" className={panel}>
          <div className={grid}>
            {(['html', 'image_pages'] as const).map(mode => <button key={mode} type="button" aria-pressed={v.mode === mode}
              onClick={() => update({mode})} className="relative flex items-center gap-3 rounded-xl border border-brand-line bg-brand-panel p-3 text-start aria-pressed:border-brand-accent aria-pressed:bg-brand-action/15">
              <PageSample art={mode === 'image_pages'}/>
              <span className="grid gap-1 pe-2 text-sm font-semibold">{t.modes[mode]}
                <span className="text-xs font-normal text-brand-muted">{mode === 'html' ? t.standard : t.illustrated}</span>
              </span>
              {v.mode === mode && <Check size={14} className="absolute top-2 right-2 text-brand-accent"/>}
            </button>)}
          </div>
          {select('figures', t.figureOptions)}
          {v.figures === 'custom' && field('customFigures', t.customFigures)}
          <Label htmlFor={id + 'notes'}>{t.notes}</Label>
          <textarea id={id + 'notes'} rows={3} placeholder={t.notesHint} value={v.notes}
            onChange={event => update({notes: event.target.value})}
            className="-mt-2 w-full resize-y rounded-lg border border-input bg-background p-3 text-sm placeholder:text-brand-muted"/>
        </Tabs.Content>
        <button type="button" onClick={() => {setResetKey(key => key + 1); onChange(defaults);}}
          className="justify-self-start text-sm font-semibold text-brand-accent hover:underline">{t.reset}</button>
      </Tabs.Root>
    </div>
    {error && <p role="alert" className="pb-4 text-sm text-destructive">{error.tab === 'content' ? t.customStyle
      : error.tab === 'appearance' ? t.customFigures : t.invalid}</p>}
  </div>;
}
