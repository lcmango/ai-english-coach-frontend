import Image from 'next/image';
import Markdown from 'react-markdown';
import type {ReactNode, Ref} from 'react';

// 教材和试听共用一轮对话的排版，气泡颜色随站点主题切换。
export default function ChatTurn({question, answer, userLabel, pendingLabel, children, replyRef}: {
  question?: string; answer?: string; userLabel?: string; pendingLabel?: string;
  children?: ReactNode; replyRef?: Ref<HTMLDivElement>;
}) {
  return <div className="grid gap-4 text-[15px] leading-7 wrap-anywhere">
    {question && <div ref={!answer ? replyRef : undefined} className="ms-auto max-w-[88%] rounded-2xl rounded-br-sm bg-brand-action/30 px-4 py-2 whitespace-pre-wrap">
      {userLabel && <span className="sr-only">{userLabel} </span>}{question}
    </div>}
    {(answer || pendingLabel || children) && <div className="flex items-start gap-2">
      <Image src="/logo.png" width={32} height={32} alt="" className="shrink-0"/>
      {/* 快捷回答放在正文列内，换行时也与首行文字对齐，不依赖头像宽度计算缩进。 */}
      <div className="min-w-0">
        <div ref={answer ? replyRef : undefined} className="scroll-mt-28 min-[761px]:scroll-mt-2 space-y-2 [&_li]:ms-5 [&_ol]:list-decimal [&_ul]:list-disc">
          {answer ? <Markdown skipHtml allowedElements={['p','strong','em','ul','ol','li','br','code','blockquote']} unwrapDisallowed>{answer}</Markdown> : pendingLabel && <ReplyDots label={pendingLabel}/>}
        </div>
        {children}
      </div>
    </div>}
  </div>;
}

// 只在首段正文到达前显示。读屏保留本地化提示，三个装饰点不参与播报。
function ReplyDots({label}: {label: string}) {
  return <span role="status" className="flex h-7 items-center gap-1.5">
    <span className="sr-only">{label}</span>
    {/* 错开起跳时间形成波浪。系统开启减少动态效果时，保留三个静态圆点。 */}
    {[0, 140, 280].map(delay => <span key={delay} aria-hidden="true"
      className="size-2 rounded-full bg-brand-action motion-safe:animate-[reply-wave_1.2s_ease-in-out_infinite]"
      style={{animationDelay: `${delay}ms`}}/>)}
  </span>;
}

// 两个顾问只在恢复历史时占用消息区，外层面板和输入框保持原位。
export function ChatSkeleton({label}: {label: string}) {
  return <div className="h-full">
    <span role="status" className="sr-only">{label}</span>
    {/* 按真实对话间距从顶部排列。放不下的整轮换到下一列并隐藏，避免出现半截消息。 */}
    <div aria-hidden="true" className="flex h-full flex-col flex-wrap content-start gap-5 overflow-clip motion-safe:animate-pulse">
      {['w-1/2', 'w-1/3', 'w-2/5', 'w-1/4', 'w-3/5', 'w-2/3'].map(width => <div key={width} className="grid w-full shrink-0 gap-4">
        <div className={`ms-auto h-10 rounded-2xl rounded-br-sm bg-brand-action/25 ${width}`}/>
        <div className="flex gap-2">
          <div className="size-8 shrink-0 rounded-full bg-brand-muted/15"/>
          <div className="grid flex-1 gap-3 py-2">
            <div className="h-3 w-5/6 rounded-full bg-brand-muted/15"/>
            <div className={`h-3 rounded-full bg-brand-muted/10 ${width}`}/>
          </div>
        </div>
      </div>)}
    </div>
  </div>;
}
