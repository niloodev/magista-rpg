import type { ResourceTone } from "@/modules/sheet/components/molecules/ResourceBar";

export interface ResourceMaxProps {
  label: string;
  tone: ResourceTone;
  value: number | null;
  /** Players see it, only the GM changes it. */
  locked: boolean;
  onChange: (max: number | null) => void;
}
