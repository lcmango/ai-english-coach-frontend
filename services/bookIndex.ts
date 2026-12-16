import {importBook} from './textbookService';

// 旧版只有浏览器索引。仅导入编号，归属和教材内容由后端核对，保留旧数据以便恢复。
export async function importLegacyBooks(owner: string, signal: AbortSignal) {
  let ids: string[];
  const marker = 'imported-textbooks:' + owner;
  try {
    const entries = JSON.parse(localStorage.getItem('textbooks:' + owner) ?? '[]');
    if (!Array.isArray(entries)) return {complete: true, imported: false};
    ids = entries.map(entry => entry?.id).filter(id => typeof id === 'string' && /^[\w-]{1,128}$/.test(id));
  } catch {
    // 本地存储被禁用时仍正常读取账号列表。
    return {complete: true, imported: false};
  }
  let complete = true;
  let imported = false;
  for (const id of new Set(ids)) {
    if (signal.aborted) break;
    try {
      if (localStorage.getItem(marker + ':' + id)) continue;
      if (await importBook(id, signal)) {
        imported = true;
        localStorage.setItem(marker + ':' + id, '1');
      } else complete = false;
    } catch {
      complete = false;
    }
  }
  return {complete, imported};
}

import type {SavedOptions} from '@/lib/textbook';

type Entry = {id: string; title: string};
const storageKey = (user: string) => 'textbooks:' + user;

// 上游只支持按会话查询。按账号保留本机索引，不保存对话正文或公开下载链接。
export function readEntries(user: string): Entry[] {
  try {
    const entries = JSON.parse(localStorage.getItem(storageKey(user)) ?? '[]');
    return Array.isArray(entries) ? entries.filter(item => typeof item?.id === 'string' && typeof item.title === 'string') : [];
  } catch {
    return [];
  }
}

export function rememberBook(user: string, entry: Entry) {
  const entries = readEntries(user).filter(item => item.id !== entry.id);
  try {
    localStorage.setItem(storageKey(user), JSON.stringify([entry, ...entries]));
  } catch {
    // 禁用本地存储时仍可在当前页面完成下载。
  }
}

// 首页表单、对话和试听各自记住最近一次提交。只保存会话编号和下拉键，正文、进度、下载地址从服务端恢复。
export type BookSource = 'home' | 'trial' | 'chat';
type CurrentBook = {id: string; audienceKey?: string; levelKey?: string; options?: SavedOptions};
const currentKey = (owner: string, source: BookSource) => 'current-textbook:' + source + ':' + owner;

export function readCurrentBook(owner: string, source: BookSource): CurrentBook | undefined {
  try {
    const value = JSON.parse(localStorage.getItem(currentKey(owner, source)) ?? 'null');
    if (typeof value?.id === 'string' && /^[\w-]{1,128}$/.test(value.id)) return value;
  } catch {
    // 浏览器禁止存储时仍允许用户在本页提交、查看进度和下载。
  }
}

export function saveCurrentBook(owner: string, source: BookSource, book: CurrentBook) {
  try {
    localStorage.setItem(currentKey(owner, source), JSON.stringify(book));
  } catch {
    // 存储失败不能导致已提交的付费任务被误判为失败。
  }
}

export function forgetCurrentBook(owner: string, source: BookSource, id: string) {
  try {
    // 另一标签页可能刚刚提交了新任务，旧页只能清除自己正在展示的记录。
    if (readCurrentBook(owner, source)?.id === id) localStorage.removeItem(currentKey(owner, source));
  } catch {
    // 只影响下次自动恢复，个人中心的历史索引独立保留。
  }
}
