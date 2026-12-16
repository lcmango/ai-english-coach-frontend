// 大屏页头随视口扩展，超宽屏限制最大宽度。首页内容沿用同一套响应式基准。
const shellWidth = `[--site-shell-width:min(1680px,calc(100%_-_clamp(112px,7.5vw,144px)))]
  max-[1000.01px]:[--site-shell-width:calc(100%_-_56px)]
  max-[720.01px]:[--site-shell-width:calc(100%_-_36px)]`;

export const brandStyles = {
  compactAction: 'inline-flex min-h-9 items-center whitespace-nowrap rounded-lg bg-brand-action px-3.5 text-sm font-bold text-brand-on-action hover:bg-brand-action-hover aria-[current=page]:bg-brand-action-hover max-[760px]:px-2 max-[760px]:text-xs max-[365px]:text-[11px]',
  shell: `${shellWidth} mx-auto w-[var(--site-shell-width)]`,
  // 宽屏正文取页头容器宽度的九成，居中后两侧等量内收。
  contentShell: `${shellWidth} mx-auto w-[calc(var(--site-shell-width)_*_0.9)]
    max-[760px]:w-[var(--site-shell-width)]`,
  brand: `inline-flex items-center gap-[10px] text-[23px] font-[750] tracking-[.06em] leading-[.95]
    whitespace-nowrap [&_small]:block [&_small]:mt-[5px] [&_small]:text-[9px] [&_small]:tracking-[.26em]
    max-[720.01px]:text-[17px] max-[720.01px]:gap-[6px] max-[720.01px]:[&_small]:text-[8px]`,
  brandMark: `size-14 shrink-0 object-contain max-[720px]:size-11 max-[365px]:size-9`,
};
