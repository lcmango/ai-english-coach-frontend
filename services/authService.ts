import type {AuthContact, AuthUser, ContactInput} from '@/types/auth';
import {apiClient} from './api';

// 声明认证端点的路径、参数和返回类型。请求与响应处理由 apiClient 统一负责。
export const authService = {
  me: () => apiClient.get<AuthUser>('/auth/me'),
  login: (identifier: string, password: string) =>
    apiClient.post<AuthUser>('/auth/password/login', {identifier, password}),
  register: (username: string, password: string, contact: ContactInput) =>
    apiClient.post<AuthUser>('/auth/register', {username, password, contact}),
  updateContact: (contact: ContactInput) => apiClient.put<AuthContact>('/auth/me/contact', contact),
  logout: () => apiClient.post<void>('/auth/logout'),
};
