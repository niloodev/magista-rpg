import { accountTokenSchema } from "@magista/shared";

/**
 * Reads the one-time token of an email link from the URL fragment ("#token=..."); empty when missing or malformed.
 */
export function readLinkToken(hash: string): string {
  const token = new URLSearchParams(hash.replace(/^#/, "")).get("token");
  return accountTokenSchema.safeParse(token).data ?? "";
}
