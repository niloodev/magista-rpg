"use client";

import { Button, Text } from "@/shared/components/atoms";

import { SESSION_GATE_ERROR_TEXTS } from "./SessionGate.constants";
import { useSessionGate } from "./SessionGate.hook";
import type { SessionGateProps } from "./SessionGate.types";

export function SessionGate({ children, fallback }: SessionGateProps) {
  const { authenticated, failed, onRetry } = useSessionGate();
  if (failed)
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-void-900 p-6 text-center">
        <div role="alert" className="flex flex-col items-center gap-2">
          <Text variant="h2" as="h1">
            {SESSION_GATE_ERROR_TEXTS.title}
          </Text>
          <Text>{SESSION_GATE_ERROR_TEXTS.description}</Text>
        </div>
        <Button onClick={onRetry}>{SESSION_GATE_ERROR_TEXTS.retry}</Button>
      </main>
    );
  if (!authenticated) return <>{fallback}</>;
  return <>{children}</>;
}
