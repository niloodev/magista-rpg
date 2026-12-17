/**
 * Ref callback that focuses an element when it enters the page.
 */
export function focusOnMount(element: HTMLElement | null): void {
  element?.focus();
}
