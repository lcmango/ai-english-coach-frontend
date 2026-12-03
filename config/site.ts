// 开发环境可用本机地址预览，正式索引只使用部署时配置的域名。
export const publicUrl = process.env.NEXT_PUBLIC_SITE_URL;
export const siteUrl = new URL(publicUrl || 'http://localhost:3000');
export const languages = {'zh-CN': '/zh', en: '/en', 'x-default': '/zh'};
