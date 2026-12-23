"use client";

import { Button } from "@/shared/components/atoms";
import { PageNotice } from "@/shared/components/molecules";

import { SESSION_GATE_ERROR_TEXTS } from "./SessionGate.constants";
import { useSessionGate } from "./SessionGate.hook";
import type { SessionGateProps } from "./SessionGate.types";

export function SessionGate({ children, fallback }: SessionGateProps) {
  const { authenticated, failed, onRetry } = useSessionGate();
  if (failed)
    return (
      <PageNotice
        alert
        title={SESSION_GATE_ERROR_TEXTS.title}
        description={SESSION_GATE_ERROR_TEXTS.description}
      >
        <Button onClick={onRetry}>{SESSION_GATE_ERROR_TEXTS.retry}</Button>
      </PageNotice>
    );
  if (!authenticated) return <>{fallback}</>;
  return <>{children}</>;
}
