import { IMAGE_QUERY_PARAM } from "./ImageLibraryPage.constants";

/**
 * Image the page was opened for (`?imagem=<id>`), read once in the browser.
 */
export function readLinkedImage(): string | null {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search).get(IMAGE_QUERY_PARAM);
}
