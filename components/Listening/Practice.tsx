import {useRef, useState} from 'react';
import {Check, Headphones, RotateCcw, Volume2} from 'lucide-react';
import {optionLetter, type Exercise, type Line, type Review} from '@/types/listening';
import type {ListeningMessages} from '@/i18n/messages';
import {gradeListening} from '@/services/listeningService';
import {panel, primary, subtle} from './styles';

function timestamp(seconds: number) {
  return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
}

function timed(line: Line | null | undefined): line is Line & {start: number; end: number} {
  return !!line && line.start !== null && line.end !== null && line.start >= 0 && line.end > line.start;
}

export default function Practice({exercise, ticket, copy}: {
  exercise: Exercise; ticket: string; copy: ListeningMessages;
}) {
  const {questions} = exercise;
  const [answers, setAnswers] = useState<string[]>(() => questions.map(() => ''));
  const [review, setReview] = useState<Review | null>(null);
  const [state, setState] = useState<'idle' | 'sending' | 'error'>('idle');
  const [audioError, setAudioError] = useState(false);
  const [active, setActive] = useState(-1);
  const audio = useRef<HTMLAudioElement>(null);
  const segment = useRef<Line | null>(null);
  const answered = answers.filter(Boolean).length;

  async function submit() {
    setState('sending');
    try {
      setReview(await gradeListening(ticket, answers));
      setState('idle');
      window.scrollTo({top: 0, behavior: 'instant'});
    } catch {
      setState('error');
    }
  }

  // 原文和题目依据共用同一播放器。单句播完解除限制，之后可以继续整段播放。
  function replay(line: Line) {
    const player = audio.current;
    if (!player || !timed(line)) return;
    segment.current = line;
    player.currentTime = line.start;
    void player.play().catch(error => {
      if (error.name !== 'AbortError') setAudioError(true);
    });
  }

  function sync(player: HTMLAudioElement) {
    if (!review) return;
    const time = player.currentTime;
    const line = segment.current;
    if (timed(line) && (time >= line.end || time < line.start - 0.05)) {
      segment.current = null;
      if (time >= line.end && !player.seeking) player.pause();
    }
    setActive(review.lines.findIndex(item => timed(item) && time >= item.start && time < item.end));
  }

  return <div className="grid items-start gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
    <section className={panel + ' lg:sticky lg:top-24'}>
      <Headphones className="mb-4 text-brand-accent"/>
      <h1 className="mb-5 text-xl font-bold wrap-anywhere" lang="en">{exercise.title}</h1>
      <audio ref={audio} controls preload="metadata" src={exercise.audio} className="w-full"
        onError={() => setAudioError(true)} onPlaying={() => setAudioError(false)}
        onTimeUpdate={event => sync(event.currentTarget)}/>
      {audioError && <p role="alert" className="mt-3 text-sm text-(--danger)">{copy.audioError}</p>}
      {review && <>
        {!!questions.length && <p className="mt-5 rounded-xl bg-status-success-bg p-4 font-bold text-status-success">
          {copy.score} · {review.score} / {questions.length}
        </p>}
        <button className={subtle + ' mt-3'} onClick={() => {
          segment.current = null;
          audio.current?.pause();
          if (audio.current) audio.current.currentTime = 0;
          setActive(-1);
          setReview(null);
          setAnswers(questions.map(() => ''));
        }}><RotateCcw size={16}/>{copy.again}</button>
      </>}
    </section>
    <div className="grid min-w-0 gap-5">
      {review && <section className={panel}>
        <h2 className="font-bold">{copy.transcript}</h2>
        {review.lines.length ? <>
          <p className="my-3 text-sm text-brand-muted">{copy.hint}</p>
          <div className="max-h-80 overflow-y-auto" lang="en">
            {review.lines.map((line, i) => <button key={i} disabled={!timed(line)} aria-current={active === i}
              className="flex w-full gap-3 rounded-xl p-3 text-left leading-7 hover:bg-brand-soft disabled:cursor-default disabled:opacity-100 aria-[current=true]:bg-brand-action aria-[current=true]:text-brand-on-action"
              onClick={() => replay(line)}>
              {timed(line) && <span className="font-mono text-sm leading-7">{timestamp(line.start)}</span>}
              <span className="wrap-anywhere"><strong>{line.speaker}</strong> {line.text}</span>
            </button>)}
          </div>
        </> : <p className="mt-4 whitespace-pre-line" lang="en">{review.transcript}</p>}
      </section>}
      {questions.map(({question, options}, i) => {
        const solution = review?.solutions[i];
        return <section key={i} className={panel}>
          <fieldset disabled={!!review || state === 'sending'} lang="en" className="min-w-0">
            <legend className="mb-4 font-semibold wrap-anywhere">{i + 1}. {question}</legend>
            <div className="grid gap-2">
              {options.map((text, j) => {
                const letter = optionLetter(j);
                const correct = solution?.answer === letter;
                const chosen = answers[i] === letter;
                const color = correct ? 'border-status-success bg-status-success-bg text-status-success'
                  : chosen && review ? 'border-(--danger) text-(--danger)'
                  : chosen ? 'border-brand-accent bg-brand-action/20' : 'border-brand-line hover:bg-brand-soft';
                return <label key={letter}>
                  <input className="sr-only" type="radio" name={'question-' + i} value={letter} checked={chosen}
                    onChange={() => setAnswers(answers.map((value, index) => index === i ? letter : value))}/>
                  <span className={'flex items-center gap-3 rounded-xl border p-3 wrap-anywhere ' + color + (review ? '' : ' cursor-pointer')}>
                    <strong>{letter}</strong>{text}{correct && <Check size={18} className="ml-auto shrink-0"/>}
                  </span>
                </label>;
              })}
            </div>
          </fieldset>
          {solution && review && <div className="mt-5 grid gap-2 text-sm leading-6">
            <strong>{copy.your} {answers[i]} · {copy.answer} {solution.answer}</strong>
            <p className="text-brand-muted">{copy.explain} · <span lang="zh">{solution.explanation}</span></p>
            <div className="flex flex-wrap gap-3">
              {solution.lines?.map(index => {
                // 接口返回从零开始的句子下标，缺失时间戳时保留文字解析。
                const line = review.lines[index];
                return timed(line) && <button key={index} className={subtle} onClick={() => replay(line)}>
                  <Volume2 size={16}/>{copy.evidence} {timestamp(line.start)}
                </button>;
              })}
            </div>
          </div>}
        </section>;
      })}
      {!review && <button className={primary} disabled={answered !== questions.length || state === 'sending'} onClick={submit}>
        {state === 'sending' ? copy.sending : questions.length ? copy.submit + ' · ' + answered + '/' + questions.length : copy.show}
      </button>}
      {state === 'error' && <p role="alert" className="text-(--danger)">{copy.gradeError}</p>}
    </div>
  </div>;
}
