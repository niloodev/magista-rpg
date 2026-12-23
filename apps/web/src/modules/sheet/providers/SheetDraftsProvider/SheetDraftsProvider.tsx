"use client";

import { useSheetDraftsProvider } from "./SheetDraftsProvider.hook";
import type { SheetDraftsProviderProps } from "./SheetDraftsProvider.types";

export function SheetDraftsProvider({ children }: SheetDraftsProviderProps) {
  useSheetDraftsProvider();
  return <>{children}</>;
}
