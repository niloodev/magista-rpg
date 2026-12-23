"use client";

import {
  ARENA_SCENE_NOT_FOUND_MESSAGE,
  ARENA_TOKEN_SIZE_DEFAULT,
  clampToMap,
  isErrorResult,
  type IArenaBounds,
  ARENA_TOKEN_SIZE_MAX,
  ARENA_TOKEN_SIZE_MIN,
  type IArenaPoint,
  type IArenaSceneEvent,
  type IArenaToken,
  type IArenaTokenPatch,
  type IMoveArenaTokenInput,
  WORLD_MAP_BOARD,
  WORLD_PARTY_ID,
} from "@magista/shared";
import { type KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";

import { toMediaUrl } from "@/core/services/http";
import {
  ARENA_EMPTY_BOUNDS,
  ARENA_EMPTY_TEXTS,
  ARENA_HINT_DELAY_MS,
  ARENA_HINT_KEY,
  ARENA_MOVED_LABEL,
  ARENA_STAGE_LABEL,
  ARENA_MY_TRAY_LABEL,
  ARENA_NUDGE_COMMIT_MS,
  ARENA_NUDGE_STEP,
  ARENA_NUDGE_STEP_LARGE,
  ARENA_PLAYER_TABS,
  ARENA_PREVIEW_TEXTS,
  ARENA_SELECTION_TEXTS,
  ARENA_SIZE_COMMIT_MS,
  ARENA_SELECTION_BAR_SLOT,
  ARENA_WORLD_VIEW,
  WORLD_MAP_URL,
  WORLD_TEXTS,
} from "@/modules/arena/arena.constants";
import type {
  ArenaDockSide,
  ArenaSelectionMode,
  ArenaSidebarTab,
  IArenaSidebarState,
  IArenaSizeUpdate,
  IArenaStageControls,
} from "@/modules/arena/arena.types";
import {
  arenaHint,
  arrowDelta,
  roundPoint,
  selectionSummary,
  readSidebarState,
  saveSidebarState,
  toRenderTokens,
  dockSideOf,
  fitPanels,
  onePanelOnNarrow,
  patchSidebar,
  dockedTabsOf,
  sheetNameOf,
  tokenDisplayName,
  lacksOwnTokenName,
  ownTokenName,
  createTokenHolds,
  keepLocalEdits,
} from "@/modules/arena/arena.utils";
import {
  deleteArenaTokens,
  fetchArena,
  moveArenaTokens,
  setArenaLiveScene,
  updateArenaTokens,
} from "@/modules/arena/services";
import {
  useArenaTokenActions,
  useArenaTokenPlacement,
  useArenaTokenStatus,
  useArenaAssets,
  useArenaTurns,
  useArenaWorld,
} from "@/modules/arena/hooks";
import { sheetNames } from "@/modules/sheet/store";
import { useSkeletonHintActions } from "@/modules/shell/providers";
import { loadLibrary } from "@/modules/library/services";
import { useApp, useAppStoreApi } from "@/modules/shell/store";
import { useTableSocket } from "@/modules/table/providers";
import { useIsDesktopViewport, useStableCallback, useViewportWidth } from "@/shared/hooks";

/**
 * Drives the Arena: loads what this account may see, follows the live events (tokens created, changed, removed,
 * dragged by others, scene switched) and turns board gestures and keys into moves. Moves show at once and are
 * confirmed by the server; a refused move reloads the scene and shows why. While a move or a resize is on its way,
 * what the server sends does not touch that spot or size, so quick key presses never lose a step.
 */
export function useArenaPage() {
  const socket = useTableSocket();
  const store = useAppStoreApi();
  const isGm = useApp((state) => state.session.data?.account.role === "GM");
  const connection = useApp((state) => state.table.connection);
  const memberCount = useApp((state) => state.table.members.length);
  const { status, view, error, selectedTokenIds, viewSceneId, docked, dockTab } = useApp(
    useShallow((state) => ({
      status: state.arena.status,
      view: state.arena.view,
      error: state.arena.error,
      selectedTokenIds: state.arena.selectedTokenIds,
      viewSceneId: state.arena.viewSceneId,
      docked: state.arena.docked,
      dockTab: state.arena.dockTab,
    })),
  );
  const namesById = useApp(useShallow((state) => sheetNames(state.sheets)));
  const libraryCharacters = useApp((state) => state.library.characters);
  const [savedSidebar, setSidebar] = useState<IArenaSidebarState>(readSidebarState);
  const desktop = useIsDesktopViewport();
  const viewportWidth = useViewportWidth();
  const sidebar = useMemo(
    () => onePanelOnNarrow(savedSidebar, viewportWidth),
    [savedSidebar, viewportWidth],
  );
  const controlsRef = useRef<IArenaStageControls | null>(null);
  const boundsRef = useRef<IArenaBounds>(ARENA_EMPTY_BOUNDS);
  const nudgeTimer = useRef(0);
  const pendingNudge = useRef(new Map<string, IArenaPoint>());
  const lostConnection = useRef(false);
  const loadSeq = useRef(0);
  const mounted = useRef(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [mapFailed, setMapFailed] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const sizeTimer = useRef(0);
  const pendingSize = useRef<IArenaTokenPatch[] | null>(null);
  const [movesInFlight] = useState(createTokenHolds);
  const [sizesInFlight] = useState(createTokenHolds);
  const { setHint } = useSkeletonHintActions();
  const reportPreviewGone = useRef(() => {});

  useEffect(() => {
    reportPreviewGone.current = () => setActionError(ARENA_PREVIEW_TEXTS.gone);
  }, []);

  const isMoving = useCallback(
    (id: string) => pendingNudge.current.has(id) || movesInFlight.has(id),
    [movesInFlight],
  );

  const withLocalEdits = useCallback(
    (incoming: IArenaToken[], current: IArenaToken[]) =>
      keepLocalEdits(incoming, current, {
        moving: isMoving,
        sizing: (id) =>
          sizesInFlight.has(id) || (pendingSize.current?.some((patch) => patch.id === id) ?? false),
      }),
    [isMoving, sizesInFlight],
  );
  const isPartyPending = useCallback(() => pendingNudge.current.has(WORLD_PARTY_ID), []);

  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    const previewing = store.getState().arena.viewSceneId;
    store.getState().startArenaLoad();
    const result = await fetchArena(previewing ?? undefined);
    if (!mounted.current || seq !== loadSeq.current) return;
    if (isErrorResult(result)) {
      if (previewing && result.error === ARENA_SCENE_NOT_FOUND_MESSAGE) {
        reportPreviewGone.current();
        store.getState().setArenaViewScene(null);
        return;
      }
      store.getState().failArenaLoad(result.error);
      return;
    }
    const before = store.getState().arena.view?.tokens ?? [];
    store.getState().finishArenaLoad(result.payload);
    const loaded = store.getState().arena.view?.tokens ?? [];
    const kept = withLocalEdits(loaded, before).filter((token, index) => token !== loaded[index]);
    if (kept.length > 0) store.getState().applyArenaTokens(kept);
    const party = pendingNudge.current.get(WORLD_PARTY_ID);
    if (party) store.getState().applyWorldParty(party);
  }, [store, withLocalEdits]);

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
  const moveParty = world.moveParty;

  const updateSidebar = (patch: Partial<IArenaSidebarState>, persist = true) => {
    const next = patchSidebar(savedSidebar, patch, viewportWidth);
    setSidebar(next);
    if (persist) saveSidebarState(next);
  };

  useEffect(() => {
    if (!desktop) return;
    mounted.current = true;
    void load();
    const nudges = pendingNudge.current;
    return () => {
      mounted.current = false;
      window.clearTimeout(nudgeTimer.current);
      window.clearTimeout(sizeTimer.current);
      const sizes = pendingSize.current;
      pendingSize.current = null;
      if (sizes) void updateArenaTokens(sizes);
      const pending = [...nudges].map(([tokenId, point]) => ({
        tokenId,
        ...roundPoint(point),
      }));
      nudges.clear();
      if (pending.length > 0) void moveArenaTokens(socket, { moves: pending });
      store.getState().resetArena();
    };
  }, [load, store, socket, desktop]);

  const shownViewScene = useRef(viewSceneId);

  useEffect(() => {
    if (shownViewScene.current === viewSceneId) return;
    shownViewScene.current = viewSceneId;
    if (mounted.current) void load();
  }, [viewSceneId, load]);

  useEffect(() => {
    if (connection === "disconnected") lostConnection.current = true;
    if (connection !== "connected" || !lostConnection.current) return;
    lostConnection.current = false;
    void load();
  }, [connection, load]);

  useEffect(() => {
    if (!socket) return;
    const { applyArenaToken, removeArenaToken, applyArenaTokens, removeArenaTokens } =
      store.getState();
    const current = () => store.getState().arena.view?.tokens ?? [];
    const onTokens = (tokens: IArenaToken[]) => applyArenaTokens(withLocalEdits(tokens, current()));
    const onToken = (token: IArenaToken) => {
      for (const kept of withLocalEdits([token], current())) applyArenaToken(kept);
    };
    const onScene = (event: IArenaSceneEvent) => {
      if (!event.libraryOnly) void load();
    };
    socket.on("arena:scene", onScene);
    socket.on("arena:token", onToken);
    socket.on("arena:token-removed", removeArenaToken);
    socket.on("arena:tokens", onTokens);
    socket.on("arena:tokens-removed", removeArenaTokens);
    return () => {
      socket.off("arena:scene", onScene);
      socket.off("arena:token", onToken);
      socket.off("arena:token-removed", removeArenaToken);
      socket.off("arena:tokens", onTokens);
      socket.off("arena:tokens-removed", removeArenaTokens);
    };
  }, [socket, store, load, withLocalEdits]);

  const renderTokens = useMemo(
    () => (view ? toRenderTokens(view, isGm, toMediaUrl) : []),
    [view, isGm],
  );

  const trayTokens = useMemo(
    () =>
      renderTokens
        .filter((token) => !isGm && token.controllable && !token.party)
        .map(({ id, name, imageUrl, style, tone, hidden }) => {
          const token = view?.tokens.find((entry) => entry.id === id);
          return {
            id,
            name: ownTokenName(token, name, libraryCharacters),
            imageUrl: token?.imageThumbUrl ? toMediaUrl(token.imageThumbUrl) : imageUrl,
            style,
            tone,
            hidden,
          };
        }),
    [renderTokens, isGm, view, libraryCharacters],
  );

  const missingOwnName =
    !isGm && view !== null && lacksOwnTokenName(view.tokens, renderTokens, libraryCharacters);

  useEffect(() => {
    if (missingOwnName && store.getState().library.status !== "loading") void loadLibrary(store);
  }, [missingOwnName, store]);

  const sceneName = worldView ? WORLD_TEXTS.name : (view?.scene?.name ?? null);
  const trayCount = trayTokens.length;

  useEffect(() => {
    if (status !== "ready") return;
    const timer = window.setTimeout(
      () => setHint(ARENA_HINT_KEY, arenaHint(trayCount, sceneName, sidebar)),
      ARENA_HINT_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [status, trayCount, sceneName, sidebar, setHint]);

  const commitMoves = useCallback(
    async (moves: IMoveArenaTokenInput[]) => {
      if (moves.length === 0) return;
      const all = moves.map((move) => ({ ...move, ...roundPoint(move) }));
      for (const { tokenId } of all) pendingNudge.current.delete(tokenId);
      if (pendingNudge.current.size === 0) window.clearTimeout(nudgeTimer.current);
      const party = all.find((move) => move.tokenId === WORLD_PARTY_ID);
      if (party) void moveParty(party);
      const rounded = all.filter((move) => move.tokenId !== WORLD_PARTY_ID);
      if (rounded.length === 0) return;
      store.getState().placeArenaTokens(rounded);
      const movedIds = rounded.map((move) => move.tokenId);
      movesInFlight.hold(movedIds);
      const result = await moveArenaTokens(socket, { moves: rounded });
      movesInFlight.release(movedIds);
      if (!result.ok) {
        setActionError(result.error);
        void load();
        return;
      }
      store
        .getState()
        .placeArenaTokens(
          result.tokens
            .filter((token) => !isMoving(token.id))
            .map(({ id, x, y }) => ({ tokenId: id, x, y })),
        );
      setActionError(null);
      if (result.refused.length > 0) void load();
      const [first] = result.tokens;
      if (first)
        setAnnouncement(ARENA_MOVED_LABEL(tokenDisplayName(first, isGm), result.tokens.length));
    },
    [socket, store, load, isGm, moveParty, isMoving, movesInFlight],
  );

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

  const flushSize = useCallback(() => {
    window.clearTimeout(sizeTimer.current);
    const sizes = pendingSize.current;
    pendingSize.current = null;
    return sizes;
  }, []);

  const saveTokens = useCallback(
    async (patches: IArenaTokenPatch[]) => {
      const sizes = flushSize();
      const byId = new Map((sizes ?? []).map((patch) => [patch.id, patch]));
      for (const patch of patches) byId.set(patch.id, { ...byId.get(patch.id), ...patch });
      const merged = [...byId.values()];
      store.getState().patchArenaTokens(merged);
      const sizedIds = merged.flatMap((patch) => (patch.size === undefined ? [] : [patch.id]));
      sizesInFlight.hold(sizedIds);
      const result = await updateArenaTokens(merged);
      sizesInFlight.release(sizedIds);
      if (isErrorResult(result)) {
        setActionError(result.error);
        void load();
      }
    },
    [store, load, flushSize, sizesInFlight],
  );

  const onResize = useCallback(
    (updates: IArenaSizeUpdate[]) => void saveTokens(updates),
    [saveTokens],
  );

  const onSizeChange = useStableCallback((size: number | null) => {
    if (size === null || selectedTokens.length === 0) return;
    const clamped = Math.min(Math.max(size, ARENA_TOKEN_SIZE_MIN), ARENA_TOKEN_SIZE_MAX);
    const patches = selectedTokens.map((token) => ({ id: token.id, size: clamped }));
    store.getState().patchArenaTokens(patches);
    const changed = new Set(patches.map((patch) => patch.id));
    pendingSize.current = [
      ...(pendingSize.current ?? []).filter((patch) => !changed.has(patch.id)),
      ...patches,
    ];
    window.clearTimeout(sizeTimer.current);
    sizeTimer.current = window.setTimeout(() => {
      const sizes = flushSize();
      if (sizes) void saveTokens(sizes);
    }, ARENA_SIZE_COMMIT_MS);
  });

  const tokenStatus = useArenaTokenStatus({ isGm, controlsRef, onAnnounce: setAnnouncement });
  const { openChangeMenu } = tokenStatus;
  const summary = selectionSummary(selectedTokens, isGm, view?.controllableCharacterIds ?? []);
  const { allHidden, sheetTarget } = summary;

  const onToggleHidden = useStableCallback(
    () => void saveTokens(selectedTokens.map((token) => ({ id: token.id, hidden: !allHidden }))),
  );

  const onConfirmRemove = async () => {
    setConfirmRemove(false);
    flushSize();
    const ids = selectedTokens.map((token) => token.id);
    if (ids.length === 0) return;
    const result = await deleteArenaTokens(ids);
    if (isErrorResult(result)) {
      setActionError(result.error);
      void load();
      return;
    }
    store.getState().selectArenaTokens([], "replace");
  };

  const onPickToken = useStableCallback((tokenId: string) => {
    store.getState().selectArenaTokens([tokenId], "replace");
    controlsRef.current?.centerOn(tokenId);
  });

  const nudgeSelected = (delta: IArenaPoint, large: boolean) => {
    const selected = new Set(selectedTokenIds);
    const movable = renderTokens.filter((token) => selected.has(token.id) && token.controllable);
    if (movable.length === 0) return false;
    const step = large ? ARENA_NUDGE_STEP_LARGE : ARENA_NUDGE_STEP;
    const moves = movable.map((token) => {
      const from = pendingNudge.current.get(token.id) ?? token;
      return {
        tokenId: token.id,
        ...clampToMap(
          { x: from.x + delta.x * step, y: from.y + delta.y * step },
          boundsRef.current,
        ),
      };
    });
    const party = moves.find((move) => move.tokenId === WORLD_PARTY_ID);
    if (party) store.getState().applyWorldParty({ x: party.x, y: party.y });
    store.getState().placeArenaTokens(moves.filter((move) => move.tokenId !== WORLD_PARTY_ID));
    for (const { tokenId, x, y } of moves) pendingNudge.current.set(tokenId, { x, y });
    window.clearTimeout(nudgeTimer.current);
    nudgeTimer.current = window.setTimeout(() => {
      const pending = [...pendingNudge.current].map(([tokenId, point]) => ({ tokenId, ...point }));
      void commitMoves(pending);
    }, ARENA_NUDGE_COMMIT_MS);
    return true;
  };

  const worldLive = view?.worldLive ?? false;
  const liveSceneId = worldLive ? null : (view?.activeSceneId ?? null);
  const viewingSceneId = view?.scene?.id ?? null;

  const onPreviewScene = useStableCallback((sceneId: string) =>
    store.getState().setArenaViewScene(sceneId === liveSceneId ? null : sceneId),
  );

  const onGoLive = async (sceneId: string) => {
    const result = await setArenaLiveScene(sceneId);
    if (isErrorResult(result)) {
      setActionError(result.error);
      return;
    }
    setActionError(null);
    store.getState().setArenaViewScene(null);
    setAnnouncement(ARENA_PREVIEW_TEXTS.wentLive);
  };

  const broadcastLive = worldView ? worldLive : view?.scene ? view.scene.id === liveSceneId : false;
  const broadcastHasLive = worldLive || liveSceneId !== null;
  const broadcastShown = isGm && (Boolean(view?.scene) || Boolean(worldView));
  const broadcast = useMemo(
    () => (broadcastShown ? { live: broadcastLive, hasLive: broadcastHasLive } : null),
    [broadcastShown, broadcastLive, broadcastHasLive],
  );

  const { left: insetLeft, right: insetRight } = fitPanels(
    sidebar.rollsOpen ? sidebar.rollsWidth : 0,
    sidebar.open ? sidebar.width : 0,
    viewportWidth,
  );

  const isOverMap = useCallback(
    (point: { x: number; y: number }) =>
      controlsRef.current?.clientToWorld(point.x, point.y) != null,
    [],
  );

  const tokenPreviewSize = useCallback(
    () => ARENA_TOKEN_SIZE_DEFAULT * (controlsRef.current?.zoom() ?? 1),
    [],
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
  const onGoLiveStable = useStableCallback((sceneId: string) => void onGoLive(sceneId));
  const onOpenProfile = useStableCallback(() => setProfileOpen(true));
  const onRequestRemove = useStableCallback(() => setConfirmRemove(true));
  const onGoLiveViewed = useStableCallback(() => {
    if (worldView) void world.setLive(true);
    else if (viewingSceneId) void onGoLive(viewingSceneId);
  });
  const onBackToLive = useStableCallback(() => store.getState().setArenaViewScene(null));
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
  const onDrop = useStableCallback((moves: IMoveArenaTokenInput[]) => void commitMoves(moves));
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
    onAnnounce: setAnnouncement,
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

  const onStageKeyDown = useStableCallback((event: KeyboardEvent<HTMLDivElement>) => {
    const delta = arrowDelta(event.key);
    if (delta) {
      if (nudgeSelected(delta, event.shiftKey)) event.preventDefault();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "a") {
      event.preventDefault();
      store.getState().selectArenaTokens(
        renderTokens.map((token) => token.id),
        "replace",
      );
      return;
    }
    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "c") {
      if (tokenActions.copySelection()) event.preventDefault();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "v") {
      if (tokenActions.paste()) event.preventDefault();
      return;
    }
    if (
      (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) &&
      selectedTokens.length > 0
    ) {
      event.preventDefault();
      const rect = event.currentTarget.getBoundingClientRect();
      tokenActions.openMenu(selectedTokens[0]?.id ?? null, {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      });
      return;
    }
    if (event.key.toLowerCase() === "m" && !event.ctrlKey && !event.metaKey && !event.altKey) {
      if (selectedTokens.length === 0) return;
      event.preventDefault();
      openChangeMenu(null, null);
      return;
    }
    if ((event.key === "Delete" || event.key === "Backspace") && canRemove) {
      event.preventDefault();
      setConfirmRemove(true);
      return;
    }
    const actions: Record<string, (() => void) | undefined> = {
      "+": controlsRef.current?.zoomIn,
      "=": controlsRef.current?.zoomIn,
      "-": controlsRef.current?.zoomOut,
      "0": controlsRef.current?.fit,
      Escape: () => store.getState().selectArenaTokens([], "replace"),
    };
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  });

  const onWorldGoLive = useStableCallback(() => void world.setLive(true));
  const onWorldReturn = useStableCallback(() => void world.setLive(false));
  const canReturnToScene = worldLive && (view?.activeSceneId ?? null) !== null;
  const worldRow = useMemo(
    () => ({
      live: worldLive,
      viewing: showsWorld,
      canReturn: canReturnToScene,
      onPreview: world.previewWorld,
      onGoLive: onWorldGoLive,
      onReturn: onWorldReturn,
    }),
    [worldLive, showsWorld, canReturnToScene, world.previewWorld, onWorldGoLive, onWorldReturn],
  );
  const fillMode = world.confirmFill;
  const fillConfirm = fillMode
    ? {
        title: fillMode === "hide" ? WORLD_TEXTS.confirmHideTitle : WORLD_TEXTS.confirmRevealTitle,
        message:
          fillMode === "hide" ? WORLD_TEXTS.confirmHideMessage : WORLD_TEXTS.confirmRevealMessage,
        icon: fillMode === "hide" ? ("eye-off" as const) : ("eye" as const),
        confirmLabel: fillMode === "hide" ? WORLD_TEXTS.hideAll : WORLD_TEXTS.revealAll,
      }
    : null;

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
    fillConfirm,
    onConfirmFill: world.onConfirmFill,
    onCancelFill: world.onCancelFill,
    worldRow,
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
    onResize,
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
    changeMenu: tokenStatus.changeMenu
      ? {
          target: tokenStatus.changeMenu.target,
          targetImages: tokenStatus.changeMenu.targetImages,
          anchor: tokenStatus.changeMenu.anchor,
          preference: tokenStatus.changePreference,
          onPreferenceChange: tokenStatus.updateChange,
          effectLabel: tokenStatus.effectLabel,
          autoStyle: tokenStatus.autoStyle,
          onPickEffect: tokenStatus.openEffectPicker,
          suspended: tokenStatus.effectPickerOpen,
          attackers: tokenStatus.attackerOptions,
          attackerId: tokenStatus.attackerId,
          onAttackerChange: tokenStatus.setAttackerId,
          error: tokenStatus.changeError,
          pending: tokenStatus.changePending,
          onApply: tokenStatus.applyChange,
          onClose: tokenStatus.closeChangeMenu,
        }
      : null,
    changeMenuInBar: tokenStatus.changeMenu?.anchor === null,
    effectPicker:
      tokenStatus.changeMenu && tokenStatus.effectPickerOpen
        ? {
            kind: tokenStatus.changePreference.kind,
            resource: tokenStatus.changePreference.resource,
            value: tokenStatus.changePreference.effect,
            autoStyle: tokenStatus.autoStyle,
            onChoose: tokenStatus.chooseEffect,
            onClose: tokenStatus.closeEffectPicker,
          }
        : null,
    tokenSettings:
      isGm && tokenStatus.settings
        ? {
            target: tokenStatus.settings,
            accounts: tokenStatus.accounts,
            accountsStatus: tokenStatus.accountsStatus,
            onRetryAccounts: tokenStatus.retryAccounts,
            onSubmit: tokenStatus.saveSettings,
            onOpenSheet: openSheet,
            onClose: tokenStatus.closeSettings,
          }
        : null,
    onSizeChange,
    confirmRemove,
    confirmRemoveTitle: ARENA_SELECTION_TEXTS.confirmTitle(selectedTokens.length),
    confirmRemoveMessage: ARENA_SELECTION_TEXTS.confirmMessage(selectedTokens.length),
    onConfirmRemove,
    onCancelRemove: () => setConfirmRemove(false),
    onBounds,
    onPickToken,
    onStageKeyDown,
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
    broadcast,
    onGoLiveViewed,
    onBackToLive,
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
    canPlace: Boolean(scene) && status === "ready",
    isOverMap,
    tokenPreviewSize,
    onPlaceCharacter,
    onPlaceImage,
    onDropCharacter,
    npcDialogOpen: placement.npcDialogOpen,
    onNewNpc,
    onCloseNpc: placement.closeNpcDialog,
    selectionSlotClassName: `${ARENA_SELECTION_BAR_SLOT.base} ${
      trayTokens.length > 0
        ? ARENA_SELECTION_BAR_SLOT.bottom.aboveTray
        : ARENA_SELECTION_BAR_SLOT.bottom.free
    }`,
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
    liveSceneId,
    viewingSceneId,
    onPreviewScene,
    onGoLive: onGoLiveStable,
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
