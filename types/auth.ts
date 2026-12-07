// 注册和更新联系方式共用此请求结构。kind 决定 value 是邮箱还是手机号。
export type ContactInput = {kind: 'email' | 'phone'; value: string};

// verified 由后端返回，表示当前联系方式是否已经验证。
export type AuthContact = ContactInput & {verified: boolean};

// 登录、注册和会话查询返回的账户资料。联系方式和登录别名可能缺省。
export type AuthUser = {
  id: string;
  // 仅会话查询返回授课身份，旧后端可能省略此字段。
  is_tutor?: boolean;
  username?: string;
  email?: string;
  phone?: string;
  contact?: AuthContact;
};

// PATCH 请求只包含实际改动的字段，响应包含保存后的资料。
export type ProfileUpdate = {username?: string; contact?: ContactInput};
export type SavedProfile = {username: string; contact?: AuthContact | null};

export type InitialAccountSession =
  | {phase: 'ready'; user: AuthUser | null}
  | {phase: 'failed'; user: null};
