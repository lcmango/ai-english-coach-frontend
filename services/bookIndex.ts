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

// 仅试听流程跨页面恢复，沿用原键名，避免打断尚未完成的预约。
type CurrentBook = {id: string};
const currentKey = (owner: string) => 'current-textbook:trial:' + owner;

export function readCurrentBook(owner: string): CurrentBook | undefined {
  try {
    const value = JSON.parse(localStorage.getItem(currentKey(owner)) ?? 'null');
    if (typeof value?.id === 'string' && /^[\w-]{1,128}$/.test(value.id)) return value;
  } catch {
    // 浏览器禁止存储时仍允许用户在本页提交、查看进度和下载。
  }
}

export function saveCurrentBook(owner: string, book: CurrentBook) {
  try {
    localStorage.setItem(currentKey(owner), JSON.stringify(book));
  } catch {
    // 存储失败不能导致已提交的付费任务被误判为失败。
  }
}

export function forgetCurrentBook(owner: string, id: string) {
  try {
    // 另一标签页可能刚刚提交了新任务，旧页只能清除自己正在展示的记录。
    if (readCurrentBook(owner)?.id === id) localStorage.removeItem(currentKey(owner));
  } catch {
    // 只影响下次自动恢复，书架记录独立保存在后端。
  }
}
