// 多个组件使用的同款 Tailwind 样式集中定义。单个组件的布局仍写在组件内。
export const styles = {
  shell: `w-[min(1432px,_calc(100%_-_112px))] mx-auto max-[1000.01px]:w-[calc(100%_-_56px)]
    max-[720.01px]:w-[calc(100%_-_36px)]`,
  brand: `inline-flex items-center gap-[10px] text-[23px] font-[750] tracking-[.06em] leading-[.95]
    whitespace-nowrap [&_small]:block [&_small]:mt-[5px] [&_small]:text-[9px] [&_small]:tracking-[.26em]
    max-[720.01px]:text-[17px] max-[720.01px]:gap-[6px] max-[720.01px]:[&_small]:text-[8px]`,
  brandMark: `brand-mark grid place-items-center w-10 h-10 rounded-[14px] text-brand-mint bg-[#165b42]
    [box-shadow:inset_0_0_15px_#93fbc829] max-[720.01px]:w-[33px] max-[720.01px]:h-[33px]
    max-[720.01px]:rounded-[11px] max-[720.01px]:[&_svg]:w-[17px]`,
  primary: `inline-flex justify-center items-center gap-[13px] [padding:13px_21px] rounded-full text-[#072b20]
    [background:linear-gradient(115deg,_#d6ffeb,_#83eab2)] [box-shadow:0_0_27px_#7af6ba34] font-[720]
    text-[15px] hover:bg-[#d5ffea]`,
  trialWrap: `trial-wrap w-[min(980px,_calc(100%_-_48px))] mx-auto max-[650.01px]:w-[calc(100%_-_28px)]`,
  sub: `text-brand-muted text-[clamp(14px,_1.35vw,_17px)]`,
  trialPrimary: `trial-primary flex items-center justify-center gap-2 min-h-[39px] [padding:9px_17px] rounded-full
    [background:var(--green)] text-white text-[14px] font-[680] enabled:hover:bg-[#114d34]`,
  trialMuted: `mt-[7px] text-[color:var(--quiet)] text-[14px]`,
  trialAvatar: `trial-avatar block w-[54px] h-[54px] rounded-full bg-cover [background-position:center_22%] flex-none`,
  trialChips: `flex items-center [&_button]:flex [&_button]:items-center flex-wrap gap-[10px]
    [&_button]:justify-center [&_button]:gap-[7px] [&_button]:[padding:9px_15px] [&_button]:rounded-full
    [&_button]:bg-[#eef5ee] [&_button]:text-[color:var(--forest)] [&_button]:text-[14px]
    [&_button:hover]:bg-[#d0ead9] [&_.trial-primary]:justify-center [&_.trial-primary]:gap-2
    [&_.trial-primary]:min-h-[39px] [&_.trial-primary]:[padding:9px_17px] [&_.trial-primary]:rounded-full
    [&_.trial-primary]:[background:var(--green)] [&_.trial-primary]:text-white
    [&_.trial-primary]:text-[14px] [&_.trial-primary]:font-[680] [&_.trial-primary:hover]:bg-[#114d34]`,
  trialSecondary: `flex items-center justify-center gap-[7px] [padding:9px_15px] rounded-full bg-[#eef5ee]
    text-[color:var(--forest)] text-[14px] hover:bg-[#d0ead9]`,
  trialCoachingNote: `[margin-block:8px] text-[13px] text-[color:var(--quiet)]`,
  trialTextButton: `flex items-center w-fit gap-[6px] text-[color:var(--green)] text-[14px] font-[650] py-[6px]
    hover:underline`,
  trialBody: `[padding:clamp(19px,_3.4vw,_42px)]`,
  trialAdvisorBubble: `w-fit max-w-[85%] [padding:9px_14px] rounded-[15px] text-[14px] whitespace-pre-line wrap-anywhere
    bg-[#f0f4ee]`,
};
