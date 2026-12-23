"use client";

import { Button, Icon } from "@/shared/components/atoms";
import { IconButton } from "@/shared/components/molecules";

import { POPOUT_BUTTON_TEXT, POPOUT_ICON_CLASSES } from "./PopoutButton.constants";
import { usePopoutButton } from "./PopoutButton.hook";
import type { PopoutButtonProps } from "./PopoutButton.types";

export function PopoutButton({ target, label, variant = "icon" }: PopoutButtonProps) {
  const { onOpen } = usePopoutButton({ target });
  if (variant === "button") {
    return (
      <Button
        variant="ghost"
        size="sm"
        onClick={onOpen}
        icon={<Icon name="picture-in-picture-2" size={14} />}
      >
        {POPOUT_BUTTON_TEXT}
      </Button>
    );
  }
  return (
    <IconButton
      icon="picture-in-picture-2"
      iconSize={17}
      label={label}
      tooltip={POPOUT_BUTTON_TEXT}
      onClick={onOpen}
      className={POPOUT_ICON_CLASSES}
    />
  );
}
