"use client";

import { Icon } from "@/shared/components/atoms";
import { Tooltip } from "@/shared/components/molecules/Tooltip";

import { useIconButton } from "./IconButton.hook";
import type { IconButtonProps } from "./IconButton.types";

/** A button with only an icon: always named, and the name shows on hover and on keyboard focus. */
export function IconButton({
  icon,
  iconSize = 18,
  label,
  tooltip = label,
  ...props
}: IconButtonProps) {
  const { anchor, handlers } = useIconButton(props);
  return (
    <>
      <button type="button" aria-label={label} {...props} {...handlers}>
        <Icon name={icon} size={iconSize} aria-hidden="true" />
      </button>
      <Tooltip text={tooltip} anchor={anchor} />
    </>
  );
}
