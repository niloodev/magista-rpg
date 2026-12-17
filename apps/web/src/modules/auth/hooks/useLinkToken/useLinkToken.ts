"use client";

import { useSyncExternalStore } from "react";

import { readLinkToken } from "./useLinkToken.utils";

const tokensByPath = new Map<string, string>();

function getSnapshot(): string {
  const { hash, pathname } = window.location;
  if (hash) tokensByPath.set(pathname, readLinkToken(hash));
  return tokensByPath.get(pathname) ?? "";
}

function keepInMemoryOnly(): void {
  getSnapshot();
  const { hash, pathname, search } = window.location;
  if (hash) window.history.replaceState(null, "", `${pathname}${search}`);
}

function subscribe(onChange: () => void): () => void {
  const onHashChange = () => {
    onChange();
    keepInMemoryOnly();
  };
  keepInMemoryOnly();
  window.addEventListener("hashchange", onHashChange);
  return () => window.removeEventListener("hashchange", onHashChange);
}

/**
 * Token of the email link that opened this page: null while the page hydrates (the server never sees the
 * fragment), empty when the link has no valid token. It is taken out of the address bar and of the browser
 * history as soon as it is read, and lives only in memory.
 */
export function useLinkToken(): string | null {
  return useSyncExternalStore(subscribe, getSnapshot, () => null);
}
