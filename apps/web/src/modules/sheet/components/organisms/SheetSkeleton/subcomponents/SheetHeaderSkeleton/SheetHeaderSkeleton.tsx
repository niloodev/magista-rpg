import {
  LEVEL_UP_LOCKED_TEXT,
  SHEET_ART_BUTTON_TEXT,
  SHEET_FACT_CLASSES,
  SHEET_HEADER_CLASSES,
  SHEET_TAGS_ROW_CLASSES,
} from "@/modules/sheet/sheet.constants";
import { Icon, Skeleton } from "@/shared/components/atoms";
import { AvatarSkeleton, ButtonSkeleton, Panel } from "@/shared/components/molecules";

import { HEADER_FACT_LABELS } from "../../SheetSkeleton.constants";
import type { SheetHeaderSkeletonProps } from "./SheetHeaderSkeleton.types";

/**
 * Placeholder of `SheetHeader`: token, art button (when the last sheet had art), tag row (when it had one), name, the real action
 * buttons for the role, and the identity facts.
 */
export function SheetHeaderSkeleton({ gm, art, tagged }: SheetHeaderSkeletonProps) {
  return (
    <Panel variant="primary" className={SHEET_HEADER_CLASSES}>
      <div className="flex shrink-0 flex-col items-center gap-2 @min-[45rem]:self-center">
        <AvatarSkeleton size="hero" />
        {art && (
          <div className="hidden @min-[45rem]:block">
            <ButtonSkeleton label={SHEET_ART_BUTTON_TEXT} size="sm" variant="ghost" icon="image" />
          </div>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1 @min-[45rem]:gap-4">
        <div className="flex items-start justify-between gap-3 @min-[45rem]:flex-wrap">
          <div className="min-w-0">
            {tagged && (
              <div className={SHEET_TAGS_ROW_CLASSES}>
                <Skeleton className="h-5 w-24" />
              </div>
            )}
            <p className="font-serif text-2xl @min-[45rem]:text-5xl">
              <Skeleton shape="text" className="w-44 max-w-full @min-[45rem]:w-80" />
            </p>
          </div>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center bg-black/50 text-muted-strong @min-[45rem]:hidden">
            <Icon name="ellipsis-vertical" size={18} />
          </span>
          <div className="hidden basis-full flex-wrap gap-2 @min-[45rem]:flex @min-[77rem]:basis-auto">
            <ButtonSkeleton label="Editar identidade" size="sm" icon="pen-line" />
            <ButtonSkeleton label="Animações" size="sm" icon="wand-sparkles" />
            {gm && <ButtonSkeleton label="Imagens" size="sm" icon="image" />}
            {gm ? (
              <ButtonSkeleton
                label="Subir de nível"
                size="sm"
                variant="mystic"
                icon="chevrons-up"
              />
            ) : (
              <p className="flex min-h-8 items-center gap-2 font-sans text-sm text-muted-strong">
                <Icon name="lock" size={14} aria-hidden="true" />
                {LEVEL_UP_LOCKED_TEXT}
              </p>
            )}
          </div>
        </div>
        <div className={SHEET_FACT_CLASSES.list}>
          {HEADER_FACT_LABELS.map((label) => (
            <div key={label} className={SHEET_FACT_CLASSES.item}>
              <p className={SHEET_FACT_CLASSES.label}>{label}</p>
              <p className={SHEET_FACT_CLASSES.value}>
                <Skeleton shape="text" className="w-14 max-w-full @min-[45rem]:w-24" />
              </p>
            </div>
          ))}
        </div>
      </div>
    </Panel>
  );
}
