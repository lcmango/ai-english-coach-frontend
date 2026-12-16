import {useEffect, useEffectEvent} from 'react';

// 首页导航和首屏按钮都是页内锚点。同一个 #materials 再次点击时不会触发 hashchange。
export function useMaterialsEntry(onEnter: () => void) {
  const enter = useEffectEvent(onEnter);
  useEffect(() => {
    function handleClick(event: MouseEvent) {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      if (link?.hash === '#materials' && link.origin === location.origin && link.pathname === location.pathname) enter();
    }
    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, []);
}
