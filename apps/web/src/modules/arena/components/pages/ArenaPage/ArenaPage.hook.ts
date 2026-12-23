"use client";

import {
  ARENA_TOKEN_SIZE_DEFAULT,
  type IArenaBounds,
  type IArenaPoint,
  type IMoveArenaTokenInput,
  WORLD_MAP_BOARD,
  WORLD_PARTY_ID,
} from "@magista/shared";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";

import { toMediaUrl } from "@/core/services/http";
import {
  ARENA_CONFIRMATION_MS,
  ARENA_EMPTY_BOUNDS,
  ARENA_EMPTY_TEXTS,
  ARENA_STAGE_LABEL,
  ARENA_MY_TRAY_LABEL,
  ARENA_SELECTION_TEXTS,
  ARENA_WORLD_VIEW,
  WORLD_MAP_URL,
  WORLD_TEXTS,
} from "@/modules/arena/arena.constants";
import type { ArenaSelectionMode, IArenaStageControls } from "@/modules/arena/arena.types";
import { selectionSummary, toRenderTokens } from "@/modules/arena/arena.utils";
import {
  useArenaTokenActions,
  useArenaTokenPlacement,
  useArenaTokenStatus,
  useArenaAssets,
  useArenaTurns,
  useArenaWorld,
  useArenaLayout,
  useArenaLive,
  useArenaSession,
  useArenaShortcuts,
  useArenaTokenEdits,
  useArenaTray,
} from "@/modules/arena/hooks";
import { useApp, useAppStoreApi } from "@/modules/shell/store";
import { useShowcaseBarArea } from "@/modules/showcase/hooks";
import { useIsDesktopViewport, useStableCallback } from "@/shared/hooks";

import {
  changeMenuOf,
  effectPickerOf,
  fillConfirmOf,
  selectionSlotOf,
  showcaseAreaOf,
  tokenSettingsOf,
} from "./ArenaPage.utils";

/**
 * Drives the Arena page: puts together what each part of it does (loading and live events, token edits, panels and
 * docked sheets, what is live, shortcuts, turns, the world map) and hands the view its props.
 */
export function useArenaPage() {
  const store = useAppStoreApi();
  const isGm = useApp((state) => state.session.data?.account.role === "GM");
  const connection = useApp((state) => state.table.connection);
  const showcasing = useApp((state) => state.showcase.active !== null);
  const memberCount = useApp((state) => state.table.members.length);
  const { status, view, error, selectedTokenIds } = useApp(
    useShallow((state) => ({
      status: state.arena.status,
      view: state.arena.view,
      error: state.arena.error,
      selectedTokenIds: state.arena.selectedTokenIds,
    })),
  );
  const libraryCharacters = useApp((state) => state.library.characters);
  const desktop = useIsDesktopViewport();
  const controlsRef = useRef<IArenaStageControls | null>(null);
  const boundsRef = useRef<IArenaBounds>(ARENA_EMPTY_BOUNDS);
  const [helpOpen, setHelpOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [confirmation, setConfirmation] = useState<{ text: string } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [mapFailed, setMapFailed] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const onConfirm = useCallback((text: string) => {
    setAnnouncement(text);
    setConfirmation({ text });
  }, []);
  useEffect(() => {
    if (!confirmation) return;
    const timer = window.setTimeout(() => setConfirmation(null), ARENA_CONFIRMATION_MS);
    return () => window.clearTimeout(timer);
  }, [confirmation]);
  const { sidebar, openSheet, panels } = useArenaLayout(isGm);
  const { windowPanels } = panels;
  const showcaseBar = isGm && showcasing;
  useShowcaseBarArea(desktop && showcaseBar ? showcaseAreaOf(windowPanels) : null);
  const { load, edits } = useArenaSession({ desktop, onError: setActionError });
  const isPartyPending = useCallback(() => edits.nudgeOf(WORLD_PARTY_ID) !== undefined, [edits]);

  const { assetScreen } = useArenaAssets(desktop, controlsRef);
  const reload = useStableCallback(() => void load());
  const world = useArenaWorld({
    isPartyPending,
    isGm,
    onAnnounce: setAnnouncement,
    onError: setActionError,
    onReload: reload,
  });
  const worldView = world.world;
  const live = useArenaLive({
    isGm,
    view,
    setWorldLive: world.setLive,
    previewWorld: world.previewWorld,
    onAnnounce: setAnnouncement,
    onError: setActionError,
  });

  const renderTokens = useMemo(
    () => (view ? toRenderTokens(view, isGm, toMediaUrl) : []),
    [view, isGm],
  );

  const sceneName = worldView ? WORLD_TEXTS.name : (view?.scene?.name ?? null);
  const trayTokens = useArenaTray({
    isGm,
    view,
    ready: status === "ready",
    renderTokens,
    sceneName,
    sidebar,
  });

  const onSelect = useCallback(
    (tokenIds: string[], mode: ArenaSelectionMode) =>
      store.getState().selectArenaTokens(tokenIds, mode),
    [store],
  );

  const onBounds = useCallback((bounds: IArenaBounds) => {
    boundsRef.current = bounds;
  }, []);

  const selectedTokens = useMemo(() => {
    const ids = new Set(selectedTokenIds);
    return view?.tokens.filter((token) => ids.has(token.id)) ?? [];
  }, [view, selectedTokenIds]);

  const tokenEdits = useArenaTokenEdits({
    isGm,
    edits,
    load,
    renderTokens,
    selectedTokens,
    selectedTokenIds,
    boundsRef,
    moveParty: world.moveParty,
    onAnnounce: setAnnouncement,
    onError: setActionError,
  });
  const { saveTokens } = tokenEdits;

  const tokenStatus = useArenaTokenStatus({ isGm, controlsRef, onAnnounce: onConfirm });
  const { openChangeMenu } = tokenStatus;
  const summary = selectionSummary(selectedTokens, isGm, view?.controllableCharacterIds ?? []);
  const { allHidden, sheetTarget } = summary;

  const onToggleHidden = useStableCallback(
    () => void saveTokens(selectedTokens.map((token) => ({ id: token.id, hidden: !allHidden }))),
  );

  const onConfirmRemove = async () => {
    setConfirmRemove(false);
    await tokenEdits.removeSelected();
  };

  const onPickToken = useStableCallback((tokenId: string) => {
    store.getState().selectArenaTokens([tokenId], "replace");
    controlsRef.current?.centerOn(tokenId);
  });

  const isOverMap = useCallback(
    (point: { x: number; y: number }) =>
      controlsRef.current?.clientToWorld(point.x, point.y) != null,
    [],
  );

  const tokenPreviewSize = useCallback(
    () => ARENA_TOKEN_SIZE_DEFAULT * (controlsRef.current?.zoom() ?? 1),
    [],
  );

  const onOpenProfile = useStableCallback(() => setProfileOpen(true));
  const onRequestRemove = useStableCallback(() => setConfirmRemove(true));
  const onZoomIn = useStableCallback(() => controlsRef.current?.zoomIn());
  const onZoomOut = useStableCallback(() => controlsRef.current?.zoomOut());
  const onFit = useStableCallback(() => controlsRef.current?.fit());

  const scene = view?.scene ?? null;
  const placement = useArenaTokenPlacement({
    sceneId: scene?.id ?? null,
    enabled: status === "ready",
    controlsRef,
    boundsRef,
    onError: setActionError,
  });
  const onPlaceCharacter = useStableCallback(placement.placeCharacter);
  const onPlaceImage = useStableCallback(placement.dropLibraryImage);
  const onDrop = useStableCallback(
    (moves: IMoveArenaTokenInput[]) => void tokenEdits.commitMoves(moves),
  );
  const onDropCharacter = useStableCallback(placement.dropCharacter);
  const onNewNpc = useStableCallback(placement.openNpcDialog);
  const onDropFiles = useStableCallback(placement.dropImages);
  const onDropCharacterId = useStableCallback(
    (characterId: string, point: { x: number; y: number }) => {
      const character = libraryCharacters.find((entry) => entry.id === characterId);
      if (character) placement.dropCharacter(character, point);
    },
  );
  const showsWorld = worldView !== null;
  const stageScene = useMemo(
    () =>
      showsWorld
        ? {
            id: ARENA_WORLD_VIEW,
            kind: "world" as const,
            mapUrl: WORLD_MAP_URL,
            width: WORLD_MAP_BOARD.width,
            height: WORLD_MAP_BOARD.height,
          }
        : scene
          ? {
              id: scene.id,
              kind: "scene" as const,
              mapUrl: toMediaUrl(scene.mapUrl),
              width: scene.width,
              height: scene.height,
            }
          : null,
    [scene, showsWorld],
  );

  const onOpenSelectedSheet = useStableCallback(() => {
    if (sheetTarget) openSheet(sheetTarget);
  });

  const controllableIds = useMemo(
    () => new Set(renderTokens.filter((token) => token.controllable).map((token) => token.id)),
    [renderTokens],
  );
  const canRemove =
    selectedTokens.length > 0 &&
    (isGm || selectedTokens.every((token) => controllableIds.has(token.id)));
  const turns = useArenaTurns({
    isGm,
    selectedTokens,
    controllableIds,
    onPickToken,
    onAnnounce: setAnnouncement,
    onError: setActionError,
  });
  const { open: turnsOpen, rows: turnRows, round, started, yourTurn, currentName } = turns;
  const turnHandlers = turns.handlers;
  const turnPanels = useStableCallback(() => windowPanels);
  const turnWindow = useMemo(
    () =>
      turnsOpen && scene
        ? {
            isGm,
            rows: turnRows,
            round,
            currentName,
            started,
            yourTurn,
            initialPanels: turnPanels,
            ...turnHandlers,
          }
        : null,
    [
      turnsOpen,
      scene,
      isGm,
      turnRows,
      round,
      currentName,
      started,
      yourTurn,
      turnPanels,
      turnHandlers,
    ],
  );
  const onToggleTurns = turns.toggle;
  const turnsButton = useMemo(
    () => (scene ? { open: turnsOpen, yourTurn, onToggle: onToggleTurns } : null),
    [scene, turnsOpen, yourTurn, onToggleTurns],
  );
  const onApplyChangeAt = useStableCallback((point: IArenaPoint) => openChangeMenu(null, point));
  const tokenActions = useArenaTokenActions({
    isGm,
    sceneId: scene?.id ?? null,
    selectedTokens,
    selectedTokenIds,
    controlsRef,
    boundsRef,
    allHidden,
    canOpenSheet: sheetTarget !== null,
    canRemove,
    onApplyChange: onApplyChangeAt,
    onConfigure: tokenStatus.openSettings,
    onToggleHidden,
    onOpenSheet: onOpenSelectedSheet,
    onRemove: onRequestRemove,
    turnActions: turns.menuActions,
    onAnnounce: onConfirm,
    onError: setActionError,
  });
  const onTokenMenu = useStableCallback((tokenId: string | null, client: IArenaPoint) => {
    if (!showsWorld) tokenActions.openMenu(tokenId, client);
  });

  const onMoreActions = useStableCallback((button: DOMRect) =>
    tokenActions.openMenu(selectedTokens[0]?.id ?? null, { x: button.left, y: button.top }),
  );
  const onApplyToSelection = useStableCallback(() => openChangeMenu(null, null));
  const onOpenHelp = useStableCallback(() => setHelpOpen(true));

  const tokenIds = useMemo(() => renderTokens.map((token) => token.id), [renderTokens]);
  const onStageKeyDown = useArenaShortcuts({
    controlsRef,
    tokenIds,
    selectedId: selectedTokens[0]?.id ?? null,
    canRemove,
    nudge: tokenEdits.nudgeSelected,
    copySelection: tokenActions.copySelection,
    paste: tokenActions.paste,
    openMenu: tokenActions.openMenu,
    onChange: onApplyToSelection,
    onRemove: onRequestRemove,
  });

  return {
    assetScreen,
    contentInert: assetScreen !== null && !assetScreen.closing,
    isGm,
    status,
    loadError: error,
    scene,
    sceneName,
    mapShown: Boolean(scene) || showsWorld,
    stageScene,
    stageLabel: showsWorld
      ? WORLD_TEXTS.stageLabel
      : scene
        ? ARENA_STAGE_LABEL(scene.name, renderTokens.length)
        : "",
    worldFog: world.worldFog,
    fogAlpha: world.fogAlpha,
    brush: world.brush,
    onFogStroke: world.onFogStroke,
    fogTools: world.fogTools,
    fillConfirm: fillConfirmOf(world.confirmFill),
    onConfirmFill: world.onConfirmFill,
    onCancelFill: world.onCancelFill,
    placementBlocked: showsWorld ? WORLD_TEXTS.noTokens : null,
    empty: isGm ? ARENA_EMPTY_TEXTS.gm : ARENA_EMPTY_TEXTS.player,
    notice: actionError ?? (status === "ready" ? error : null),
    mapFailed,
    onMapError: setMapFailed,
    onRetryMap: () => controlsRef.current?.retryMap(),
    renderTokens,
    trayTokens,
    trayLabel: ARENA_MY_TRAY_LABEL,
    selectedTokenIds,
    selectedTokenId: selectedTokenIds.length === 1 ? (selectedTokenIds[0] ?? null) : null,
    desktop,
    connection,
    memberCount,
    controlsRef,
    announcement,
    confirmation: confirmation?.text ?? null,
    helpOpen,
    onOpenHelp,
    onCloseHelp: () => setHelpOpen(false),
    onMoreActions,
    onApplyToSelection,
    turnBand: turns.band,
    profileOpen,
    onOpenProfile,
    onCloseProfile: () => setProfileOpen(false),
    onRetry: () => void load(),
    onSelect,
    onDrop,
    onResize: tokenEdits.onResize,
    selection:
      selectedTokens.length > 0
        ? {
            label: ARENA_SELECTION_TEXTS.count(selectedTokens.length),
            size: summary.size,
            allHidden,
            canOpenSheet: sheetTarget !== null,
            status: tokenStatus.selectionStatus,
          }
        : null,
    onTokenMenu,
    tokenMenu: tokenActions.menu ? { ...tokenActions.menu, onClose: tokenActions.closeMenu } : null,
    changeMenu: changeMenuOf(tokenStatus),
    changeMenuInBar: tokenStatus.changeMenu?.anchor === null,
    effectPicker: effectPickerOf(tokenStatus),
    tokenSettings: isGm ? tokenSettingsOf(tokenStatus, openSheet) : null,
    onSizeChange: tokenEdits.onSizeChange,
    confirmRemove,
    confirmRemoveTitle: ARENA_SELECTION_TEXTS.confirmTitle(selectedTokens.length),
    confirmRemoveMessage: ARENA_SELECTION_TEXTS.confirmMessage(selectedTokens.length),
    onConfirmRemove,
    onCancelRemove: () => setConfirmRemove(false),
    onBounds,
    onPickToken,
    onStageKeyDown,
    ...panels,
    canPlace: Boolean(scene) && status === "ready",
    isOverMap,
    tokenPreviewSize,
    onPlaceCharacter,
    onPlaceImage,
    onDropCharacter,
    npcDialogOpen: placement.npcDialogOpen,
    onNewNpc,
    onCloseNpc: placement.closeNpcDialog,
    selectionSlotClassName: selectionSlotOf({
      tray: trayTokens.length > 0,
      showcase: showcaseBar,
    }),
    onSubmitNpc: placement.submitNpc,
    onDropFiles: isGm && scene && status === "ready" ? onDropFiles : undefined,
    onDropCharacterId: !isGm && scene && status === "ready" ? onDropCharacterId : undefined,
    imageDrop: placement.imageDrop
      ? {
          files: placement.imageDrop.files,
          images: placement.imageDrop.images,
          onSubmit: placement.submitImageDrop,
          onClose: placement.closeImageDrop,
        }
      : null,
    ...live,
    onZoomIn,
    onZoomOut,
    onFit,
    turnWindow,
    turnsButton,
    turnTokenId: turns.currentTokenId,
    confirmClearTurns: turns.confirmClear,
    onConfirmClearTurns: turns.onConfirmClear,
    onCancelClearTurns: turns.onCancelClear,
  };
}
