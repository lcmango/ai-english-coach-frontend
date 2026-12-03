'use client';

import {trialStyles} from './trialStyles';
import {useMemo, useState} from 'react';
import {CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Clock3} from 'lucide-react';
import {dateKey, formatSlotTime, type TrialCopy} from './trialUtils';
import type {TrialSlot} from '@/types/trial';

// 快捷时段和月历使用同一批后端时段，以设备本地日期展示，以 UUID 保存选择。
export default function TrialSchedule({slots, selected, locale, copy, disabled, busy, onSelect, onConfirm}: {
  slots: TrialSlot[]; selected: TrialSlot | null; locale: string; copy: TrialCopy; disabled: boolean; busy: boolean;
  onSelect: (slot: TrialSlot | null) => void; onConfirm: () => void;
}) {
  const start = (slot: TrialSlot) => new Date(slot.starts_at);
  const byDay = useMemo(() => {
    const days = new Map<string, TrialSlot[]>();
    for (const slot of slots) {
      const key = dateKey(new Date(slot.starts_at));
      const times = days.get(key) ?? [];
      times.push(slot);
      days.set(key, times);
    }
    return days;
  }, [slots]);
  // 父组件仅在接口返回非空时挂载月历；刷新结果时重新基于首个可约日初始化。
  const [day, setDay] = useState(() => dateKey(start(slots[0])));
  const [month, setMonth] = useState(() => start(slots[0]));
  const [expanded, setExpanded] = useState(false);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const monthStart = new Date(month.getFullYear(), month.getMonth(), 1);
  // 月历周一开头，把周日的索引 0 换成最后一列的索引 6。
  const firstOffset = (monthStart.getDay() + 6) % 7;
  const dayCount = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const monthKey = dateKey(monthStart).slice(0, 7);
  const firstMonth = dateKey(start(slots[0])).slice(0, 7);
  const lastMonth = dateKey(start(slots[slots.length - 1])).slice(0, 7);
  const quickTimes = Array.from(byDay.values()).slice(0, 3).map((times, index) => times[index % times.length]);
  const dateLabel = (date: Date) => date.toLocaleDateString(locale, {month: 'short', day: 'numeric', weekday: 'short'});

  function chooseTime(slot: TrialSlot) {
    onSelect(slot);
    setDay(dateKey(start(slot)));
    setMonth(start(slot));
  }

  // 翻月时同步右侧日期和时段，并清空旧月份的选择。
  function changeMonth(direction: number) {
    const next = new Date(month.getFullYear(), month.getMonth() + direction, 1);
    const prefix = dateKey(next).slice(0, 7);
    const firstDate = Array.from(byDay.keys()).find(key => key.startsWith(prefix));
    if (!firstDate) return;
    setMonth(next);
    setDay(firstDate);
    onSelect(null);
  }

  return <section className={`[&_h3]:flex [&_h3]:items-center [&_h3]:text-[clamp(19px,_2.15vw,_27px)] [&_h3]:font-bold
    [&_h3]:[margin:12px_0_4px] [&_h3]:gap-2 [&_fieldset]:[margin-block:16px] [&_legend]:font-[650]
    [&_legend]:text-[14px] [&_legend]:[margin-block:5px]
    [&_button[aria-pressed=true]]:[background:var(--green)] [&_button[aria-pressed=true]]:text-white dark:[&_button[aria-pressed=true]]:text-emerald-950
    [&_button[aria-pressed=true]]:font-[650] [&_.trial-times]:self-start [&_.trial-times]:grid
    [&_.trial-times]:gap-[5px] [&_.trial-times]:[margin:0]`}>
    <h3><CalendarDays size={20}/>{copy.schedule}</h3>
    <p className={trialStyles.trialMuted}>{copy.scheduleNote} · {copy.zone} {zone}</p>
    <fieldset><legend>{copy.quick}</legend><div className={`flex flex-wrap gap-2 [&_button]:[padding:9px_15px] [&_button]:bg-[#eff4ed] dark:[&_button]:bg-emerald-950 [&_button]:rounded-[10px]
      [&_button]:text-[13px] [&_strong]:block [&_strong]:font-[650]`}>
      {quickTimes.map(time => <button key={time.id} aria-pressed={selected?.id === time.id} disabled={disabled} onClick={() => chooseTime(time)}>
        {dateLabel(start(time))}<strong>{formatSlotTime(time, locale)}</strong></button>)}
    </div></fieldset>
    <button className={trialStyles.trialTextButton} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      <CalendarDays size={16}/>{expanded ? copy.calendarHide : copy.calendar}<ChevronDown size={14}/></button>
    {expanded && <div className="grid [grid-template-columns:1.3fr_1fr] gap-[18px] [margin-block:12px] [padding:18px] bg-[#f5f8f2] dark:bg-[#142f27] rounded-[15px] max-[650.01px]:grid-cols-1">
      <div className="trial-month">
        <div className="flex justify-between items-center mb-[10px] [&_button]:[padding:5px]">
          <button aria-label={copy.prevMonth} disabled={disabled || monthKey <= firstMonth} onClick={() => changeMonth(-1)}><ChevronLeft size={18}/></button>
          <strong>{monthStart.toLocaleDateString(locale, {year: 'numeric', month: 'long'})}</strong>
          <button aria-label={copy.nextMonth} disabled={disabled || monthKey >= lastMonth} onClick={() => changeMonth(1)}><ChevronRight size={18}/></button>
        </div>
        <div className={`grid [grid-template-columns:repeat(7,minmax(0,1fr))] text-center gap-[3px] [&_small]:text-[12px]
          [&_small]:text-[color:var(--quiet)] [&_button]:min-h-[34px] [&_button]:bg-white dark:[&_button]:bg-emerald-950
          [&_button]:rounded-[7px] [&_button:disabled]:[background:transparent]
          [&_button:disabled]:[opacity:.43]`}>
          {Array.from({length: 7}, (_, i) => <small key={'weekday' + i}>{new Date(2024, 0, i + 1).toLocaleDateString(locale, {weekday: 'narrow'})}</small>)}
          {Array.from({length: firstOffset}, (_, i) => <span key={'pad' + i}/>)}
          {Array.from({length: dayCount}, (_, i) => {
            const date = new Date(month.getFullYear(), month.getMonth(), i + 1);
            const key = dateKey(date);
            return <button key={key} disabled={disabled || !byDay.has(key)} aria-pressed={day === key} aria-label={dateLabel(date)}
              onClick={() => {setDay(key); onSelect(null);}}>{i + 1}</button>;
          })}
        </div>
      </div>
      <fieldset className="trial-times [&_button]:[padding:9px_15px] [&_button]:bg-[#eff4ed] dark:[&_button]:bg-emerald-950 [&_button]:rounded-[10px] [&_button]:text-[13px]"><legend>{copy.available} · {day.slice(5)}</legend>
        {(byDay.get(day) ?? []).map(time => <button key={time.id} aria-pressed={time.id === selected?.id} disabled={disabled} onClick={() => chooseTime(time)}>{formatSlotTime(time, locale)}</button>)}
      </fieldset>
    </div>}
    <div className={`flex items-center justify-between gap-3 [border-top:1px_solid_var(--line)] mt-[15px] pt-4
      [&_span]:flex [&_span]:items-center [&_span]:gap-2 [&_span]:text-[color:var(--quiet)]
      [&_span]:text-[13px] max-[650.01px]:items-start max-[650.01px]:flex-col`}><span>{selected && <><Clock3 size={16}/>{dateLabel(start(selected))} · {formatSlotTime(selected, locale)}</>}</span>
      <button className={trialStyles.trialPrimary} disabled={selected === null || disabled} onClick={onConfirm}>{busy ? copy.bookingBusy : copy.confirm}</button>
    </div>
  </section>;
}
