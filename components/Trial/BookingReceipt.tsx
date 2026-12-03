'use client';

import Link from 'next/link';
import {trialStyles} from './trialStyles';
import {useState} from 'react';
import {CalendarCheck, Copy, Link as LinkIcon} from 'lucide-react';
import {formatSlot, meetingLink, type TrialCopy} from './trialUtils';
import type {TrialBooking} from '@/types/trial';
import TutorAvatar from './TutorAvatar';
import LessonPreview from './LessonPreview';

// 预约回执使用后端确认的老师、需求和时间。分享摘要省略私人入会链接。
export default function BookingReceipt({booking, copy, locale, onRestart}: {
  booking: TrialBooking; copy: TrialCopy; locale: string;
  onRestart?: () => void;
}) {
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [share, setShare] = useState<'idle' | 'copied' | 'manual'>('idle');
  const slot = formatSlot(booking.slot, locale);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const teacher = booking.tutor;
  const goal = copy.goals[booking.needs.goal];
  const meeting = booking.status === 'confirmed' ? meetingLink(booking.meeting_url) : null;
  const duration = (Date.parse(booking.slot.ends_at) - Date.parse(booking.slot.starts_at)) / 60000;
  const text = [copy.success, teacher.name + ' · ' + goal, slot, zone, copy.outlineTitle,
    copy.phrases[booking.needs.goal], copy.outlinePace[booking.needs.level]].join('\n');
  async function copyBooking() {
    try { await navigator.clipboard.writeText(text); setShare('copied'); }
    catch { setShare('manual'); }
  }
  return <section className={`${onRestart ? trialStyles.trialBody : 'p-2'} [&_h2]:text-[clamp(23px,_3vw,_36px)] [&_h2]:font-[720]
    [&_h2]:mt-[10px] [&_[role=status]]:mt-[9px] [&_[role=status]]:text-[color:var(--green)]
    [&_[role=status]]:text-[14px]`}>
    {onRestart && <>
      <span className="grid size-[50px] place-items-center rounded-[15px] bg-[#d5efde] text-[color:var(--green)] dark:bg-emerald-900"><CalendarCheck size={27}/></span>
      <h2 role="status">{copy.success}</h2>
      <p className={trialStyles.trialMuted}>{copy.resultNote}</p>
    </>}
    <div className={`[&_p]:text-[color:var(--quiet)] [&_p]:text-[13px] [margin:20px_0] [padding:16px_20px] bg-[#f2f7ef] dark:bg-[#17352b]
      rounded-[16px] [&_dl]:grid [&_dl]:[grid-template-columns:auto_1fr] [&_dl]:gap-[5px_15px]
      [&_dl]:text-[14px] [&_dt]:text-[color:var(--quiet)]`}>
      <div className="flex items-center [margin-block:14px] gap-3 mt-[0]"><TutorAvatar tutor={teacher}/>
        <div><strong>{teacher.name}</strong><p>{goal} · {duration} {copy.minutes}</p></div></div>
      <dl><dt>{copy.slotLabel}</dt><dd>{slot}</dd><dt>{copy.zone}</dt><dd>{zone}</dd></dl>
      <p className="flex items-center gap-2 text-[color:var(--quiet)] text-[13px] mt-4 pt-3 [border-top:1px_solid_var(--line)]"><LinkIcon size={16}/><span><strong>{copy.meeting}</strong><br/>{meeting ? <a href={meeting} className="underline" target="_blank" rel="noopener noreferrer">{copy.join}</a> : copy.meetingNote}</span></p>
    </div>
    {onRestart && <div className={trialStyles.trialChips}><button className={trialStyles.trialPrimary} onClick={copyBooking}><Copy size={16}/>{copy.share}</button>
      <button className={trialStyles.trialSecondary} aria-expanded={outlineOpen} onClick={() => setOutlineOpen(!outlineOpen)}>{copy.outline}</button>
      <button className={trialStyles.trialSecondary} onClick={onRestart}>{copy.again}</button>
      <Link className={trialStyles.trialSecondary} href={'/' + locale + '/bookings'}>{copy.myBookings}</Link></div>}
    {outlineOpen && <LessonPreview view="outline" needs={booking.needs} tutorName={teacher.name} copy={copy}/>}
    <div role="status">{share === 'copied' && copy.copied}</div>
    {share === 'manual' && <label className="[&_textarea]:block [&_textarea]:w-full [&_textarea]:h-[110px] [&_textarea]:[padding:8px] [&_textarea]:[border:1px_solid_var(--line)]">{copy.copyHelp}<textarea readOnly value={text} onFocus={event => event.currentTarget.select()}/></label>}
  </section>;
}
