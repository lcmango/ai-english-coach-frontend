'use client';

import {X} from 'lucide-react';
import {Dialog} from 'radix-ui';
import StudentAccount from './StudentAccount';
import {Button} from '@/components/ui/button';
import type {AuthUser} from '@/types/auth';
import type {AccountMessages} from '@/i18n/messages';

// 预约入口共用登录弹窗，登录后的去向由各入口决定。
export default function AccountLoginDialog({open, onOpenChange, title, description, closeLabel,
  account, locale, onAuthenticated, onCloseFocus}: {
  open: boolean; onOpenChange: (open: boolean) => void;
  title: string; description: string; closeLabel: string;
  account: AccountMessages; locale: string;
  onAuthenticated: (user: AuthUser) => void; onCloseFocus: () => void;
}) {
  return <Dialog.Root open={open} onOpenChange={onOpenChange}>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50"/>
      <Dialog.Content className="fixed left-1/2 top-1/2 z-[51] grid max-h-[calc(100dvh_-_32px)] w-[calc(100%_-_32px)] max-w-md -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto overscroll-contain rounded-2xl bg-card p-5 text-card-foreground shadow-xl sm:p-6"
        onCloseAutoFocus={event => {
          // 由入口决定关闭后聚焦原按钮还是登录后出现的内容。
          event.preventDefault();
          onCloseFocus();
        }}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title>
            <Dialog.Description className="mt-1 text-sm text-muted-foreground">{description}</Dialog.Description>
          </div>
          <Dialog.Close asChild>
            <Button type="button" size="icon-sm" variant="ghost" aria-label={closeLabel}><X aria-hidden="true"/></Button>
          </Dialog.Close>
        </div>
        <StudentAccount copy={account} locale={locale} onAuthenticated={onAuthenticated}/>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
