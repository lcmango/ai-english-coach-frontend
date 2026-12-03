// 试听对话、排期和回执共用的 Tailwind 样式。
export const trialStyles = {
  trialWrap: `trial-wrap w-[min(980px,_calc(100%_-_48px))] mx-auto max-[650.01px]:w-[calc(100%_-_28px)]`,
  trialPrimary: `trial-primary flex items-center justify-center gap-2 min-h-[39px] [padding:9px_17px] rounded-full
    [background:var(--green)] text-white dark:text-emerald-950 text-[14px] font-[680] enabled:hover:bg-[#114d34] dark:enabled:hover:bg-emerald-200`,
  trialMuted: `mt-[7px] text-[color:var(--quiet)] text-[14px]`,
  trialAvatar: `trial-avatar block w-[54px] h-[54px] rounded-full bg-cover [background-position:center_22%] flex-none`,
  trialChips: `flex items-center [&_button]:flex [&_button]:items-center flex-wrap gap-[10px]
    [&_button]:justify-center [&_button]:gap-[7px] [&_button]:[padding:9px_15px] [&_button]:rounded-full
    [&_button]:bg-[#eef5ee] dark:[&_button]:bg-emerald-950 [&_button]:text-[color:var(--forest)] [&_button]:text-[14px]
    [&_button:hover]:bg-[#d0ead9] dark:[&_button:hover]:bg-emerald-900 [&_.trial-primary]:justify-center [&_.trial-primary]:gap-2
    [&_.trial-primary]:min-h-[39px] [&_.trial-primary]:[padding:9px_17px] [&_.trial-primary]:rounded-full
    [&_.trial-primary]:[background:var(--green)] [&_.trial-primary]:text-white dark:[&_.trial-primary]:text-emerald-950
    [&_.trial-primary]:text-[14px] [&_.trial-primary]:font-[680] [&_.trial-primary:hover]:bg-[#114d34] dark:[&_.trial-primary:hover]:bg-emerald-200`,
  trialSecondary: `flex items-center justify-center gap-[7px] [padding:9px_15px] rounded-full bg-[#eef5ee] dark:bg-emerald-950
    text-[color:var(--forest)] text-[14px] hover:bg-[#d0ead9] dark:hover:bg-emerald-900`,
  trialCoachingNote: `[margin-block:8px] text-[13px] text-[color:var(--quiet)]`,
  trialTextButton: `flex items-center w-fit gap-[6px] text-[color:var(--green)] text-[14px] font-[650] py-[6px]
    hover:underline`,
  trialBody: `[padding:clamp(19px,_3.4vw,_42px)]`,
  trialAdvisorBubble: `w-fit max-w-[85%] [padding:9px_14px] rounded-[15px] text-[14px] whitespace-pre-line wrap-anywhere
    bg-[#f0f4ee] dark:bg-emerald-950`,
};
