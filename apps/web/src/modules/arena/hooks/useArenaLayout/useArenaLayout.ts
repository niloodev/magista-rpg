"use client";

import { useMemo, useState } from "react";
import { useShallow } from "zustand/react/shallow";

import { ARENA_PLAYER_TABS } from "@/modules/arena/arena.constants";
import type {
  ArenaDockSide,
  ArenaSidebarTab,
  IArenaSidebarState,
} from "@/modules/arena/arena.types";
import {
  dockedTabsOf,
  dockSideOf,
  fitPanels,
  onePanelOnNarrow,
  patchSidebar,
  readSidebarState,
  saveSidebarState,
  sheetNameOf,
} from "@/modules/arena/arena.utils";
import { sheetNames } from "@/modules/sheet/store";
import { useApp, useAppStoreApi } from "@/modules/shell/store";
import { useStableCallback, useViewportWidth } from "@/shared/hooks";

/**
 * The side panels of the Arena and the sheets docked on them: which are open, how wide they are (kept on this
 * device), what room they leave for the board and where a sheet opens.
 */
export function useArenaLayout(isGm: boolean) {
  const store = useAppStoreApi();
  const { docked, dockTab } = useApp(
    useShallow((state) => ({ docked: state.arena.docked, dockTab: state.arena.dockTab })),
  );
  const namesById = useApp(useShallow((state) => sheetNames(state.sheets)));
  const libraryCharacters = useApp((state) => state.library.characters);
  const [savedSidebar, setSidebar] = useState<IArenaSidebarState>(readSidebarState);
  const viewportWidth = useViewportWidth();
  const sidebar = useMemo(
    () => onePanelOnNarrow(savedSidebar, viewportWidth),
    [savedSidebar, viewportWidth],
  );

  const updateSidebar = (patch: Partial<IArenaSidebarState>, persist = true) => {
    const next = patchSidebar(savedSidebar, patch, viewportWidth);
    setSidebar(next);
    if (persist) saveSidebarState(next);
  };

  const { left: insetLeft, right: insetRight } = fitPanels(
    sidebar.rollsOpen ? sidebar.rollsWidth : 0,
    sidebar.open ? sidebar.width : 0,
    viewportWidth,
  );

  const onDock = useStableCallback((characterId: string, side: ArenaDockSide) => {
    store.getState().dockArenaSheet(characterId, side);
    updateSidebar(side === "left" ? { rollsOpen: true } : { open: true });
  });

  const openSheet = useStableCallback((characterId: string) => {
    const side = dockSideOf(docked, characterId);
    if (!side) {
      store.getState().openArenaSheet(characterId);
      return;
    }
    store.getState().showDockTab(side, characterId);
    updateSidebar(side === "left" ? { rollsOpen: true } : { open: true });
  });

  const showDockTab = useApp((state) => state.showDockTab);
  const dockedLeft = useMemo(
    () => dockedTabsOf("left", docked, dockTab, namesById, libraryCharacters, showDockTab),
    [docked, dockTab, namesById, libraryCharacters, showDockTab],
  );
  const dockedRight = useMemo(
    () => dockedTabsOf("right", docked, dockTab, namesById, libraryCharacters, showDockTab),
    [docked, dockTab, namesById, libraryCharacters, showDockTab],
  );
  const windowPanels = useMemo(
    () => ({ left: insetLeft, right: insetRight }),
    [insetLeft, insetRight],
  );
  const onUndock = useStableCallback((characterId: string) =>
    store.getState().undockArenaSheet(characterId),
  );
  const onCloseDocked = useStableCallback((characterId: string) =>
    store.getState().closeDockedSheet(characterId),
  );

  return {
    sidebar,
    openSheet,
    panels: {
      stageInsetRight: insetRight,
      stageInsetLeft: insetLeft,
      hudStyle: windowPanels,
      sidebarWidth: insetRight || sidebar.width,
      rollsWidth: insetLeft || sidebar.rollsWidth,
      onSidebarResize: (width: number) => updateSidebar({ width }, false),
      onSidebarResizeCommit: (width: number) => updateSidebar({ width }),
      onRollsResize: (rollsWidth: number) => updateSidebar({ rollsWidth }, false),
      onRollsResizeCommit: (rollsWidth: number) => updateSidebar({ rollsWidth }),
      rollsOpen: sidebar.rollsOpen,
      onRollsOpen: (rollsOpen: boolean) => updateSidebar({ rollsOpen }),
      sidebarOpen: sidebar.open,
      sidebarTab: isGm || ARENA_PLAYER_TABS.includes(sidebar.tab) ? sidebar.tab : "characters",
      onSidebarTab: (tab: ArenaSidebarTab) => updateSidebar({ tab }),
      onSidebarOpen: (open: boolean) => updateSidebar({ open }),
      onOpenCharacter: openSheet,
      dockedLeft,
      dockedRight,
      windowPanels,
      onDock,
      onUndock,
      sheetNameFor: (characterId: string) => sheetNameOf(characterId, namesById, libraryCharacters),
      onCloseDocked,
    },
  };
}
