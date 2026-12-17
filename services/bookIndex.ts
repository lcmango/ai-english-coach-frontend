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
