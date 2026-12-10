'use client';

import {useAccountSession} from '@/components/Account/AccountSession';
import {Button} from '@/components/ui/button';
import type {AccountMessages} from '@/i18n/messages';
import MyBookings from './MyBookings';
import FormalLessons from './FormalLessons';
import TutorSchedule from './TutorSchedule';
import type {TrialCopy} from './trialUtils';
import {trialStyles} from './trialStyles';

export default function AccountBookings({copy, account, locale, preview}: {
  copy: TrialCopy; account: AccountMessages; locale: string; preview: boolean;
}) {
  const {user, phase, retrySession} = useAccountSession();

  if (preview) return <TutorSchedule key="preview" accountId="" copy={copy} locale={locale} preview/>;

  // 会话未确认时暂缓请求，避免老师先加载学生视图，或展示上一账号的课表。
  if (phase !== 'ready') return <section className="grid gap-3">
    <h1 className={trialStyles.courseHeading}>{copy.courseCenter}</h1>
    {phase === 'checking'
      ? <p role="status" className={trialStyles.courseListLoading}>{account.loading}</p>
      : <>
        <p role="alert" className="text-brand-muted">{account.unavailable}</p>
        <Button variant="outline" className="w-fit" onClick={retrySession}>{account.retry}</Button>
      </>}
  </section>;

  if (user?.is_tutor) return <TutorSchedule key={user.id} accountId={user.id} copy={copy} locale={locale}/>;
  if (user) return <div className="grid gap-5 sm:gap-6">
    <h1 className={trialStyles.courseHeading}>{copy.myBookings}</h1>
    <FormalLessons key={user.id} accountId={user.id} copy={copy} account={account} locale={locale}
      renderCourses={formal => <MyBookings copy={copy} account={account} locale={locale} hideHeading formal={formal}/>}/>
  </div>;
  return <MyBookings copy={copy} account={account} locale={locale}/>;
}
