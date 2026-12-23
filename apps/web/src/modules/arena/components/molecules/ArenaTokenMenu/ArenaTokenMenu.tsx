"use client";

import { Icon } from "@/shared/components/atoms";

import { useArenaTokenMenu } from "./ArenaTokenMenu.hook";
import type { ArenaTokenMenuProps } from "./ArenaTokenMenu.types";
import { menuGroups, shortcutLabel } from "./ArenaTokenMenu.utils";

/**
 * Right-click menu of the tokens on the map: "Dano ou cura" and, for the GM, the token actions (configure,
 * hide, copy, paste, remove), plus "Abrir ficha" for a sheet the viewer can open.
 */
export function ArenaTokenMenu({ label, anchor, items, onClose }: ArenaTokenMenuProps) {
  const { menuRef, style, onKeyDown, onContextMenu, select } = useArenaTokenMenu({
    anchor,
    onClose,
  });
  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label={label}
      style={style}
      onKeyDown={onKeyDown}
      onContextMenu={onContextMenu}
      className="fixed z-40 max-h-[calc(100dvh-1rem)] w-60 overflow-y-auto animate-menu-in border border-primary/40 bg-void-800/95 py-1 [clip-path:var(--magista-clip-panel)] shadow-[0_12px_40px_rgba(0,0,0,0.6)] backdrop-blur-md lite:backdrop-blur-none"
    >
      {menuGroups(items).map((group, index) => (
        <div
          key={group.title}
          role="group"
          aria-label={group.title}
          className={index > 0 ? "border-t border-white/10" : ""}
        >
          <p
            aria-hidden="true"
            className="px-4 pt-2 pb-1 font-sans text-xs font-semibold tracking-[0.12em] text-label uppercase"
          >
            {group.title}
          </p>
          {group.items.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              tabIndex={-1}
              aria-keyshortcuts={item.shortcut}
              onClick={() => select(item)}
              className={`flex min-h-10 w-full cursor-pointer items-center gap-3 px-4 text-left font-sans text-sm transition-colors duration-150 hover:bg-white/5 focus-visible:bg-white/5 focus-visible:outline-offset-[-2px] pointer-coarse:min-h-11 ${item.destructive ? "text-error" : "text-foreground"}`}
            >
              <Icon name={item.icon} size={16} aria-hidden="true" />
              {item.label}
              {item.shortcut && (
                <kbd aria-hidden="true" className="ml-auto font-sans text-xs text-muted-strong">
                  {shortcutLabel(item.shortcut)}
                </kbd>
              )}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
