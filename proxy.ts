import createMiddleware from 'next-intl/middleware';
import {routing} from './i18n/routing';

// 只处理首页入口，静态文件和搜索引擎端点直接交给 Next.js。
export default createMiddleware(routing);
export const config = {matcher: ['/', '/zh', '/en']};
