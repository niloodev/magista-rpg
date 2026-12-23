export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3333";

export const NETWORK_ERROR =
  "Não foi possível conectar ao servidor. Confira a internet e tente de novo.";

/** Browsers refuse keepalive requests whose bodies add up to more than 64 KiB; this leaves some room. */
export const KEEPALIVE_MAX_BYTES = 60_000;

export const UNAUTHORIZED_STATUS = 401;

export const UPLOAD_ABORTED_ERROR = "Envio cancelado.";

export const CLIENT_ID =
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : "server";

/** Image library files: one id per upload, so what a path holds never changes. */
export const IMMUTABLE_MEDIA_PREFIX = "/media/media/";
