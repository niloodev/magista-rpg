import { CLIENT_ID_HEADER, isErrorResult, type ControllerResult } from "@magista/shared";

import { versionedUrl } from "@/core/services/version";

import {
  API_URL,
  CLIENT_ID,
  IMMUTABLE_MEDIA_PREFIX,
  KEEPALIVE_MAX_BYTES,
  NETWORK_ERROR,
  UPLOAD_ABORTED_ERROR,
} from "./http.constants";
import type { ApiResult, IApiRequestOptions, IApiUploadOptions } from "./http.types";

let keepaliveBytesInFlight = 0;

/** Size of a JSON body in bytes; one already over the limit in characters is not worth encoding. */
function bodySize(json: string): number {
  return json.length > KEEPALIVE_MAX_BYTES ? json.length : new TextEncoder().encode(json).length;
}

/**
 * Calls the Magista API with the session cookie and returns its response envelope (with the HTTP status on failures).
 */
export async function apiRequest<T>(
  path: string,
  { method = "GET", body, formData, keepalive = false }: IApiRequestOptions = {},
): Promise<ApiResult<T>> {
  const json = body === undefined ? undefined : JSON.stringify(body);
  const bytes = keepalive && json !== undefined ? bodySize(json) : 0;
  const kept = keepalive && keepaliveBytesInFlight + bytes <= KEEPALIVE_MAX_BYTES;
  if (kept) keepaliveBytesInFlight += bytes;
  try {
    const headers: Record<string, string> = { [CLIENT_ID_HEADER]: CLIENT_ID };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const response = await fetch(`${API_URL}${path}`, {
      method,
      credentials: "include",
      headers,
      body: formData ?? json,
      ...(kept ? { keepalive: true } : {}),
    });
    const result = (await response.json()) as ControllerResult<T>;
    return isErrorResult(result) ? { ...result, status: response.status } : result;
  } catch {
    return { error: NETWORK_ERROR, status: null };
  } finally {
    if (kept) keepaliveBytesInFlight -= bytes;
  }
}

/**
 * Turns a media path stored by the API ("/media/...") into an absolute URL. Files of the image library never change
 * under the same path, so they stay cached across app versions; older files carry the version.
 */
export function toMediaUrl(path: string | null): string | null {
  if (!path) return null;
  const url = `${API_URL}${path}`;
  return path.startsWith(IMMUTABLE_MEDIA_PREFIX) ? url : versionedUrl(url);
}

/**
 * Downloads a public media file (absolute URL from `toMediaUrl`) for WebGL textures (CORS-clean images). In
 * production it shares the page origin, so the cookie goes along and the download counts on the account's limit.
 */
export async function fetchMediaBlob(url: string): Promise<Blob> {
  const response = await fetch(url, { mode: "cors", credentials: "same-origin" });
  if (!response.ok) throw new Error(`Mídia indisponível (${response.status})`);
  return response.blob();
}

/**
 * Sends a multipart upload to the Magista API reporting the progress (0 to 1) as the bytes go out, and returns
 * its response envelope. `fetch` has no upload progress, so this one uses XMLHttpRequest.
 */
export function apiUpload<T>(
  path: string,
  formData: FormData,
  { method = "POST", onProgress, signal }: IApiUploadOptions = {},
): Promise<ControllerResult<T>> {
  return new Promise((resolve) => {
    const request = new XMLHttpRequest();
    request.open(method, `${API_URL}${path}`);
    request.withCredentials = true;
    request.responseType = "json";
    request.setRequestHeader(CLIENT_ID_HEADER, CLIENT_ID);
    if (onProgress)
      request.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) onProgress(event.loaded / event.total);
      };
    request.onload = () =>
      resolve((request.response as ControllerResult<T> | null) ?? { error: NETWORK_ERROR });
    request.onerror = () => resolve({ error: NETWORK_ERROR });
    request.onabort = () => resolve({ error: UPLOAD_ABORTED_ERROR });
    signal?.addEventListener("abort", () => request.abort(), { once: true });
    request.send(formData);
  });
}
