"use client";

import { useState } from "react";
import type { FocusEvent, KeyboardEvent, PointerEvent } from "react";

import { anchorOf } from "@/shared/components/molecules/Tooltip";

import type { ITabTooltip, TabsProps } from "./Tabs.types";
import { tabIds } from "./Tabs.utils";

/**
 * WAI-ARIA tabs keyboard model: arrows move and activate, Home/End jump to the ends. Icon-only tabs also get the
 * label in a tooltip on hover or keyboard focus (Esc hides it).
 */
export function useTabs<K extends string>({
  items,
  active,
  onChange,
  idPrefix,
  iconOnly = false,
}: TabsProps<K>) {
  const [tooltip, setTooltip] = useState<ITabTooltip | null>(null);

  const focusTab = (key: K) => {
    onChange(key);
    document.getElementById(tabIds(idPrefix, key).tab)?.focus();
  };

  const showTooltip = (label: string, target: Element) => {
    if (iconOnly) setTooltip({ text: label, anchor: anchorOf(target) });
  };
  const hideTooltip = () => setTooltip(null);

  const onPointerEnter = (label: string) => (event: PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType !== "touch") showTooltip(label, event.currentTarget);
  };
  const onFocus = (label: string) => (event: FocusEvent<HTMLButtonElement>) => {
    if (event.currentTarget.matches(":focus-visible")) showTooltip(label, event.currentTarget);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Escape") {
      hideTooltip();
      return;
    }
    const visible = items.filter((item) => {
      const element = document.getElementById(tabIds(idPrefix, item.key).tab);
      return element !== null && element.offsetParent !== null;
    });
    const index = visible.findIndex((item) => item.key === active);
    const moves: Record<string, number | undefined> = {
      ArrowRight: (index + 1) % visible.length,
      ArrowLeft: (index - 1 + visible.length) % visible.length,
      Home: 0,
      End: visible.length - 1,
    };
    const next = moves[event.key];
    const target = next === undefined ? undefined : visible[next];
    if (!target) return;
    event.preventDefault();
    focusTab(target.key);
  };

  return { onKeyDown, tooltip, onPointerEnter, onFocus, hideTooltip };
}
