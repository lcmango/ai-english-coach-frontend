// 把整个站内地址作为一个参数，避免来源页的查询参数和锚点被登录页解析。
export function loginHref(locale: string, source: Pick<Location, 'pathname' | 'search' | 'hash'>) {
  const login = '/' + locale + '/login';
  if (source.pathname === login) return login;
  return login + '?redirect=' + encodeURIComponent(source.pathname + source.search + source.hash);
}

export function loginDestination(locale: string, redirect: string | null) {
  const home = '/' + locale;
  // redirect 可由用户手改。只接受带语言前缀的站内路径，拒绝外站、反斜杠和登录循环。
  if (!redirect || !/^\/(zh|en)(?:[/?#]|$)/.test(redirect) || redirect.includes('\\')) return home;
  const url = new URL(redirect, 'https://local.invalid');
  // 解析后再次校验，防止 ../ 或编码的点段绕过前缀检查。切换登录语言时沿用新语言。
  const match = /^\/(zh|en)(\/.*)?$/.exec(url.pathname);
  const path = match?.[2] ?? '';
  if (!match || /^\/login(?:\/|$)/i.test(path)) return home;
  return home + path + url.search + url.hash;
}
