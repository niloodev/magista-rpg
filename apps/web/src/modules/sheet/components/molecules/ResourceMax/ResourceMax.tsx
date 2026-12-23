import { RESOURCE_TONES } from "@/modules/sheet/components/molecules/ResourceBar";
import { Icon } from "@/shared/components/atoms";
import { NumberField } from "@/shared/components/molecules";

import type { ResourceMaxProps } from "./ResourceMax.types";

/**
 * Maximum of a resource (the current value lives in the summary bar).
 */
export function ResourceMax({ label, tone, value, locked, onChange }: ResourceMaxProps) {
  const styles = RESOURCE_TONES[tone];
  return (
    <div className="flex min-h-14 items-center justify-between gap-3 border border-white/10 bg-black/30 px-4 py-2">
      <span className={`flex min-w-0 items-center gap-2 ${styles.label}`}>
        <Icon name={styles.icon} size={18} className="shrink-0" />
        <span className="font-sans text-xs font-bold tracking-wider uppercase">{label}</span>
      </span>
      <NumberField
        compact
        aria-label={label}
        disabled={locked}
        title={locked ? "Somente o Mestre altera o máximo (Subir de nível)" : undefined}
        value={value}
        onValueChange={onChange}
        className={`h-10 w-16 shrink-0 bg-black/50 px-1 text-base ${styles.input}`}
      />
    </div>
  );
}
