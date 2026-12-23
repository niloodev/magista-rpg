import { Text } from "@/shared/components/atoms";

import type { PageNoticeProps } from "./PageNotice.types";

/**
 * Whole page with one message and what to do about it (server unreachable, page that broke, address not found).
 */
export function PageNotice({ title, description, alert, children }: PageNoticeProps) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-void-900 p-6 text-center">
      <div role={alert ? "alert" : undefined} className="flex flex-col items-center gap-2">
        <Text variant="h2" as="h1">
          {title}
        </Text>
        <Text>{description}</Text>
      </div>
      {children}
    </main>
  );
}
