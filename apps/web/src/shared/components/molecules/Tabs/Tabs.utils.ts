import {
  TAB_BASE,
  TAB_DENSE,
  TAB_ICON_ONLY,
  TAB_REGULAR,
  TAB_REGULAR_CONTAINER,
} from "./Tabs.constants";

/**
 * Id of the tab button and of its panel, so aria-controls/aria-labelledby match.
 */
export function tabIds(prefix: string, key: string) {
  return { tab: `${prefix}-tab-${key}`, panel: `${prefix}-panel-${key}` };
}

/**
 * Layout classes of a tab: icon only, dense for sidebars, and measured by the screen or by the nearest container.
 */
export function tabVariantClasses(dense: boolean, container: boolean, iconOnly = false): string {
  if (iconOnly) return TAB_ICON_ONLY;
  if (container) return `${TAB_BASE.container} ${TAB_REGULAR_CONTAINER}`;
  return `${TAB_BASE.viewport} ${dense ? TAB_DENSE : TAB_REGULAR}`;
}
