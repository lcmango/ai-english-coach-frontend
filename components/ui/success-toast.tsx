'use client';

import {createContext, useContext, useState, type ReactNode} from 'react';
import {CircleCheck} from 'lucide-react';
import {Toast} from 'radix-ui';

const SuccessToastContext = createContext<((message: string) => void) | null>(null);

export function SuccessToastProvider({children, label}: {children: ReactNode; label: string}) {
  const [toast, setToast] = useState<{id: number; message: string}>();

  function notify(message: string) {
    // 重复文案也要重新播报并重新计时，页面之间共用同一个提示区域。
    setToast(current => ({id: (current?.id ?? 0) + 1, message}));
  }

  return <SuccessToastContext value={notify}>
    <Toast.Provider label={label} duration={4000}>
      {children}
      {toast && <Toast.Root key={toast.id} type="foreground" onOpenChange={open => {
        if (!open) setToast(current => current?.id === toast.id ? undefined : current);
      }} className="flex items-center gap-2.5 rounded-2xl bg-brand-panel py-2.5 ps-3 pe-4 text-sm font-medium text-foreground shadow-md">
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-status-success-bg text-status-success">
          <CircleCheck aria-hidden="true" className="size-4"/>
        </span>
        <Toast.Title>{toast.message}</Toast.Title>
      </Toast.Root>}
      {/* 窄屏导航占两行，给提示留出更大的上边距。 */}
      <Toast.Viewport label={label} className="pointer-events-none fixed inset-x-4 top-24 z-[70] grid justify-items-center max-[760px]:top-28"/>
    </Toast.Provider>
  </SuccessToastContext>;
}

export function useSuccessToast() {
  const notify = useContext(SuccessToastContext);
  if (!notify) throw new Error('SuccessToastProvider is required');
  return notify;
}
