'use client';

import {styles} from '@/lib/ui-styles';
import {useState} from 'react';
import {CalendarCheck, Copy, Link as LinkIcon} from 'lucide-react';
import {timeRange, type Booking, type TrialCopy} from '@/lib/trial';
import {teachers} from '@/lib/teachers';
import LessonPreview from './LessonPreview';

// 回执和分享文本使用相同的日期、时区和教师。本地演示只复制摘要，不生成虚构会议号。
export default function BookingReceipt({booking, copy, locale, onRestart}: {
  booking: Booking; copy: TrialCopy; locale: string; onRestart: () => void;
}) {
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [share, setShare] = useState<'idle' | 'copied' | 'manual'>('idle');
  const date = new Date(booking.time).toLocaleDateString(locale, {year: 'numeric', month: 'long', day: 'numeric', weekday: 'long'});
  const slot = date + ' · ' + timeRange(booking.time, locale);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const teacher = teachers[booking.teacher];
  const goal = copy.goals[booking.needs.goal!];
  const text = [copy.success, teacher.name + ' · ' + goal, slot, zone, copy.outlineTitle,
    copy.phrases[booking.needs.goal!], copy.outlinePace[booking.needs.level!], copy.resultNote].join('\n');
  async function copyBooking() {
    try { await navigator.clipboard.writeText(text); setShare('copied'); }
    catch { setShare('manual'); }
  }
  return <section className={`[padding:clamp(19px,_3.4vw,_42px)] [&_h2]:text-[clamp(23px,_3vw,_36px)] [&_h2]:font-[720]
    [&_h2]:mt-[10px] [&_[role=status]]:mt-[9px] [&_[role=status]]:text-[color:var(--green)]
    [&_[role=status]]:text-[14px]`}>
    <span className="grid place-items-center w-[43px] h-[43px] rounded-[15px] w-[50px] h-[50px] bg-[#d5efde] text-[color:var(--green)]"><CalendarCheck size={27}/></span><h2>{copy.success}</h2>
    <p className={styles.trialMuted}>{copy.resultNote}</p>
    <div className={`[&_p]:text-[color:var(--quiet)] [&_p]:text-[13px] [margin:20px_0] [padding:16px_20px] bg-[#f2f7ef]
      rounded-[16px] [&_dl]:grid [&_dl]:[grid-template-columns:auto_1fr] [&_dl]:gap-[5px_15px]
      [&_dl]:text-[14px] [&_dt]:text-[color:var(--quiet)]`}>
      <div className="flex items-center [margin-block:14px] gap-3 mt-[0]"><span className={styles.trialAvatar} style={{backgroundImage: 'url(/images/' + teacher.portrait + '.webp)'}}/>
        <div><strong>{teacher.name}</strong><p>{goal} · 25 {copy.minutes}</p></div></div>
      <dl><dt>{copy.slotLabel}</dt><dd>{slot}</dd><dt>{copy.zone}</dt><dd>{zone}</dd></dl>
      <p className="flex items-center gap-2 text-[color:var(--quiet)] text-[13px] mt-4 pt-3 [border-top:1px_solid_var(--line)]"><LinkIcon size={16}/><span><strong>{copy.meeting}</strong><br/>{copy.meetingNote}</span></p>
    </div>
    <div className={styles.trialChips}><button className={styles.trialPrimary} onClick={copyBooking}><Copy size={16}/>{copy.share}</button>
      <button className={styles.trialSecondary} aria-expanded={outlineOpen} onClick={() => setOutlineOpen(!outlineOpen)}>{copy.outline}</button>
      <button className={styles.trialSecondary} onClick={onRestart}>{copy.again}</button></div>
    {outlineOpen && <LessonPreview view="outline" needs={booking.needs} teacher={booking.teacher} copy={copy}/>}
    <div role="status">{share === 'copied' && copy.copied}</div>
    {share === 'manual' && <label className="[&_textarea]:block [&_textarea]:w-full [&_textarea]:h-[110px] [&_textarea]:[padding:8px] [&_textarea]:[border:1px_solid_var(--line)]">{copy.copyHelp}<textarea readOnly value={text} onFocus={event => event.currentTarget.select()}/></label>}
  </section>;
}
