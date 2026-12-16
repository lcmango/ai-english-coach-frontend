import type {ComponentProps} from 'react';
import {cn} from '@/lib/classNames';

// 多行输入沿用 Input 的边框、焦点和错误态，保留纵向拉伸以便编辑长文。
export function Textarea({className, ...props}: ComponentProps<'textarea'>) {
  return <textarea data-slot="textarea" className={cn(
    'w-full min-w-0 resize-y rounded-lg border border-input bg-background p-3 text-base leading-6 text-foreground transition-colors outline-none placeholder:text-muted-foreground md:text-sm md:leading-6',
    'focus:border-ring focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-ring',
    'aria-invalid:border-destructive aria-invalid:focus-visible:outline-destructive disabled:cursor-not-allowed disabled:opacity-50',
    className,
  )} {...props}/>;
}
