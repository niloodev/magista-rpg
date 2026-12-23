import {
  type BlockKey,
  ALIGNMENTS,
  ALIGNMENT_KEYS,
  ATTRIBUTE_KEYS,
  ATTRIBUTE_LABELS,
  CLASSES,
  CLASS_KEYS,
} from "@magista/shared";

import type { IconName } from "@/shared/components/atoms";
import type { TabItem } from "@/shared/components/molecules";

import type { SaveStatus, SheetTab, SheetVariant } from "./sheet.types";

export const AUTOSAVE_DEBOUNCE_MS = 700;

export const NO_VALUE = "-";

export const CLASS_OPTIONS = CLASS_KEYS.map((key) => ({ value: key, label: CLASSES[key].name }));

export const ALIGNMENT_GROUPS = [
  {
    label: "Alinhamentos",
    options: ALIGNMENT_KEYS.filter((key) => ALIGNMENTS[key].group === "alignment").map((key) => ({
      value: key,
      label: ALIGNMENTS[key].name,
    })),
  },
  {
    label: "Caminhos do Meio",
    options: ALIGNMENT_KEYS.filter((key) => ALIGNMENTS[key].group === "path").map((key) => ({
      value: key,
      label: ALIGNMENTS[key].name,
    })),
  },
];

export const ATTRIBUTE_OPTIONS = [
  { value: NO_VALUE, label: "-" },
  ...ATTRIBUTE_KEYS.map((key) => ({ value: key, label: ATTRIBUTE_LABELS[key].short })),
];

export const SAVE_STATUS_LABELS: Record<SaveStatus, string> = {
  idle: "",
  pending: "Alterações pendentes",
  saving: "Salvando...",
  saved: "Salvo",
  error: "Erro ao salvar",
};

export const SHEET_TABS: TabItem<SheetTab>[] = [
  { key: "geral", label: "Ficha", icon: "shield" },
  { key: "habilidades", label: "Habilidades", icon: "sword" },
  { key: "inventario", label: "Inventário", icon: "package-search" },
  { key: "tracos", label: "Traços", icon: "type" },
  { key: "rolagens", label: "Rolagens", icon: "dices", className: "@min-[77rem]:hidden" },
];

export const BLOCK_ICONS: Record<BlockKey, IconName> = {
  firme: "shield",
  desviante: "zap",
  agressivo: "flame",
};

export const OPENING_PIPS = 4;

export const SHEET_ART_HINT_KEY = "a";

export const SHEET_TAGS_HINT_KEY = "t";

/** Row of special tags above the name, only on the sheets that have one. */
export const SHEET_TAGS_ROW_CLASSES = "mb-2 flex min-h-6 flex-wrap items-center gap-x-4 gap-y-2";

export const PING_FEEDBACK_MS = 2500;

export const SHEET_MAIN_CLASSES: Record<SheetVariant, string> = {
  page: "relative isolate min-h-screen bg-void-900 px-4 pb-24",
  window: "relative isolate min-h-screen bg-void-900 px-4 pb-10",
  panel: "relative bg-void-900 px-4 pb-6",
};

/** Summary bar, stuck to the top. In a narrow sheet it has a fixed height, so the tab bar can stick right below it. */
export const SHEET_SUMMARY_CLASSES =
  "sticky top-0 z-30 -mx-4 h-16 border-b border-primary/30 bg-void-900/95 px-4 @min-[45rem]:h-auto @min-[45rem]:bg-void-900/90 @min-[45rem]:backdrop-blur-md @min-[45rem]:py-3";

export const SHEET_SUMMARY_ROW_CLASSES =
  "flex h-full items-center gap-x-5 gap-y-3 @min-[45rem]:h-auto @min-[45rem]:flex-wrap";

/** Tab bar: under the summary bar in a narrow sheet, in the flow otherwise. */
export const SHEET_TABS_CLASSES =
  "sticky top-16 z-20 -mx-4 bg-void-900/95 px-4 @min-[45rem]:static @min-[45rem]:mx-0 @min-[45rem]:bg-transparent @min-[45rem]:px-0";

export const SHEET_HEADER_CLASSES =
  "flex gap-4 p-4 @min-[45rem]:items-center @min-[45rem]:gap-6 @min-[45rem]:p-6";

/** Identity facts: a line of text in a narrow sheet, labelled boxes otherwise. */
export const SHEET_FACT_CLASSES = {
  list: "flex flex-wrap gap-x-3 gap-y-0.5 @min-[45rem]:grid @min-[45rem]:grid-cols-2 @min-[45rem]:gap-3 @min-[61rem]:grid-cols-4",
  item: "flex min-w-0 gap-1 @min-[45rem]:block @min-[45rem]:border @min-[45rem]:border-white/10 @min-[45rem]:bg-black/30 @min-[45rem]:px-4 @min-[45rem]:py-3",
  label:
    "font-sans text-sm text-muted-strong @min-[45rem]:text-xs @min-[45rem]:font-semibold @min-[45rem]:tracking-[0.12em] @min-[45rem]:text-label @min-[45rem]:uppercase",
  value: "truncate font-sans text-sm text-foreground @min-[45rem]:mt-1 @min-[45rem]:text-base",
} as const;

export const SHEET_ART_BUTTON_TEXT = "Ver arte completa";

export const LEVEL_UP_LOCKED_TEXT = "O Mestre sobe o nível.";
