import { memo } from "react";

import { FeatureSlots } from "@/modules/features/components";
import { TraitsPanel } from "@/modules/sheet/components/organisms";

import type { SheetTraitsProps } from "./SheetTraits.types";

/** The "Traços" tab: the traits of the sheet with what the special tags add above and below them. */
export const SheetTraits = memo(function SheetTraits({
  features,
  characterId,
  traits,
  onBeforeShare,
  ...section
}: SheetTraitsProps) {
  const featureSlot = { features, characterId, traits, onBeforeShare };
  return (
    <>
      <TraitsPanel {...section} addon={<FeatureSlots {...featureSlot} slot="traitsAddon" />} />
      <FeatureSlots {...featureSlot} slot="traitsSection" />
    </>
  );
});
