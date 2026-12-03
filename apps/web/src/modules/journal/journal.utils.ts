import type { IFolder, IJournalDocument, IJournalSummary, IShowcase } from "@magista/shared";

import type { ActionMenuItem } from "@/shared/components/molecules";
import { clampWindowRect, type IWindowRect } from "@/shared/components/organisms";

import {
  JOURNAL_SKELETON_MAX_ROWS,
  JOURNAL_TEXTS,
  JOURNAL_WINDOW_LAYOUT,
  JOURNAL_WINDOW_MIN_SIZE,
} from "./journal.constants";
import type { JournalDialog } from "./journal.types";

/**
 * Actions of a document for the GM: read it, edit it, choose who sees it, reveal it or delete it.
 */
export function journalDocumentMenu(
  document: IJournalSummary,
  handlers: { open: (id: string) => void; dialog: (dialog: JournalDialog) => void },
): ActionMenuItem[] {
  return [
    { label: JOURNAL_TEXTS.open, icon: "eye", onSelect: () => handlers.open(document.id) },
    {
      label: JOURNAL_TEXTS.edit,
      icon: "pen-line",
      onSelect: () => handlers.dialog({ type: "editDocument", documentId: document.id }),
    },
    {
      label: JOURNAL_TEXTS.access,
      icon: "users",
      onSelect: () => handlers.dialog({ type: "access", document }),
    },
    {
      label: JOURNAL_TEXTS.reveal,
      icon: "presentation",
      onSelect: () => handlers.dialog({ type: "reveal", document }),
    },
    {
      label: JOURNAL_TEXTS.remove,
      icon: "trash-2",
      destructive: true,
      onSelect: () => handlers.dialog({ type: "deleteDocument", document }),
    },
  ];
}

/**
 * Actions of a journal folder for the GM: create inside it, rename or delete (its content moves up).
 */
export function journalFolderMenu(
  folder: IFolder,
  open: (dialog: JournalDialog) => void,
): ActionMenuItem[] {
  return [
    {
      label: JOURNAL_TEXTS.newDocumentHere,
      icon: "file-plus",
      onSelect: () => open({ type: "createDocument", folderId: folder.id }),
    },
    {
      label: JOURNAL_TEXTS.newFolderHere,
      icon: "folder-plus",
      onSelect: () => open({ type: "createFolder", parentId: folder.id }),
    },
    {
      label: JOURNAL_TEXTS.rename,
      icon: "pen-line",
      onSelect: () => open({ type: "renameFolder", folder }),
    },
    {
      label: JOURNAL_TEXTS.remove,
      icon: "trash-2",
      destructive: true,
      onSelect: () => open({ type: "deleteFolder", folder }),
    },
  ];
}

/**
 * Who sees a document, in a few words for the GM's row (null when nobody but the GM).
 */
export function journalAudienceLabel(document: IJournalSummary): string {
  if (document.sharedWithAll) return JOURNAL_TEXTS.sharedAll;
  const count = document.accountIds?.length ?? 0;
  return count > 0 ? JOURNAL_TEXTS.sharedSome(count) : JOURNAL_TEXTS.onlyGm;
}

/**
 * Reads the expanded folders saved on this device, ignoring anything malformed.
 */
export function parseJournalFolders(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

/**
 * Number of rows the tree shows at its first level (folders and loose documents), for the skeleton hint.
 */
export function journalTopRows(library: {
  folders: IFolder[];
  documents: IJournalSummary[];
}): number {
  const rows =
    library.folders.filter((folder) => folder.parentId === null).length +
    library.documents.filter((document) => document.folderId === null).length;
  return Math.min(rows, JOURNAL_SKELETON_MAX_ROWS);
}

/**
 * Pushes a window to the top of the stack (opening it when new), keeping at most `max` (the oldest closes).
 */
export function stackWindow(stack: string[], id: string, max: number): string[] {
  return [...stack.filter((entry) => entry !== id), id].slice(-max);
}

/**
 * The document image as a local showcase, to open it in the zoomable full screen viewer.
 */
export function journalImageShowcase(document: IJournalDocument): IShowcase | null {
  if (!document.image) return null;
  return {
    id: `journal:${document.id}`,
    assetId: "",
    title: document.name,
    imageUrl: document.image.displayUrl ?? document.image.url,
    thumbUrl: document.image.thumbUrl,
    width: document.image.width,
    height: document.image.height,
    audience: "some",
    shownAt: document.updatedAt,
  };
}

/**
 * Rows of the tree skeleton from the hint cookie (a whole number up to the limit), or null when unreadable.
 */
export function parseJournalRowsHint(raw: unknown): number | null {
  return typeof raw === "number" &&
    Number.isInteger(raw) &&
    raw >= 0 &&
    raw <= JOURNAL_SKELETON_MAX_ROWS
    ? raw
    : null;
}

/**
 * Default rect of the n-th document window: between the side panels, below the top bar, cascading.
 */
export function defaultJournalWindowRect(
  index: number,
  panels: { left: number; right: number },
  viewport: { width: number; height: number },
): IWindowRect {
  const { gap, top, minTop, cascade, width, bottomGap } = JOURNAL_WINDOW_LAYOUT;
  const x = panels.left + gap + index * cascade;
  const y = top + index * cascade;
  return clampWindowRect(
    {
      x,
      y,
      width: Math.min(width, viewport.width - x - panels.right - gap),
      height: viewport.height - y - bottomGap,
    },
    viewport,
    JOURNAL_WINDOW_MIN_SIZE,
    minTop,
  );
}

/**
 * Reads a window rect saved on this device, ignoring anything malformed.
 */
export function parseJournalWindowRect(raw: string | null): IWindowRect | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object") return null;
    const { x, y, width, height } = value as Record<string, unknown>;
    const numbers = [x, y, width, height];
    if (!numbers.every((item) => typeof item === "number" && Number.isFinite(item))) return null;
    return { x: x as number, y: y as number, width: width as number, height: height as number };
  } catch {
    return null;
  }
}

/**
 * Open windows that still exist and their places (the same arrays and records when nothing was dropped).
 */
export function keepWindows(
  windows: string[],
  slots: Record<string, number>,
  existing: ReadonlySet<string>,
): { windows: string[]; windowSlots: Record<string, number> } {
  const kept = windows.filter((id) => existing.has(id));
  const slotIds = Object.keys(slots);
  const keptSlots = slotIds.every((id) => kept.includes(id))
    ? slots
    : Object.fromEntries(Object.entries(slots).filter(([id]) => kept.includes(id)));
  return { windows: kept.length === windows.length ? windows : kept, windowSlots: keptSlots };
}

/**
 * Lowest window place nobody holds (a new window takes the first free cascade step).
 */
export function freeSlot(slots: Record<string, number>): number {
  const taken = new Set(Object.values(slots));
  let slot = 0;
  while (taken.has(slot)) slot += 1;
  return slot;
}
