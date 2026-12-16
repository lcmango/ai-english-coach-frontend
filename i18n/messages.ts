import type listening from './locales/en/listening.json';
import type common from './locales/en/common.json';
import type home from './locales/en/home.json';
import type account from './locales/en/account.json';
import type trial from './locales/en/trial.json';

// 组件只引用所需命名空间的类型，字典内容由服务端加载。
export type HomeMessages = typeof home;
export type TrialMessages = typeof trial;
export type AccountMessages = typeof account;
export type ListeningMessages = typeof listening;
export type AppMessages = {listening: ListeningMessages; common: typeof common; home: HomeMessages; trial: TrialMessages; account: AccountMessages};

// 显式列出语言入口，构建时可解析文件，请求时只加载当前语言。
export const loadMessages = {
  zh: async () => (await import('./locales/zh')).default,
  en: async () => (await import('./locales/en')).default,
};
