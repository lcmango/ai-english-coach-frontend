// 首页与试听页共用的站点标识样式。
export const brandStyles = {
  shell: `w-[min(1432px,_calc(100%_-_112px))] mx-auto max-[1000.01px]:w-[calc(100%_-_56px)]
    max-[720.01px]:w-[calc(100%_-_36px)]`,
  brand: `inline-flex items-center gap-[10px] text-[23px] font-[750] tracking-[.06em] leading-[.95]
    whitespace-nowrap [&_small]:block [&_small]:mt-[5px] [&_small]:text-[9px] [&_small]:tracking-[.26em]
    max-[720.01px]:text-[17px] max-[720.01px]:gap-[6px] max-[720.01px]:[&_small]:text-[8px]`,
  brandMark: `brand-mark grid place-items-center w-10 h-10 rounded-[14px] text-brand-mint bg-[#165b42]
    [box-shadow:inset_0_0_15px_#93fbc829] max-[720.01px]:w-[33px] max-[720.01px]:h-[33px]
    max-[720.01px]:rounded-[11px] max-[720.01px]:[&_svg]:w-[17px]`,
};
