'use client';

import {Moon, Sun} from 'lucide-react';
import {useLayoutEffect} from 'react';
import {isThemePreference, themeStorageKey} from './theme';

function saveThemeCookie(theme: 'light' | 'dark') {
  const secure = location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${themeStorageKey}=${theme}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}

export default function ThemeToggle({locale}: {locale: string}) {
  const zh = locale === 'zh';

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (isThemePreference(root.dataset.theme)) return;
    // 兼容旧版只写入 localStorage 的偏好，迁移后由服务端恢复。
    try {
      const saved = localStorage.getItem(themeStorageKey);
      if (isThemePreference(saved)) {
        root.dataset.theme = saved;
        saveThemeCookie(saved);
      }
    } catch {
      // 无法读取存储时由 CSS 跟随系统主题。
    }
  }, []);

  function toggleTheme() {
    const root = document.documentElement;
    // 读取当前生效的主题，首次切换也能正确处理系统偏好。
    const next = getComputedStyle(root).colorScheme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try {
      saveThemeCookie(next);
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
