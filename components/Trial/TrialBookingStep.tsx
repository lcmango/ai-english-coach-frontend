'use client';

import {useLayoutEffect, useRef, useState} from 'react';
import {ArrowLeft} from 'lucide-react';
import Link from 'next/link';
import {useAccountSession} from '@/components/Account/AccountSession';
import type {AccountMessages} from '@/i18n/messages';
import type {TrialCopy} from './trialUtils';
import {trialStyles} from './trialStyles';
import {useAvailability, useTrialBooking} from '@/stores/trialStore';
import type {TrialBooking, TrialNeeds, TrialSlot, Tutor} from '@/types/trial';
import AccountLoginDialog from '@/components/Account/AccountLoginDialog';
import TrialSchedule from './TrialSchedule';
import TrialQuotaStatus from './TrialQuotaStatus';
import {useTrialQuota} from './TrialQuotaProvider';
import TutorAvatar from './TutorAvatar';

// 独立预约步骤负责读取排期和提交。月历仅展示接口数据，登录时继续保留同一时段。
export default function TrialBookingStep({tutor, needs, locale, copy, account, onBack, onBooked, slotId, onSlotChange}: {
  tutor: Tutor; needs: TrialNeeds; locale: string; copy: TrialCopy; account: AccountMessages;
  slotId?: string; onSlotChange: (id?: string) => void;
  onBack: () => void; onBooked: (booking: TrialBooking) => void;
}) {
  const {result, retry} = useAvailability(tutor.id);
  const {busy, submit} = useTrialBooking();
  const {phase, user, retrySession} = useAccountSession();
  const accountId = phase === 'ready' ? user?.id : undefined;
  const {result: quota, retry: refreshQuota} = useTrialQuota();
  const quotaNeedsLogin = quota.phase === 'failed' && quota.status === 401;
  const needsLogin = (phase === 'ready' && !user) || quotaNeedsLogin;
  const quotaExhausted = quota.phase === 'ready' && quota.data.remaining === 0;
  // 登录学员等额度查询完成后再提交；查询失败时提供重试，401 则允许重新登录。
  const confirmDisabled = phase !== 'ready' ||
    Boolean(accountId && !quotaNeedsLogin && (quota.phase !== 'ready' || quotaExhausted));
  const confirmButton = useRef<HTMLButtonElement>(null);
  const submissionScope = useRef(0);
  // 刷新或切换语言后，只允许从这位老师最新的可约列表恢复时段，不自动提交。
  const selected = result.phase === 'ready' ? result.data.find(slot => slot.id === slotId) ?? null : null;
  const unavailable = slotId && result.phase === 'ready' && !selected;
  const [showLogin, setShowLogin] = useState(false);
  const [notice, setNotice] = useState<'expired' | 'bookingError' | null>(null);
  const [quotaConflictAccount, setQuotaConflictAccount] = useState<string>();

  useLayoutEffect(() => () => {
    // 账号变更或退出排期后，旧请求仍可能在服务器完成，但回执不能打开当前界面。
    submissionScope.current += 1;
  }, [accountId]);

  function choose(slot: TrialSlot | null) {
    onSlotChange(slot?.id);
    setNotice(null);
  }

  function refreshSlots() {
    // 预约被占用或开始时间已过，清除旧 UUID 后重新请求。
    onSlotChange();
    setNotice('expired');
    retry();
  }

  async function confirm() {
    if (!selected || busy || showLogin || confirmDisabled) return;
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
    const scope = submissionScope.current;
    const response = await submit(selected.id, needs);
    if (!response) return;
    // 即使提交期间离开排期，服务端也可能预约成功，仍需让全站旧额度失效。
    if (response.booking || response.quotaExhausted) refreshQuota();
    if (scope !== submissionScope.current) return;
    if (response.booking) onBooked(response.booking);
    else if (response.status === 401) {
      refreshQuota();
      setShowLogin(true);
    }
    else if (response.quotaExhausted) {
      // 可能是另一页面刚预约成功。保留时段，避免误报该时段已被占用。
      setQuotaConflictAccount(accountId);
    } else if (response.status === 404 || response.status === 409) refreshSlots();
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
    {phase === 'failed' && <div className="mb-4">
      <p role="alert">{account.unavailable}</p>
      <button type="button" className={trialStyles.trialTextButton} onClick={retrySession}>{account.retry}</button>
    </div>}
    {accountId && <div className="mb-4">
      {quotaConflictAccount === accountId && quota.phase === 'loading' && <p role="alert">{copy.quotaExhausted}</p>}
      <TrialQuotaStatus result={quota} copy={copy} retry={() => {
        setQuotaConflictAccount(undefined);
        refreshQuota();
      }}
        onLogin={() => setShowLogin(true)} loginLabel={account.login}/>
      {quotaExhausted && <Link className={trialStyles.trialTextButton + ' mt-2'}
        href={'/' + locale + '/bookings'}>{copy.myBookings}</Link>}
    </div>}
    {(notice || unavailable) && <p role="alert">{copy[notice ?? 'expired']}</p>}
    {result.phase === 'loading' && <p role="status">{copy.loading}</p>}
    {result.phase === 'failed' && <>
      <p role="alert">{result.status === 404 ? copy.tutorUnavailable : copy.unavailable}</p>
      {result.status !== 404 && <button type="button" className={trialStyles.trialTextButton} onClick={retry}>{copy.retry}</button>}
    </>}
    {result.phase === 'ready' && (result.data.length === 0 ? <p>{copy.scheduleEmpty}</p> :
      <TrialSchedule slots={result.data} selected={selected} copy={copy} locale={locale}
        disabled={busy} busy={busy} needsLogin={needsLogin} confirmDisabled={confirmDisabled} confirmButton={confirmButton}
        onSelect={choose} onConfirm={() => void confirm()}/>)}
    <AccountLoginDialog open={showLogin} onOpenChange={setShowLogin}
      title={copy.loginToBook} description={copy.loginToBookNote} closeLabel={copy.close}
      account={account} locale={locale} onAuthenticated={() => {
        setQuotaConflictAccount(undefined);
        setShowLogin(false);
        // 重新登录同一个账号时 ID 不变，也要重新查询。
        refreshQuota();
      }}
      onCloseFocus={() => confirmButton.current?.focus({preventScroll: true})}/>
  </div>;
}
