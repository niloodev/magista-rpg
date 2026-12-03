"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";

import { ACTION_MENU_AREA_SELECTOR, MENU_ITEM_SELECTOR } from "./ActionMenu.constants";
import type { ActionMenuItem } from "./ActionMenu.types";
import { alignsStart, shouldOpenUp, visibleBounds } from "./ActionMenu.utils";

/**
 * Menu button behaviour (WAI-ARIA menu pattern): opens on click or arrows (and on a right click anywhere on the
 * row or card marked with `ACTION_MENU_AREA`), moves focus with arrows, Home/End, closes on Esc, Tab or outside
 * click and returns focus to the button. It opens up when there is no room below inside its scroll area.
 */
export function useActionMenu() {
  const [open, setOpen] = useState(false);
  const [alignStart, setAlignStart] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const itemsOf = () =>
    Array.from(menuRef.current?.querySelectorAll<HTMLElement>(MENU_ITEM_SELECTOR) ?? []);

  const focusItem = (index: number) => {
    const items = itemsOf();
    if (items.length === 0) return;
    items[(index + items.length) % items.length]?.focus();
  };

  const toggle = () => {
    setAlignStart(alignsStart(buttonRef.current?.getBoundingClientRect()));
    setOpen((current) => !current);
  };

  useLayoutEffect(() => {
    const button = buttonRef.current;
    const menu = menuRef.current;
    if (!open || !button || !menu) {
      setOpenUp(false);
      return;
    }
    setOpenUp(
      shouldOpenUp(button.getBoundingClientRect(), menu.offsetHeight, visibleBounds(button)),
    );
  }, [open]);

  useEffect(() => {
    const area = rootRef.current?.closest<HTMLElement>(ACTION_MENU_AREA_SELECTOR);
    if (!area) return;
    const onContextMenu = (event: MouseEvent) => {
      if (event.defaultPrevented) return;
      if ((event.target as Element).closest(ACTION_MENU_AREA_SELECTOR) !== area) return;
      event.preventDefault();
      setAlignStart(alignsStart(buttonRef.current?.getBoundingClientRect()));
      setOpen(true);
    };
    area.addEventListener("contextmenu", onContextMenu);
    return () => area.removeEventListener("contextmenu", onContextMenu);
  }, []);

  const close = (returnFocus = true) => {
    setOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    window.requestAnimationFrame(() =>
      menuRef.current?.querySelector<HTMLElement>(MENU_ITEM_SELECTOR)?.focus(),
    );
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (menuRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const onButtonKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if ((event.key === "ArrowDown" || event.key === "ArrowUp") && !open) {
      event.preventDefault();
      toggle();
    }
  };

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const items = itemsOf();
    const current = items.indexOf(document.activeElement as HTMLElement);
    const moves: Record<string, number> = {
      ArrowDown: current + 1,
      ArrowUp: current - 1,
      Home: 0,
      End: items.length - 1,
    };
    if (event.key in moves) {
      event.preventDefault();
      focusItem(moves[event.key] ?? 0);
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (event.key === "Tab") {
      close(false);
    }
  };

  const select = (item: ActionMenuItem) => {
    close();
    item.onSelect();
  };

  return {
    open,
    openUp,
    menuId,
    rootRef,
    buttonRef,
    menuRef,
    alignStart,
    toggle,
    onButtonKeyDown,
    onMenuKeyDown,
    select,
  };
}
