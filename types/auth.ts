// 注册和更新联系方式共用此请求结构。kind 决定 value 是邮箱还是手机号。
export type ContactInput = {kind: 'email' | 'phone'; value: string};

// verified 由后端返回，表示当前联系方式是否已经验证。
export type AuthContact = ContactInput & {verified: boolean};

// 登录、注册和会话查询返回的账户资料。联系方式和登录别名可能缺省。
export type AuthUser = {
  id: string;
  username?: string;
  email?: string;
  phone?: string;
  contact?: AuthContact;
};

export type InitialAccountSession =
  | {phase: 'ready'; user: AuthUser | null}
  | {phase: 'failed'; user: null};
