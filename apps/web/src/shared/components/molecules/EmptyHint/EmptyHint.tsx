import { Text } from "@/shared/components/atoms";

import type { EmptyHintProps } from "./EmptyHint.types";

/** An empty list that says what goes in it. */
export function EmptyHint({ title, hint }: EmptyHintProps) {
  return (
    <div className="grid justify-items-center gap-1 px-4 py-5 text-center">
      <Text variant="lore">{title}</Text>
      <p className="max-w-prose font-sans text-sm text-pretty text-muted-strong">{hint}</p>
    </div>
  );
}
