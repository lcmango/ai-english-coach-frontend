// 临时兼容共用的教材聊天接口。只处理试听顾问的展示文本，不改用户原话、上游历史或首页聊天。
// 后端有独立的试听场景后，新会话可以直接展示回复；旧会话仍需过滤已保存的教材引导。
const material = /教材|教科书|课本|讲义|学习资料|配套资料|text\s*books?|workbooks?|course\s*books?|(?:learning|study|course) materials?|\bpdf\b/i;
const offer = /生成|定制|制作|编写|创建|下载|配套|为你做|为您做|准备一本|设计|提供|预计|\b(?:generat\w*|creat\w*|custom\w*|prepar\w*|mak\w*|download\w*|tailor\w*|offer\w*|design\w*)\b/i;
const generation = /(?:开始|确认|立即|现在|继续|正在|已经|提交|即可|自动)生成|生成(?:任务|进度|时间)|预计.{0,12}页|\b(?:start|begin|confirm|proceed with) (?:the )?generat(?:ing|ion)\b/i;

// 不直接按“教材”删整段。例如“上课可以用学校的教材”是有效答复。
// 按句过滤，同一行里前面的老师推荐、后面的选课问题都要保留。
export function trialReply(text: string, streaming = false) {
  const lines = text.split(/\r?\n/);
  // 关键词可能跨多个流式数据块。只发布已结束的句子，最后的半句等下一块或 done 再检查。
  if (streaming) {
    const last = lines.pop() ?? '';
    const end = Math.max(...['。', '！', '？', '!', '?', '. '].map(mark => last.lastIndexOf(mark)));
    lines.push(last.slice(0, end + 1));
  }
  return lines.map(line => line.split(/(?<=[。！？!?])|(?<=\.)(?=\s+[A-Za-z])/u).filter(sentence => {
    const plain = sentence.replace(/[*_`]/g, '');
    return !generation.test(plain) && !(material.test(plain) && offer.test(plain));
  }).join('')).join('\n').trim();
}
