import type { FeatureKey } from "@magista/shared";

import type { FeatureSlotProps } from "@/modules/features/features.types";
import type { SheetSectionProps } from "@/modules/sheet/sheet.types";

export interface SheetTraitsProps extends SheetSectionProps, FeatureSlotProps {
  features: readonly FeatureKey[];
}
