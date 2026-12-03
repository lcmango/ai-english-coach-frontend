'use client';

import {useState} from 'react';
import {ArrowLeft} from 'lucide-react';
import StudentAccount from '@/components/Account/StudentAccount';
import type {AccountMessages} from '@/i18n/messages';
import type {TrialCopy} from './trialUtils';
import {trialStyles} from './trialStyles';
import {useAvailability, useTrialBooking} from '@/stores/trialStore';
import type {TrialBooking, TrialNeeds, TrialSlot, Tutor} from '@/types/trial';
import TrialSchedule from './TrialSchedule';
import TutorAvatar from './TutorAvatar';

// 独立预约步骤负责读取排期和提交。月历仅展示接口数据，登录时继续保留同一时段。
export default function TrialBookingStep({tutor, needs, locale, copy, account, onBack, onBooked}: {
  tutor: Tutor; needs: TrialNeeds; locale: string; copy: TrialCopy; account: AccountMessages;
  onBack: () => void; onBooked: (booking: TrialBooking) => void;
}) {
  const {result, retry} = useAvailability(tutor.id);
  const {busy, submit} = useTrialBooking();
  const [selected, setSelected] = useState<TrialSlot | null>(null);
  const [showLogin, setShowLogin] = useState(false);
  const [notice, setNotice] = useState<'expired' | 'bookingError' | null>(null);

  function choose(slot: TrialSlot | null) {
    setSelected(slot);
    setNotice(null);
  }

  function refreshSlots() {
    // 预约被占用或开始时间已过，清除旧 UUID 后重新请求。
    setSelected(null);
    setNotice('expired');
    retry();
  }

  async function confirm() {
    if (!selected || busy || showLogin) return;
    if (new Date(selected.starts_at).getTime() <= Date.now()) {
      refreshSlots();
      return;
    }
    setNotice(null);
    const response = await submit(selected.id, needs);
    if (!response) return;
    if (response.booking) onBooked(response.booking);
    else if (response.status === 401) setShowLogin(true);
    else if (response.status === 404 || response.status === 409) refreshSlots();
    else setNotice('bookingError');
  }

  return <div className={trialStyles.trialBody}>
    <button type="button" className={trialStyles.trialTextButton} disabled={busy || showLogin} onClick={onBack}>
      <ArrowLeft size={16}/>{copy.changeTeacher}
    </button>
    <div className="my-4 flex items-center gap-3">
      <TutorAvatar tutor={tutor}/>
      <div><strong>{tutor.name}</strong>{tutor.bio && <p className={trialStyles.trialMuted}>{tutor.bio}</p>}</div>
    </div>
    {notice && <p role="alert">{copy[notice]}</p>}
    {result.phase === 'loading' && <p role="status">{copy.loading}</p>}
    {result.phase === 'failed' && <>
      <p role="alert">{result.status === 404 ? copy.tutorUnavailable : copy.unavailable}</p>
      {result.status !== 404 && <button type="button" className={trialStyles.trialTextButton} onClick={retry}>{copy.retry}</button>}
    </>}
    {result.phase === 'ready' && (result.data.length === 0 ? <p>{copy.scheduleEmpty}</p> :
      <TrialSchedule slots={result.data} selected={selected} copy={copy} locale={locale}
        disabled={busy || showLogin} busy={busy} onSelect={choose} onConfirm={() => void confirm()}/>)}
    {showLogin && <div className="mt-4 grid gap-2">
      <h3 className="text-lg font-semibold">{copy.loginToBook}</h3>
      <StudentAccount copy={account} locale={locale} onAuthenticated={() => setShowLogin(false)}/>
      <button type="button" className={trialStyles.trialTextButton} onClick={() => setShowLogin(false)}>{copy.close}</button>
    </div>}
  </div>;
}
