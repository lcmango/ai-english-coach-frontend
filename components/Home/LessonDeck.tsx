import {Sparkles} from 'lucide-react';

const covers = ['technology', 'workplace', 'everyday', 'travel'];

// 首页使用真实排版的 HTML 教材封面，插图独立加载，便于替换和保持双语可读性。
export default function LessonDeck({label, titles}: {label: string; titles: string[]}) {
  return <div className="lesson-deck">
    <div className="lesson-orbit" aria-hidden="true"/>
    <ul className="lesson-deck-list" aria-label={label}>
      {covers.map((cover, index) => <li className="deck-card" data-depth={index} key={cover}>
        {index === 0 && <span className={`absolute [top:-8%] [left:8%] inline-flex items-center gap-[6px] [padding:6px_10px] text-[#092d25]
          rounded-full bg-[#bbf9df] text-[clamp(10px,_1vw,_15px)] font-[730] whitespace-nowrap`}><Sparkles size={14} aria-hidden="true"/>{label}</span>}
        <h2>{titles[index]}</h2>
        <div className={"min-h-[36px] rounded-[9px] [background-color:#427b74] bg-center bg-cover max-[720.01px]:min-h-0 cover-" +  cover} aria-hidden="true"/>
        <div className={`flex justify-center items-center h-[clamp(19px,_2.2vw,_34px)] gap-[clamp(1px,_.25vw,_4px)]
          rounded-full bg-[#d2ffeb27] [&_i]:block [&_i]:w-[2px] [&_i]:rounded-full [&_i]:bg-[#acffdc]`} aria-hidden="true">
          {[12, 20, 15, 28, 35, 14, 24, 32, 18, 27, 35, 21, 12, 26, 19, 31, 17, 12, 24, 18, 11, 19, 12, 8].map((height, bar) =>
            <i key={bar} style={{height: height + '%'}}/>)}
        </div>
      </li>)}
    </ul>
  </div>;
}
