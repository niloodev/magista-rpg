import type { BaseError, BaseResponse } from "@magista/shared";

/** Failure of a call: `status` is the HTTP status, or null when there was no readable answer (network, proxy). */
export interface IApiError extends BaseError {
  status: number | null;
}

/** The API envelope plus the HTTP status on failures. */
export type ApiResult<T> = BaseResponse<T> | IApiError;

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface IApiRequestOptions {
  method?: HttpMethod;
  body?: unknown;
  /** Multipart body (file uploads); sent as is, without a JSON content type. */
  formData?: FormData;
  /**
   * Lets the request finish after the page is closed. Only honored while the JSON bodies in flight fit the browser
   * limit; a larger one is sent as a normal request.
   */
  keepalive?: boolean;
}

export interface IApiUploadOptions {
  method?: Extract<HttpMethod, "POST" | "PUT">;
  /** Share of the bytes sent so far (0 to 1). */
  onProgress?: (progress: number) => void;
  signal?: AbortSignal;
}
