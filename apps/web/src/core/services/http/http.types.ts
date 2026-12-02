export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface IApiRequestOptions {
  method?: HttpMethod;
  body?: unknown;
  /** Multipart body (file uploads); sent as is, without a JSON content type. */
  formData?: FormData;
}

export interface IApiUploadOptions {
  method?: Extract<HttpMethod, "POST" | "PUT">;
  /** Share of the bytes sent so far (0 to 1). */
  onProgress?: (progress: number) => void;
  signal?: AbortSignal;
}
