import { memo } from "react";

import {
  ARENA_HELP_TEXTS,
  ARENA_ZOOM_GROUP_LABEL,
  ARENA_ZOOM_LABELS,
} from "@/modules/arena/arena.constants";
import { IconButton } from "@/shared/components/molecules";

import { ARENA_TOOL_BUTTON_CLASSES, ARENA_TOOL_GROUP_CLASSES } from "./ArenaZoomControls.constants";
import type { ArenaZoomControlsProps } from "./ArenaZoomControls.types";

export const ArenaZoomControls = memo(function ArenaZoomControls({
  onZoomIn,
  onZoomOut,
  onFit,
  onHelp,
  className,
}: ArenaZoomControlsProps) {
  return (
    <div
      role="group"
      aria-label={ARENA_ZOOM_GROUP_LABEL}
      className={`${ARENA_TOOL_GROUP_CLASSES} ${className ?? ""}`}
    >
      <IconButton
        icon="zoom-in"
        iconSize={18}
        label={ARENA_ZOOM_LABELS.in}
        onClick={onZoomIn}
        className={ARENA_TOOL_BUTTON_CLASSES}
      />
      <IconButton
        icon="zoom-out"
        iconSize={18}
        label={ARENA_ZOOM_LABELS.out}
        onClick={onZoomOut}
        className={ARENA_TOOL_BUTTON_CLASSES}
      />
      <IconButton
        icon="maximize"
        iconSize={18}
        label={ARENA_ZOOM_LABELS.fit}
        onClick={onFit}
        className={ARENA_TOOL_BUTTON_CLASSES}
      />
      <IconButton
        icon="circle-question-mark"
        iconSize={18}
        label={ARENA_HELP_TEXTS.open}
        onClick={onHelp}
        className={ARENA_TOOL_BUTTON_CLASSES}
      />
    </div>
  );
});
