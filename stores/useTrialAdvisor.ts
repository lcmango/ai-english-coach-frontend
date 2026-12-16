import {useRef, useState} from 'react';
import {createSession, sendMessage} from '@/services/textbookService';
import {useTextbook} from './useTextbook';
import type {Reply} from '@/types/textbook';

// 顾问的会话生命周期与本次试听一致。外教选择、比较和排期由预约组件处理。
export function useTrialAdvisor(instruction: string, owner?: string) {
  const session = useRef('');
  const [reply, setReply] = useState<Reply>();
  const [streaming, setStreaming] = useState(false);
  const book = useTextbook({owner, source: 'trial'});

  async function ask(owner: string, message: string, show: (text: string) => void) {
    setStreaming(true);
    try {
      // 每本教材对应一个会话，已提交的会话不再用于修改下一本教材。
      if (book.job || book.restored || book.error === 'restore') {
        session.current = '';
        book.reset();
        setReply(undefined);
      }
      if (!session.current) session.current = (await createSession()).id;
      let partial = '';
      const result = await sendMessage(session.current, instruction + '\n' + message, delta => {
        partial += delta;
        show(partial);
      });
      show(result.reply);
      setReply(result);
      // confirmed 只是用户授权信号，仍需显式提交才能开始异步生成。
      if (result.confirmed && result.requirements) {
        await book.generate(owner, {id: result.session_id, title: result.requirements.topic});
      }
      return result.requirements;
    } finally {
      setStreaming(false);
    }
  }

  function reset() {
    session.current = '';
    setReply(undefined);
    book.reset();
  }

  return {reply, ask, reset, book, busy: streaming || book.busy};
}
