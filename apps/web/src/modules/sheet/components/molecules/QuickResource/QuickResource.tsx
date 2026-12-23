"use client";

import { RESOURCE_TONES, resourcePercent } from "@/modules/sheet/components/molecules/ResourceBar";
import { Icon } from "@/shared/components/atoms";
import { IconButton, Stepper } from "@/shared/components/molecules";

import { RESOURCE_CHANGE_TEXTS } from "./QuickResource.constants";
import { useQuickResource } from "./QuickResource.hook";
import type { QuickResourceProps } from "./QuickResource.types";
import { resourceText } from "./QuickResource.utils";
import { ResourceChangeDialog } from "./subcomponents";

/**
 * Current value of a resource at hand. Wide sheet: steps, the typed value and the "Dano ou cura" button. Narrow
 * sheet: one button with the values, which opens the same dialog.
 */
export function QuickResource(props: QuickResourceProps) {
  const { label, tone, resource, onCurrentChange } = props;
  const { changing, openChange, closeChange } = useQuickResource();
  const styles = RESOURCE_TONES[tone];
  return (
    <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 @min-[45rem]:min-w-[19rem]">
      <button
        type="button"
        onClick={openChange}
        aria-label={`${label} ${resourceText(resource)}. ${RESOURCE_CHANGE_TEXTS.title(label)}`}
        className="flex min-h-11 cursor-pointer items-center justify-between gap-2 border border-gold-400/40 bg-black/40 px-2 transition-colors hover:border-gold-400 @min-[45rem]:hidden"
      >
        <span
          className={`flex min-w-0 items-center gap-1.5 font-sans text-xs font-bold uppercase ${styles.label}`}
        >
          <Icon name={styles.icon} size={14} />
          <span className="truncate">{label}</span>
        </span>
        <span className="flex items-center gap-1.5 font-serif text-lg whitespace-nowrap text-foreground tabular-nums">
          {resourceText(resource)}
          <Icon name="swords" size={14} aria-hidden="true" className="text-gold-300" />
        </span>
      </button>
      <div className="hidden items-center justify-between gap-2 @min-[45rem]:flex">
        <span
          className={`flex items-center gap-1.5 font-sans text-xs font-bold tracking-wider uppercase ${styles.label}`}
        >
          <Icon name={styles.icon} size={14} />
          {label}
          <span className="font-normal whitespace-nowrap text-muted-strong normal-case">
            máx. {resource.max ?? "-"}
          </span>
        </span>
        <span className="flex items-center gap-1.5">
          <IconButton
            icon="swords"
            iconSize={16}
            label={RESOURCE_CHANGE_TEXTS.title(label)}
            onClick={openChange}
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center border border-gold-400/40 bg-black/40 text-gold-300 transition-colors hover:border-gold-400 hover:bg-gold-400/10"
          />
          <Stepper
            value={resource.current}
            min={0}
            max={resource.max ?? undefined}
            onValueChange={onCurrentChange}
            tone={tone === "health" ? "ruby" : "teal"}
            label={`${label} atual`}
          />
        </span>
      </div>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={resource.max ?? 0}
        aria-valuenow={resource.current ?? 0}
        className={`h-2 w-full overflow-hidden border bg-black/60 ${styles.track}`}
      >
        <div
          className={`h-full transition-[width] duration-500 ${styles.fill}`}
          style={{ width: `${resourcePercent(resource)}%` }}
        />
      </div>
      {changing && <ResourceChangeDialog {...props} onClose={closeChange} />}
    </div>
  );
}
