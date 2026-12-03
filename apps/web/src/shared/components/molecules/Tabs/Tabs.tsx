"use client";

import { Avatar, Icon } from "@/shared/components/atoms";
import { Tooltip } from "@/shared/components/molecules/Tooltip";

import { TABLIST_CLASSES } from "./Tabs.constants";
import { useTabs } from "./Tabs.hook";
import type { TabsProps } from "./Tabs.types";
import { tabIds, tabVariantClasses } from "./Tabs.utils";

export function Tabs<K extends string>(props: TabsProps<K>) {
  const {
    items,
    active,
    onChange,
    label,
    idPrefix,
    dense = false,
    container = false,
    iconOnly = false,
  } = props;
  const variant = tabVariantClasses(dense, container, iconOnly);
  const { onKeyDown, tooltip, onPointerEnter, onFocus, hideTooltip } = useTabs(props);
  return (
    <div
      role="tablist"
      aria-label={label}
      className={iconOnly ? TABLIST_CLASSES.wrap : TABLIST_CLASSES.scroll}
    >
      {items.map((item) => {
        const selected = item.key === active;
        const ids = tabIds(idPrefix, item.key);
        return (
          <button
            key={item.key}
            id={ids.tab}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={ids.panel}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.key)}
            onKeyDown={onKeyDown}
            onPointerEnter={onPointerEnter(item.label)}
            onPointerLeave={hideTooltip}
            onFocus={onFocus(item.label)}
            onBlur={hideTooltip}
            className={`flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-1 border-b-2 px-1 font-sans text-xs font-semibold transition-colors ${variant} ${selected ? "border-primary text-foreground" : "border-transparent text-muted-strong hover:border-white/20 hover:text-foreground"} ${item.className ?? ""}`}
          >
            {item.portrait !== undefined ? (
              <Avatar
                src={item.portrait}
                name={item.label}
                size="xs"
                decorative
                className={selected ? "" : "opacity-80"}
              />
            ) : (
              item.icon && (
                <Icon
                  name={item.icon}
                  size={iconOnly ? 18 : 16}
                  className={selected ? "text-accent-text" : ""}
                />
              )
            )}
            {iconOnly ? <span className="sr-only">{item.label}</span> : item.label}
          </button>
        );
      })}
      {iconOnly && <Tooltip text={tooltip?.text ?? ""} anchor={tooltip?.anchor ?? null} />}
    </div>
  );
}
