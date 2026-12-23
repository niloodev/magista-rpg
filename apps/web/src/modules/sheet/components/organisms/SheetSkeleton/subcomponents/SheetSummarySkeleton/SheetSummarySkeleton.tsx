import { RESOURCE_TONES } from "@/modules/sheet/components/molecules";
import { SHEET_SUMMARY_CLASSES, SHEET_SUMMARY_ROW_CLASSES } from "@/modules/sheet/sheet.constants";
import { Icon, Skeleton } from "@/shared/components/atoms";
import { AvatarSkeleton, StepperSkeleton } from "@/shared/components/molecules";

import { RESOURCE_SKELETONS, SUMMARY_STAT_LABELS } from "../../SheetSkeleton.constants";

/**
 * Placeholder of `SheetSummaryBar`: quick resources, stats and openings.
 */
export function SheetSummarySkeleton() {
  const stats = (
    <>
      {SUMMARY_STAT_LABELS.map((label) => (
        <div
          key={label}
          className="flex min-w-14 flex-col items-center border border-white/10 bg-black/40 px-3 py-1.5"
        >
          <span className="font-sans text-xs font-bold tracking-wide text-accent-text uppercase">
            {label}
          </span>
          <span className="font-serif text-xl leading-tight">
            <Skeleton shape="text" className="w-6" />
          </span>
        </div>
      ))}
    </>
  );
  return (
    <>
      <div className={SHEET_SUMMARY_CLASSES}>
        <div className={SHEET_SUMMARY_ROW_CLASSES}>
          <div className="hidden items-center gap-3 @min-[61rem]:flex">
            <AvatarSkeleton size="sm" />
            <span className="font-serif text-lg">
              <Skeleton shape="text" className="w-32" />
            </span>
          </div>
          {RESOURCE_SKELETONS.map(({ label, tone }) => {
            const styles = RESOURCE_TONES[tone];
            return (
              <div
                key={label}
                className="flex min-w-0 flex-1 flex-col justify-center gap-1 @min-[45rem]:min-w-[19rem]"
              >
                <div className="flex min-h-11 items-center justify-between gap-2 border border-gold-400/40 bg-black/40 px-2 @min-[45rem]:hidden">
                  <span
                    className={`flex items-center gap-1.5 font-sans text-xs font-bold uppercase ${styles.label}`}
                  >
                    <Icon name={styles.icon} size={14} />
                    {label}
                  </span>
                  <span className="flex items-center gap-1.5 font-serif text-lg">
                    <Skeleton shape="text" className="w-12" />
                    <Icon name="swords" size={14} aria-hidden="true" className="text-gold-300" />
                  </span>
                </div>
                <div className="hidden items-center justify-between gap-2 @min-[45rem]:flex">
                  <span
                    className={`flex items-center gap-1.5 font-sans text-xs font-bold tracking-wider uppercase ${styles.label}`}
                  >
                    <Icon name={styles.icon} size={14} />
                    {label}
                    <span className="font-normal text-muted-strong normal-case">máx.</span>
                    <Skeleton shape="text" className="w-4" />
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="flex size-8 shrink-0 items-center justify-center border border-gold-400/40 bg-black/40 text-gold-300">
                      <Icon name="swords" size={16} />
                    </span>
                    <StepperSkeleton tone={tone === "health" ? "ruby" : "teal"} />
                  </span>
                </div>
                <div className={`h-2 w-full border bg-black/60 ${styles.track}`} />
              </div>
            );
          })}
          <div className="hidden items-center gap-2 @min-[45rem]:flex">{stats}</div>
          <div className="hidden items-center gap-2 border border-teal-700/50 bg-black/40 px-2 py-1 @min-[45rem]:flex">
            <span className="font-sans text-xs font-bold tracking-wide text-teal-300 uppercase">
              Aberturas
            </span>
            <StepperSkeleton tone="teal" />
          </div>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2 @min-[45rem]:hidden">{stats}</div>
    </>
  );
}
