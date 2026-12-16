import {useId, useRef, useState} from 'react';
import {AudioLines, BookOpen, PenTool} from 'lucide-react';
import type {ListeningMessages} from '@/i18n/messages';
import {durations, levels, type ListeningInput} from '@/types/listening';
import {createListening} from '@/services/listeningService';
import {Button} from '@/components/ui/button';
import {Label} from '@/components/ui/label';
import {Select} from '@/components/ui/select';
import {Textarea} from '@/components/ui/textarea';

function Choice({label, values, value, change, zero}: {
  label: string; values: (string | number)[]; value: number | string; change: (value: string) => void; zero?: string;
}) {
  const id = useId();
  // Select 按对象键的枚举顺序展示。加前缀避免整数键排到 0.5、1.5 分钟之前。
  const options = Object.fromEntries(values.map(item => [
    'option-' + item, item === 0 && zero ? zero : String(item),
  ]));
  return <div className="grid min-w-0 gap-2">
    <Label htmlFor={id}>{label}</Label>
    <Select id={id} className="h-11 bg-background" placeholder={label} options={options}
      value={'option-' + value} onValueChange={key => change(key.slice('option-'.length))}/>
  </div>;
}

export default function ListeningForm({copy, onCreated}: {copy: ListeningMessages; onCreated: (ticket: string) => void}) {
  const contentId = useId();
  const [mode, setMode] = useState<ListeningInput['mode']>('create');
  // 两种输入独立保存，切换模式时不会把主题误当成英文原文。
  const [drafts, setDrafts] = useState({create: '', verbatim: ''});
  const [level, setLevel] = useState('A2');
  const [minutes, setMinutes] = useState(1.5);
  const [speakers, setSpeakers] = useState(2);
  const [count, setCount] = useState(5);
  const [state, setState] = useState<'idle' | 'sending' | 'error'>('idle');
  const locked = useRef(false);
  const content = drafts[mode];
  const creating = mode === 'create';

  async function submit() {
    // 同步锁覆盖 React 更新 disabled 前的重复提交窗口。
    if (locked.current || !content.trim()) return;
    locked.current = true;
    setState('sending');
    try {
      const {ticket} = await createListening({mode, content, level, duration_minutes: minutes,
        speaker_count: speakers, question_count: count});
      onCreated(ticket);
    } catch {
      locked.current = false;
      setState('error');
    }
  }

  return <form onSubmit={event => {event.preventDefault(); void submit();}}>
    <fieldset disabled={state === 'sending'} className="grid min-w-0 gap-6">
      <div className="grid grid-cols-2 rounded-xl bg-brand-soft p-1">
        {(['create', 'verbatim'] as const).map(key => <Button type="button" variant="ghost" key={key} aria-pressed={mode === key}
          className="h-11 rounded-lg px-1 text-sm font-semibold text-brand-muted aria-pressed:bg-brand-panel aria-pressed:text-brand-accent aria-pressed:shadow-sm"
          onClick={() => setMode(key)}>
          {key === 'create' ? <PenTool size={16} aria-hidden="true"/> : <BookOpen size={16} aria-hidden="true"/>}{copy[key]}
        </Button>)}
      </div>
      <div>
        <div className="grid gap-2">
          <Label htmlFor={contentId}>{creating ? copy.topic : copy.text}</Label>
          <Textarea id={contentId} rows={5} required maxLength={10000} value={content} placeholder={creating ? copy.placeholder : copy.paste}
            onChange={event => setDrafts({...drafts, [mode]: event.target.value})}/>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-brand-muted">
          {creating && !content && <>{copy.examples}{copy.examplesList.map(text =>
            <Button type="button" variant="secondary" size="sm" key={text} className="rounded-lg text-xs"
              onClick={() => setDrafts({...drafts, create: text})}>{text}</Button>)}</>}
          <span className="ml-auto tabular-nums">{content.length} / 10000</span>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Choice label={copy.level} values={levels} value={level} change={setLevel}/>
        <Choice label={copy.count} values={Array.from({length: 21}, (_, i) => i)} value={count} zero={copy.none} change={v => setCount(Number(v))}/>
        {creating && <>
          <Choice label={copy.duration} values={durations} value={minutes} change={v => setMinutes(Number(v))}/>
          <Choice label={copy.speakers} values={[1,2,3,4,5,6]} value={speakers} change={v => setSpeakers(Number(v))}/>
        </>}
      </div>
      <div className="grid gap-3 text-center">
        <Button type="submit" size="lg" disabled={!content.trim() || state === 'sending'} className="h-11 rounded-lg font-semibold">
          <AudioLines size={20}/>{state === 'sending' ? copy.sending : copy.start}
        </Button>
        <p className="text-xs text-brand-muted">{copy.cost}</p>
        {state === 'error' && <p role="alert" className="text-sm text-(--danger)">{copy.uncertain}</p>}
      </div>
    </fieldset>
  </form>;
}
