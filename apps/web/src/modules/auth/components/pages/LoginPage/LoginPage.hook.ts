"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { useApp } from "@/modules/shell/store";
import { TABLE_ROUTE } from "@/shared/routes";

/**
 * Sends an already authenticated visitor straight to the table.
 */
export function useLoginPage() {
  const router = useRouter();
  const authenticated = useApp(
    (state) => state.session.status === "ready" && state.session.data !== null,
  );

  useEffect(() => {
    if (authenticated) router.replace(TABLE_ROUTE);
  }, [authenticated, router]);
}
