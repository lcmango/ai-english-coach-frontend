// 首页布局、教材生成区和师资轮播共用的 Tailwind 样式。
export const homeStyles = {
  shell: `w-[min(1432px,_calc(100%_-_112px))] mx-auto max-[1000.01px]:w-[calc(100%_-_56px)]
    max-[720.01px]:w-[calc(100%_-_36px)]`,
  primary: `inline-flex justify-center items-center gap-[13px] [padding:13px_21px] rounded-full text-[#072b20]
    [background:linear-gradient(115deg,_#d6ffeb,_#83eab2)] [box-shadow:0_0_27px_#7af6ba34] font-[720]
    text-[15px] hover:bg-[#d5ffea]`,
  sub: `text-brand-muted text-[clamp(14px,_1.35vw,_17px)]`,
};
