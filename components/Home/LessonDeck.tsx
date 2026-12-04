'use client';

import Image from 'next/image';
import {Download} from 'lucide-react';
import {useState} from 'react';
import timeTravellersCover from '@/public/images/lesson-time-travellers-trimmed.webp';
import animalsCover from '@/public/images/lesson-animals-cover.webp';
import workplaceCover from '@/public/images/cover-workplace.webp';
import travelCover from '@/public/images/cover-travel.webp';
import type {HomeMessages} from '@/i18n/messages';

// public/materials 下的 PDF 按教材绑定，后续新增教材文件时在这里登记路径。
const covers = [
  {id: 'timeTravellers', image: timeTravellersCover, portrait: true, pdfUrl: '/materials/time-travellers.pdf'},
  {id: 'animals', image: animalsCover, portrait: true, pdfUrl: '/materials/animals-speaking.pdf'},
  {id: 'workplace', image: workplaceCover, portrait: false, pdfUrl: null},
  {id: 'travel', image: travelCover, portrait: false, pdfUrl: null},
] as const;

type DeckCopy = Pick<HomeMessages, 'deckLabel' | 'deckCards' | 'deckDownload'>;

export default function LessonDeck({copy}: {copy: DeckCopy}) {
  const [activeIndex, setActiveIndex] = useState(0);

  return <div className="lesson-deck">
    <div className="lesson-deck-stage">
      <div className="lesson-orbit" aria-hidden="true"/>
      <ul className="lesson-deck-list" aria-label={copy.deckLabel}>
        {covers.map(({id, image, portrait, pdfUrl}, index) => {
          // 选中的教材使用最前层卡位，其余教材沿原顺序循环叠放。
          const depth = (index - activeIndex + covers.length) % covers.length;
          return <li className="deck-card" data-depth={depth} key={id}>
            <p>{copy.deckCards[id].title}</p>
            <div className="relative min-h-0 overflow-hidden rounded-md bg-[#eae0cf]">
              {/* 封面区域由卡位决定，竖版教材完整显示，横版配图填满区域。 */}
              <Image src={image} alt="" fill sizes="(max-width: 860px) 34vw, 230px"
                className={portrait ? 'object-contain' : 'object-cover'}/>
            </div>
            <div className="deck-card-footer">
              <span className="deck-card-detail">{copy.deckCards[id].detail}</span>
              {/* 下载链接与切换按钮分开，位于卡片底部，点击时直接下载 PDF。 */}
              {depth === 0 && pdfUrl && <a className="deck-card-download" href={pdfUrl} download>
                <Download size={14} aria-hidden="true"/>{copy.deckDownload}
              </a>}
            </div>
            {/* 按钮覆盖整张卡，切换位置时保留同一个节点和键盘焦点。 */}
            <button type="button" className="deck-card-select" aria-pressed={depth === 0}
              aria-label={copy.deckCards[id].title} onClick={() => setActiveIndex(index)}/>
          </li>;
        })}
      </ul>
    </div>
  </div>;
}
