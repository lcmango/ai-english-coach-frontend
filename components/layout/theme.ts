export const themeStorageKey = 'popcorn-theme';

export function isThemePreference(value: unknown): value is 'light' | 'dark' {
  return value === 'light' || value === 'dark';
}
