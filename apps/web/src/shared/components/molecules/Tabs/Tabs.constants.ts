export const TAB_REGULAR = "sm:flex-none sm:gap-2 sm:px-4 sm:text-sm sm:tracking-wider";

export const TAB_DENSE = "sm:flex-1 sm:gap-1.5 sm:px-1 sm:tracking-wide";

/** Base classes of a tab: stacked icon over label when narrow, a row with the label in caps when wide. */
export const TAB_BASE = {
  viewport: "min-h-14 flex-auto flex-col sm:min-h-12 sm:flex-row sm:uppercase",
  container:
    "min-h-14 flex-auto flex-col @min-[37rem]:min-h-12 @min-[37rem]:flex-row @min-[37rem]:uppercase",
} as const;

/** `TAB_REGULAR` measured by the nearest container instead of the screen (sheets inside panels). */
export const TAB_REGULAR_CONTAINER =
  "@min-[37rem]:flex-none @min-[37rem]:gap-2 @min-[37rem]:px-4 @min-[37rem]:text-sm @min-[37rem]:tracking-wider";

/** Icon-only tabs: a fixed row of square-ish targets of at least 44px, whatever the screen. */
export const TAB_ICON_ONLY = "min-h-11 min-w-11 flex-1 flex-row px-2";

/**
 * Tab bar: labelled tabs scroll sideways when they do not fit; icon-only tabs (Arena panels, where docked sheets
 * add tabs) wrap onto another row instead, so every tab stays visible without a sideways scrollbar.
 */
export const TABLIST_CLASSES = {
  scroll: "flex gap-1 overflow-x-auto border-b border-white/10",
  wrap: "grid grid-cols-[repeat(auto-fit,minmax(2.75rem,1fr))] gap-x-1 border-b border-white/10",
} as const;
