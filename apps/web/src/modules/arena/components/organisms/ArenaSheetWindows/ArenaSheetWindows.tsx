"use client";

import { memo } from "react";

import {
  ARENA_DOCK_TEXTS,
  ARENA_SHEET_WINDOW_LAYOUT,
  ARENA_SHEET_WINDOW_TEXTS,
  ARENA_WINDOW_ICON_BUTTON,
} from "@/modules/arena/arena.constants";
import { SheetPage } from "@/modules/sheet/components/pages";
import { IconButton } from "@/shared/components/molecules";
import { FloatingWindow } from "@/shared/components/organisms";

import { ArenaDockHint } from "../../molecules";
import { useArenaSheetWindows } from "./ArenaSheetWindows.hook";
import type { ArenaSheetWindowsProps } from "./ArenaSheetWindows.types";

/**
 * Sheets open over the Arena in floating windows (several at once, the pressed one comes to the front), each
 * with the full sheet in its panel layout and a button to move it to a browser window.
 */
export const ArenaSheetWindows = memo(function ArenaSheetWindows(props: ArenaSheetWindowsProps) {
  const {
    windows,
    dropZone,
    dropWidth,
    ghostId,
    onDragPoint,
    onDockLeft,
    onDockRight,
    rectOf,
    onRectChange,
    onActivate,
    onClose,
    onPopout,
  } = useArenaSheetWindows(props);
  return (
    <>
      {windows.map((item) => (
        <FloatingWindow
          key={item.id}
          title={item.title}
          rect={rectOf(item.id, item.slot)}
          zIndex={item.zIndex}
          ghost={ghostId === item.id}
          minTop={ARENA_SHEET_WINDOW_LAYOUT.minTop}
          onRectChange={(rect, commit) => onRectChange(item.id, rect, commit)}
          onActivate={() => onActivate(item.id)}
          onDragPoint={(point, done) => onDragPoint(item.id, point, done)}
          onClose={() => onClose(item.id)}
          closeLabel={ARENA_SHEET_WINDOW_TEXTS.close(item.name)}
          actions={
            <>
              <IconButton
                icon="panel-left-open"
                iconSize={17}
                label={ARENA_DOCK_TEXTS.dockLeft(item.name)}
                onClick={() => onDockLeft(item.id)}
                className={ARENA_WINDOW_ICON_BUTTON}
              />
              <IconButton
                icon="panel-right-open"
                iconSize={17}
                label={ARENA_DOCK_TEXTS.dockRight(item.name)}
                onClick={() => onDockRight(item.id)}
                className={ARENA_WINDOW_ICON_BUTTON}
              />
              <IconButton
                icon="picture-in-picture-2"
                iconSize={17}
                label={ARENA_SHEET_WINDOW_TEXTS.popout(item.name)}
                onClick={() => onPopout(item.id)}
                className={ARENA_WINDOW_ICON_BUTTON}
              />
            </>
          }
        >
          <SheetPage characterId={item.id} variant="panel" />
        </FloatingWindow>
      ))}
      {dropZone && <ArenaDockHint side={dropZone} width={dropWidth} />}
    </>
  );
});
