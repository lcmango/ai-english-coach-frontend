'use client';

import {createContext, useContext, type ReactNode} from 'react';
import {useTutors} from '@/stores/trialStore';

const HomeTutorContext = createContext<ReturnType<typeof useTutors> | null>(null);

// 首屏缩略卡和完整轮播共享一次老师查询。两处展示同一批已上架档案。
export function HomeTutors({children}: {children: ReactNode}) {
  const query = useTutors();
  return <HomeTutorContext value={query}>{children}</HomeTutorContext>;
}

export function useHomeTutors() {
  const query = useContext(HomeTutorContext);
  if (!query) throw new Error('useHomeTutors requires HomeTutors');
  return query;
}
