"use client";

import { useCallback, useState } from "react";

import { useJournalSync } from "@/modules/journal/hooks";

/**
 * The Jornal page: the tree and the document being read (on narrow screens the reader takes the tree's place
 * and "Voltar ao Jornal" brings it back).
 */
export function useJournalPage() {
  useJournalSync();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const open = useCallback((documentId: string) => setSelectedId(documentId), []);
  return { selectedId, open, back: () => setSelectedId(null) };
}
