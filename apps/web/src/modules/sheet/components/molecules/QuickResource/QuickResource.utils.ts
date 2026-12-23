import type { ISheetResource } from "@magista/shared";

/**
 * "12/30" as it reads on the compact bar ("-" for what is not set).
 */
export function resourceText({ current, max }: ISheetResource): string {
  return `${current ?? "-"}/${max ?? "-"}`;
}
