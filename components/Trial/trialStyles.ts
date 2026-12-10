// 试听对话、排期和回执共用的 Tailwind 样式。
export const trialStyles = {
  courseHeading: 'text-2xl font-semibold tracking-tight sm:text-3xl',
  calendarToday: 'border border-brand-action-hover bg-brand-action/30 font-semibold text-foreground hover:bg-brand-action/50 hover:text-foreground dark:border-brand-action/45 dark:bg-brand-action/10 dark:text-brand-accent dark:hover:bg-brand-action/20 dark:hover:text-brand-accent',
  courseListLoading: 'grid min-h-40 place-items-center p-4 text-center text-sm text-brand-muted sm:min-h-56',
  // 师生端共用分段切换，键盘焦点与选中态都用背景区分。
  switchGroup: 'inline-flex w-fit flex-wrap gap-1 rounded-xl bg-brand-soft p-1',
  switchButton: 'inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:bg-brand-selected',
  switchActive: 'bg-brand-panel text-brand-accent shadow-xs',
  // 已预约状态使用成对的前景与背景色，避免在浅底上出现浅黄字。
  bookingConfirmedBadge: 'bg-brand-action text-brand-on-action dark:bg-brand-selected dark:text-brand-accent',
  // 师生端日历共用高亮：当前预约用暖黄实底，已结束或取消的课程用中性色。
  calendarBookingActive: 'border-brand-action bg-brand-action/55 text-brand-on-action hover:bg-brand-action/70 dark:bg-brand-action/28 dark:text-brand-accent dark:hover:bg-brand-action/35',
  calendarBookingInactive: 'border-brand-line bg-brand-soft text-brand-muted hover:bg-brand-selected',
  trialWrap: `trial-wrap w-[min(980px,_calc(100%_-_48px))] mx-auto max-[650.01px]:w-[calc(100%_-_28px)]`,
  trialPrimary: `trial-primary flex items-center justify-center gap-2 min-h-[39px] [padding:9px_17px] rounded-full
    bg-brand-action text-brand-on-action text-[14px] font-[680] enabled:hover:bg-brand-action-hover `,
  trialMuted: `mt-[7px] text-[color:var(--muted)] text-[14px]`,
  trialAvatar: `trial-avatar block w-[54px] h-[54px] rounded-full bg-cover [background-position:center_22%] flex-none`,
  trialChips: `flex items-center [&_button]:flex [&_button]:items-center flex-wrap gap-[10px]
    [&_button]:justify-center [&_button]:gap-[7px] [&_button]:[padding:9px_15px] [&_button]:rounded-full
    [&_button]:bg-brand-soft [&_button]:text-[color:var(--ink)] [&_button]:text-[14px]
    [&_button:hover]:bg-brand-selected [&_.trial-primary]:justify-center [&_.trial-primary]:gap-2
    [&_.trial-primary]:min-h-[39px] [&_.trial-primary]:[padding:9px_17px] [&_.trial-primary]:rounded-full
    [&_.trial-primary]:bg-brand-action [&_.trial-primary]:text-brand-on-action
    [&_.trial-primary]:text-[14px] [&_.trial-primary]:font-[680] [&_.trial-primary:hover]:bg-brand-action-hover `,
  trialSecondary: `flex items-center justify-center gap-[7px] [padding:9px_15px] rounded-full bg-brand-soft
    text-[color:var(--ink)] text-[14px] hover:bg-brand-selected `,
  trialCoachingNote: `[margin-block:8px] text-[13px] text-[color:var(--muted)]`,
  trialTextButton: `flex items-center w-fit gap-[6px] text-[color:var(--brand-accent)] text-[14px] font-[650] py-[6px]
    hover:underline`,
  trialBody: `[padding:clamp(19px,_3.4vw,_42px)]`,
  trialAdvisorBubble: `w-fit max-w-[85%] [padding:9px_14px] rounded-[15px] text-[14px] whitespace-pre-line wrap-anywhere
    bg-brand-soft `,
};
