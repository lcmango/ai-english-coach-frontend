import {hasLocale} from 'next-intl';
import {getRequestConfig} from 'next-intl/server';
import {loadMessages} from './messages';
import {routing} from './routing';

// 校验路由参数后再加载字典，避免直接将输入拼进导入路径。
export default getRequestConfig(async ({requestLocale}) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  const messages = await loadMessages[locale]();
  return {locale, messages};
});
