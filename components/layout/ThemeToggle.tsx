'use client';

import {Moon, Sun} from 'lucide-react';
import {themeStorageKey} from './theme';

export default function ThemeToggle({locale}: {locale: string}) {
  const zh = locale === 'zh';

  function toggleTheme() {
    const root = document.documentElement;
    // 读取当前生效的主题，首次切换也能正确处理系统偏好。
    const next = getComputedStyle(root).colorScheme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try {
      localStorage.setItem(themeStorageKey, next);
    } catch {
      // 存储受限时依然可以切换当前页面。
    }
  }

  return <button type="button" onClick={toggleTheme}
    className="grid size-9 shrink-0 place-items-center rounded-md text-brand-accent hover:bg-brand-soft max-[365px]:w-8">
    <Moon size={16} aria-hidden="true" className="dark:hidden"/>
    <Sun size={16} aria-hidden="true" className="hidden dark:block"/>
    <span className="sr-only dark:hidden">{zh ? '切换到深色模式' : 'Switch to dark mode'}</span>
    <span className="sr-only hidden dark:block">{zh ? '切换到浅色模式' : 'Switch to light mode'}</span>
  </button>;
}
