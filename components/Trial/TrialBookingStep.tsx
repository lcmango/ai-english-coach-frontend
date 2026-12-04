'use client';

import {useRef, useState} from 'react';
import {ArrowLeft} from 'lucide-react';
import {useAccountSession} from '@/components/Account/AccountSession';
import type {AccountMessages} from '@/i18n/messages';
import type {TrialCopy} from './trialUtils';
import {trialStyles} from './trialStyles';
import {useAvailability, useTrialBooking} from '@/stores/trialStore';
import type {TrialBooking, TrialNeeds, TrialSlot, Tutor} from '@/types/trial';
import AccountLoginDialog from '@/components/Account/AccountLoginDialog';
import TrialSchedule from './TrialSchedule';
import TutorAvatar from './TutorAvatar';

// 独立预约步骤负责读取排期和提交。月历仅展示接口数据，登录时继续保留同一时段。
export default function TrialBookingStep({tutor, needs, locale, copy, account, onBack, onBooked}: {
  tutor: Tutor; needs: TrialNeeds; locale: string; copy: TrialCopy; account: AccountMessages;
  onBack: () => void; onBooked: (booking: TrialBooking) => void;
}) {
  const {result, retry} = useAvailability(tutor.id);
  const {busy, submit} = useTrialBooking();
  const {phase, user} = useAccountSession();
  const needsLogin = phase === 'ready' && !user;
  const confirmButton = useRef<HTMLButtonElement>(null);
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
    // 已知是访客时直接打开登录框；提交返回 401 时也走同一流程，处理会话过期。
    if (needsLogin) {
      setShowLogin(true);
      return;
    }
    const response = await submit(selected.id, needs);
    if (!response) return;
    if (response.booking) onBooked(response.booking);
    else if (response.status === 401) setShowLogin(true);
    else if (response.status === 404 || response.status === 409) refreshSlots();
    else setNotice('bookingError');
  }

  // 顾问标题栏已有底部留白，排期入口单独收紧顶部间距。
  return <div className="px-[clamp(19px,_3.4vw,_42px)] pb-[clamp(19px,_3.4vw,_42px)] pt-2">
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
        disabled={busy} busy={busy} needsLogin={needsLogin} confirmButton={confirmButton}
        onSelect={choose} onConfirm={() => void confirm()}/>)}
    <AccountLoginDialog open={showLogin} onOpenChange={setShowLogin}
      title={copy.loginToBook} description={copy.loginToBookNote} closeLabel={copy.close}
      account={account} locale={locale} onAuthenticated={() => setShowLogin(false)}
      onCloseFocus={() => confirmButton.current?.focus({preventScroll: true})}/>
  </div>;
}
