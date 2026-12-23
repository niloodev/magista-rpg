"use client";

import { Tooltip } from "@/shared/components/molecules/Tooltip";

import { useHintTrigger } from "./HintTrigger.hook";
import type { HintTriggerProps } from "./HintTrigger.types";

/** An abbreviation that explains itself (CA, BP, CD), also by touch, where a `title` never shows. */
export function HintTrigger({ text, children, className }: HintTriggerProps) {
  const { anchor, handlers } = useHintTrigger();
  return (
    <>
      <button
        type="button"
        aria-label={text}
        className={`cursor-help ${className ?? ""}`}
        {...handlers}
      >
        {children}
      </button>
      <Tooltip text={text} anchor={anchor} />
    </>
  );
}
