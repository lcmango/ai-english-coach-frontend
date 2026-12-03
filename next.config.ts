import createNextIntlPlugin from 'next-intl/plugin';
// 让服务端组件通过统一入口读取当前语言的文案。
export default createNextIntlPlugin('./i18n/request.ts')({});
