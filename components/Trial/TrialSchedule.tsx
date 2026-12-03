'use client';

import {styles} from '@/lib/ui-styles';
import {useMemo, useState} from 'react';
import {CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Clock3} from 'lucide-react';
import {availableSlots, dateKey, timeRange, type TrialCopy} from '@/lib/trial';

// 快捷时段和月历共享选中时间；确认时重新检查时间，避免提交刚刚过期的时段。
export default function TrialSchedule({teacher, locale, copy, onConfirm}: {
  teacher: number; locale: string; copy: TrialCopy; onConfirm: (time: number) => void;
}) {
  const [now, setNow] = useState(Date.now);
  const slots = useMemo(() => availableSlots(now, teacher), [now, teacher]);
  const byDay = useMemo(() => {
    const days = new Map<string, number[]>();
    slots.forEach(time => {
      const key = dateKey(new Date(time));
      const times = days.get(key) ?? [];
      times.push(time);
      days.set(key, times);
    });
    return days;
  }, [slots]);
  const [day, setDay] = useState(() => dateKey(new Date(slots[0])));
  const [month, setMonth] = useState(() => new Date(slots[0]));
  const [selected, setSelected] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [expired, setExpired] = useState(false);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const monthStart = new Date(month.getFullYear(), month.getMonth(), 1);
  // 月历周一开头，把周日的索引 0 换成最后一列的索引 6。
  const firstOffset = (monthStart.getDay() + 6) % 7;
  const dayCount = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const monthKey = dateKey(monthStart).slice(0, 7);
  const firstMonth = dateKey(new Date(slots[0])).slice(0, 7);
  const lastMonth = dateKey(new Date(slots[slots.length - 1])).slice(0, 7);
  const quickTimes = Array.from(byDay.values()).slice(0, 3).map((times, index) => times[index % times.length]);
  const dateLabel = (time: number) => new Date(time).toLocaleDateString(locale, {month: 'short', day: 'numeric', weekday: 'short'});

  function chooseTime(time: number) {
    setSelected(time);
    setDay(dateKey(new Date(time)));
    setMonth(new Date(time));
    setExpired(false);
  }

  // 翻月时同步右侧日期和时段，并清空旧月份的选择。
  function changeMonth(direction: number) {
    const next = new Date(month.getFullYear(), month.getMonth() + direction, 1);
    const prefix = dateKey(next).slice(0, 7);
    const firstDate = Array.from(byDay.keys()).find(key => key.startsWith(prefix));
    if (!firstDate) return;
    setMonth(next);
    setDay(firstDate);
    setSelected(null);
    setExpired(false);
  }

  function confirm() {
    if (selected === null) return;
    if (selected <= Date.now()) {
      const fresh = Date.now();
      const next = availableSlots(fresh, teacher)[0];
      setNow(fresh);
      setDay(dateKey(new Date(next)));
      setMonth(new Date(next));
      setSelected(null);
      setExpired(true);
      return;
    }
    onConfirm(selected);
  }

  return <section className={`[&_h3]:flex [&_h3]:items-center [&_h3]:text-[clamp(19px,_2.15vw,_27px)] [&_h3]:font-bold
    [&_h3]:[margin:12px_0_4px] [&_h3]:gap-2 [&_fieldset]:[margin-block:16px] [&_legend]:font-[650]
    [&_legend]:text-[14px] [&_legend]:[margin-block:5px]
    [&_button[aria-pressed=true]]:[background:var(--green)] [&_button[aria-pressed=true]]:text-white
    [&_button[aria-pressed=true]]:font-[650] [&_.trial-times]:self-start [&_.trial-times]:grid
    [&_.trial-times]:gap-[5px] [&_.trial-times]:[margin:0]`}>
    <h3><CalendarDays size={20}/>{copy.schedule}</h3>
    <p className={styles.trialMuted}>{copy.scheduleNote} · {copy.zone} {zone}</p>
    <fieldset><legend>{copy.quick}</legend><div className={`flex flex-wrap gap-2 [&_button]:[padding:9px_15px] [&_button]:bg-[#eff4ed] [&_button]:rounded-[10px]
      [&_button]:text-[13px] [&_strong]:block [&_strong]:font-[650]`}>
      {quickTimes.map(time => <button key={time} aria-pressed={selected === time} onClick={() => chooseTime(time)}>
        {dateLabel(time)}<strong>{timeRange(time, locale)}</strong></button>)}
    </div></fieldset>
    <button className={styles.trialTextButton} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      <CalendarDays size={16}/>{expanded ? copy.calendarHide : copy.calendar}<ChevronDown size={14}/></button>
    {expanded && <div className="grid [grid-template-columns:1.3fr_1fr] gap-[18px] [margin-block:12px] [padding:18px] bg-[#f5f8f2] rounded-[15px] max-[650.01px]:grid-cols-1">
      <div className="trial-month">
        <div className="flex justify-between items-center mb-[10px] [&_button]:[padding:5px]">
          <button aria-label={copy.prevMonth} disabled={monthKey <= firstMonth} onClick={() => changeMonth(-1)}><ChevronLeft size={18}/></button>
          <strong>{monthStart.toLocaleDateString(locale, {year: 'numeric', month: 'long'})}</strong>
          <button aria-label={copy.nextMonth} disabled={monthKey >= lastMonth} onClick={() => changeMonth(1)}><ChevronRight size={18}/></button>
        </div>
        <div className={`grid [grid-template-columns:repeat(7,minmax(0,1fr))] text-center gap-[3px] [&_small]:text-[12px]
          [&_small]:text-[color:var(--quiet)] [&_button]:min-h-[34px] [&_button]:bg-[#fff]
          [&_button]:rounded-[7px] [&_button:disabled]:[background:transparent]
          [&_button:disabled]:[opacity:.43]`}>
          {Array.from({length: 7}, (_, i) => <small key={'weekday' + i}>{new Date(2024, 0, i + 1).toLocaleDateString(locale, {weekday: 'narrow'})}</small>)}
          {Array.from({length: firstOffset}, (_, i) => <span key={'pad' + i}/>)}
          {Array.from({length: dayCount}, (_, i) => {
            const date = new Date(month.getFullYear(), month.getMonth(), i + 1);
            const key = dateKey(date);
            return <button key={key} disabled={!byDay.has(key)} aria-pressed={day === key} aria-label={dateLabel(date.getTime())}
              onClick={() => {setDay(key); setSelected(null); setExpired(false);}}>{i + 1}</button>;
          })}
        </div>
      </div>
      <fieldset className="trial-times [&_button]:[padding:9px_15px] [&_button]:bg-[#eff4ed] [&_button]:rounded-[10px] [&_button]:text-[13px]"><legend>{copy.available} · {day.slice(5)}</legend>
        {(byDay.get(day) ?? []).map(time => <button key={time} aria-pressed={time === selected} onClick={() => chooseTime(time)}>{timeRange(time, locale)}</button>)}
      </fieldset>
    </div>}
    <div className={`flex items-center justify-between gap-3 [border-top:1px_solid_var(--line)] mt-[15px] pt-4
      [&_span]:flex [&_span]:items-center [&_span]:gap-2 [&_span]:text-[color:var(--quiet)]
      [&_span]:text-[13px] max-[650.01px]:items-start max-[650.01px]:flex-col`}><span>{selected && <><Clock3 size={16}/>{dateLabel(selected)} · {timeRange(selected, locale)}</>}</span>
      <button className={styles.trialPrimary} disabled={selected === null} onClick={confirm}>{copy.confirm}</button>
    </div>
    {expired && <p role="alert">{copy.expired}</p>}
  </section>;
}
