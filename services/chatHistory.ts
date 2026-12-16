import type {ChatMessage, Plan} from '@/types/textbook';
export type Turn = {question: string; answer: string};

export function historyTurns(messages: ChatMessage[]) {
  const turns: Turn[] = [];
  for (const {role, content} of messages) {
    if (role === 'user') {
      turns.push({question: content, answer: ''});
    } else {
      const last = turns.at(-1);
      // 创建会话时的固定欢迎语由本地化引导替代。
      if (last) last.answer += content;
    }
  }
  return turns;
}

// 正文从服务端读取。草稿和视图仅保留在当前标签页，不跨账号或会话复用。
export type ChatView = {
  draft: string; top?: number; expanded?: boolean; estimate?: Plan['estimate'];
  count: number; pending?: string;
};
const key = (owner?: string, id?: string) => 'lesson-view:' + JSON.stringify([owner, id]);

export function readView(owner?: string, id?: string): ChatView | undefined {
  try {
    const view = JSON.parse(sessionStorage.getItem(key(owner, id)) ?? 'null');
    if (typeof view?.draft === 'string' && Number.isInteger(view.count)) return view;
  } catch {
    // 禁用存储时仍可使用当前页面。
  }
}

export function saveView(owner: string | undefined, id: string | undefined, view?: ChatView) {
  try {
    if (view) sessionStorage.setItem(key(owner, id), JSON.stringify(view));
    else sessionStorage.removeItem(key(owner, id));
  } catch {
    // 草稿写入失败不影响发送和生成。
  }
}
