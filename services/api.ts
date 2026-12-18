import {API_BASE} from '@/lib/constants';

/** 单次请求的可选设置。signal 也可以在流式响应开始后停止读取。 */
export type ApiRequestOptions = {
  headers?: Record<string, string>;
  signal?: AbortSignal;
};

/** 保留 HTTP 状态和后端 JSON，供业务层判断会话状态并选择本地化提示。 */
export class ApiHttpError extends Error {
  constructor(readonly status: number, readonly body?: unknown) {
    super(`API request failed (${status})`);
    this.name = 'ApiHttpError';
  }
}

class ApiClient {
  /**
   * 统一请求的同源 Cookie、缓存和 HTTP 错误处理。
   * 返回原始 Response，交给调用方法按 JSON、文件或流读取。
   */
  private async request(endpoint: string, init: RequestInit, options?: ApiRequestOptions): Promise<Response> {
    const headers = new Headers(init.headers);
    new Headers(options?.headers).forEach((value, key) => headers.set(key, value));

    const response = await fetch(API_BASE + endpoint, {
      ...init,
      headers,
      signal: options?.signal,
      credentials: 'same-origin',
      cache: 'no-store',
    });

    if (!response.ok) {
      // 网关可能返回纯文本或空响应。解析失败时仍保留 HTTP 状态。
      const body: unknown = await response.json().catch(() => undefined);
      throw new ApiHttpError(response.status, body);
    }

    return response;
  }

  /** 只有提供 JSON 参数时才发送请求体。传入 null 会发送 JSON 字面量 null。 */
  private jsonRequest(method: 'POST' | 'PUT' | 'PATCH', data: unknown): RequestInit {
    return data === undefined ? {method} : {
      method,
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(data),
    };
  }

  /** 读取 JSON 响应。退出和删除等接口返回空响应时结果为 undefined。 */
  private async readJson<T>(response: Response): Promise<T> {
    const raw = await response.text();
    return (raw === '' ? undefined : JSON.parse(raw)) as T;
  }

  /** 查询 JSON 数据。路径以 / 开头，版本前缀由客户端统一添加。 */
  async get<T>(endpoint: string, options?: ApiRequestOptions): Promise<T> {
    return this.readJson<T>(await this.request(endpoint, {method: 'GET'}, options));
  }

  /** 提交 JSON 数据或触发无需请求体的操作。 */
  async post<T>(endpoint: string, data?: unknown, options?: ApiRequestOptions): Promise<T> {
    return this.readJson<T>(await this.request(endpoint, this.jsonRequest('POST', data), options));
  }

  /** 提交 PUT 更新，字段结构由业务接口定义。 */
  async put<T>(endpoint: string, data?: unknown, options?: ApiRequestOptions): Promise<T> {
    return this.readJson<T>(await this.request(endpoint, this.jsonRequest('PUT', data), options));
  }

  /** 提交 PATCH 局部更新。 */
  async patch<T>(endpoint: string, data?: unknown, options?: ApiRequestOptions): Promise<T> {
    return this.readJson<T>(await this.request(endpoint, this.jsonRequest('PATCH', data), options));
  }

  /** 删除资源。接口没有返回数据时，可使用 delete<void>。 */
  async delete<T>(endpoint: string, options?: ApiRequestOptions): Promise<T> {
    return this.readJson<T>(await this.request(endpoint, {method: 'DELETE'}, options));
  }

  /** 下载已有文件，返回 Blob 供调用方预览或保存。 */
  async getBlob(endpoint: string, options?: ApiRequestOptions): Promise<Blob> {
    const response = await this.request(endpoint, {method: 'GET'}, options);
    return response.blob();
  }

  /** 提交导出参数并获取生成的文件。 */
  async postBlob(endpoint: string, data: unknown, options?: ApiRequestOptions): Promise<Blob> {
    const response = await this.request(endpoint, this.jsonRequest('POST', data), options);
    return response.blob();
  }

  /** 上传文件和表单字段。由浏览器生成带 boundary 的 Content-Type。 */
  async postFormData<T = unknown>(endpoint: string, data: FormData, options?: ApiRequestOptions): Promise<T> {
    return this.readJson<T>(await this.request(endpoint, {method: 'POST', body: data}, options));
  }

  /** 发起带 JSON 参数的流式请求，例如提交一条对话消息并接收增量回复。 */
  async streamPost(endpoint: string, data: unknown, options?: ApiRequestOptions): Promise<NonNullable<Response['body']>> {
    return this.requestStream(endpoint, this.jsonRequest('POST', data), options);
  }

  /** 订阅已有任务的事件流，例如按任务 ID 订阅生成进度。 */
  async streamGet(endpoint: string, options?: ApiRequestOptions): Promise<NonNullable<Response['body']>> {
    return this.requestStream(endpoint, {method: 'GET'}, options);
  }

  /** 直接交还字节流。SSE 分帧、事件解析和断线恢复由对应业务 Service 负责。 */
  private async requestStream(
    endpoint: string,
    init: RequestInit,
    options?: ApiRequestOptions,
  ): Promise<NonNullable<Response['body']>> {
    const headers = new Headers(init.headers);
    headers.set('Accept', 'text/event-stream');
    const response = await this.request(endpoint, {...init, headers}, options);
    if (!response.body) throw new Error('API stream response body is empty');
    return response.body;
  }
}

/** 各业务 Service 共用同一个客户端和请求约定。 */
export const apiClient = new ApiClient();
export default apiClient;
