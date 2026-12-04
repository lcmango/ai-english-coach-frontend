export const themeStorageKey = 'popcorn-theme';

// 在首次绘制前恢复显式偏好。无有效值或存储受限时，交给 CSS 跟随系统。
export const restoreThemeScript = `try {
  const theme = localStorage.getItem(${JSON.stringify(themeStorageKey)});
  if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
} catch {}`;
