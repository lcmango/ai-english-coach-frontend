import Link from 'next/link';
import {useMyBookings} from '@/stores/trialStore';
import LessonDetailsCard from './LessonDetailsCard';
import TutorAvatar from './TutorAvatar';
import {trialStyles} from './trialStyles';
import {isUpcomingBooking, type TrialCopy} from './trialUtils';

// 骨架和实际摘要共用容器尺寸，额度和预约请求先后返回时不会先出现一个较矮的提示条。
const summaryPanel = trialStyles.trialBody +
  ' grid min-h-[340px] content-start gap-4 rounded-3xl border border-brand-line bg-brand-panel sm:min-h-[320px]';

export function TrialBookingSummarySkeleton({label}: {label: string}) {
  return <section className={summaryPanel} aria-busy="true">
    <span className="sr-only" role="status">{label}</span>
    <div aria-hidden="true" className="grid gap-4 motion-safe:animate-pulse">
      <div className="flex h-10 items-center justify-between gap-4">
        <div className="h-5 w-28 rounded bg-brand-soft"/>
        <div className="h-9 w-24 rounded-full bg-brand-soft"/>
      </div>
      <div className="grid gap-3 rounded-2xl border border-brand-line p-4">
        <div className="h-4 w-20 rounded bg-brand-soft"/>
        <div className="flex items-center gap-3">
          <div className="size-12 shrink-0 rounded-full bg-brand-soft"/>
          <div className="grid gap-2">
            <div className="h-4 w-20 rounded bg-brand-soft"/>
            <div className="h-3 w-28 rounded bg-brand-soft"/>
          </div>
        </div>
        <div className="border-t border-brand-line pt-3">
          <div className="h-4 w-40 max-w-full rounded bg-brand-soft"/>
        </div>
      </div>
    </div>
  </section>;
}

export default function TrialBookingSummary({accountId, copy, locale}: {
  accountId: string; copy: TrialCopy; locale: string;
}) {
  const {result, retry} = useMyBookings(accountId);
  if (result.phase === 'loading') return <TrialBookingSummarySkeleton label={copy.loading}/>;
  const now = Date.now();
  // 额度可能被历史预约占用。只从服务端记录中选最早一节尚未结束的有效预约。
  const next = result.phase === 'ready'
    ? result.data.filter(booking => isUpcomingBooking(booking, now))
      .sort((a, b) => Date.parse(a.slot.starts_at) - Date.parse(b.slot.starts_at))[0]
    : undefined;

  return <section className={summaryPanel} aria-labelledby="trial-summary-title">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 id="trial-summary-title" className="text-lg font-semibold">{copy.trialBookingSummary}</h2>
      <Link className={trialStyles.trialPrimary} href={'/' + locale + '/bookings'}>{copy.myBookings}</Link>
    </div>
    {result.phase === 'failed' && <div className="flex flex-wrap items-center gap-2">
      <p role="alert" className="text-sm text-brand-muted">{copy.unavailable}</p>
      <button type="button" className={trialStyles.trialTextButton} onClick={retry}>{copy.retry}</button>
    </div>}
    {next && <LessonDetailsCard booking={next} avatar={<TutorAvatar tutor={next.tutor}/>} name={next.tutor.name}
      subject={[copy.trialLesson, copy.goals[next.needs.goal]].filter(Boolean).join(' · ')}
      copy={copy} locale={locale} now={now} nextLesson meetingNote={copy.meetingNote}/>}
    {result.phase === 'ready' && !next && <div className="rounded-xl bg-brand-soft px-4 py-3">
      <p className="text-sm font-medium">{copy.bookingsUpcomingEmpty}</p>
      <p className="mt-1 text-sm text-brand-muted">{copy.quotaExhausted}</p>
    </div>}
  </section>;
}
