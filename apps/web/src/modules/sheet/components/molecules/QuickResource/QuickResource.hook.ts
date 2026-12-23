"use client";

import { useState } from "react";

/**
 * Opens and closes the "Dano ou cura" dialog of a resource.
 */
export function useQuickResource() {
  const [changing, setChanging] = useState(false);
  return {
    changing,
    openChange: () => setChanging(true),
    closeChange: () => setChanging(false),
  };
}
