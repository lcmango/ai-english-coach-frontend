import {brandStyles} from '@/components/layout/brandStyles';

// 首页布局、教材生成区和师资列表共用的 Tailwind 样式。
export const homeStyles = {
  shell: brandStyles.contentShell,
  primary: `inline-flex justify-center items-center gap-[13px] [padding:13px_21px] rounded-lg bg-brand-action text-brand-on-action font-[720]
    text-[15px] hover:bg-brand-action-hover`,
  sub: `text-brand-muted text-[clamp(14px,_1.35vw,_17px)]`,
};
