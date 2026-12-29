import axios, { isAxiosError, type AxiosRequestConfig } from 'axios';

// Same-origin requests go through Next.js in development and Nginx in Docker,
// so the session cookie is sent automatically. Client components only.
export const apiClient = axios.create({ baseURL: '/api', timeout: 10_000 });

type ApiResponse<T> = { success: boolean; message: string; data: T };

export class ApiError extends Error {
  constructor(
    /** Error code sent by the backend, e.g. "unauthorized". */
    message: string,
    /** HTTP status, absent when no response was received. */
    readonly status?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

apiClient.interceptors.response.use(undefined, (error: unknown) => {
  if (!isAxiosError<ApiResponse<unknown>>(error)) {
    return Promise.reject(error);
  }
  const { response } = error;
  return Promise.reject(
    new ApiError(
      response?.data?.message ??
        (response ? 'request_failed' : 'network_error'),
      response?.status,
    ),
  );
});

/** Send a request and unwrap the backend's { success, message, data } envelope. */
export async function request<T>(config: AxiosRequestConfig): Promise<T> {
  const response = await apiClient.request<ApiResponse<T>>(config);
  return response.data.data;
}

/** Outcome of a call that returns no data. `message` is the backend code, when there is one. */
export type ApiResult = { success: boolean; message?: string };

/** Like `request`, but never throws an `ApiError`: failures come back as `success: false`. */
export async function requestResult(
  config: AxiosRequestConfig,
): Promise<ApiResult> {
  try {
    const { data } = await apiClient.request<ApiResponse<unknown>>(config);
    return { success: data.success, message: data.message };
  } catch (error) {
    if (error instanceof ApiError) {
      return { success: false, message: error.message };
    }
    throw error;
  }
}

/** Query accepted by every paginated list route. */
export type PaginationQuery = { page?: number; limit?: number };

/** Shape of `data` for a paginated list route; `M` adds route-specific meta. */
export type Page<T, M = unknown> = {
  items: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  } & M;
};
