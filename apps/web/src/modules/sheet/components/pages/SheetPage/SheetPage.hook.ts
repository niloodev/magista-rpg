"use client";

import {
  deriveSheet,
  isErrorResult,
  type ICharacterResourcesEvent,
  type ICharacterUpdatedEvent,
  type IPingEntry,
  type IRollKind,
  type IRollResult,
} from "@magista/shared";
import { useCallback, useEffect, useMemo, useState } from "react";

import { CLIENT_ID } from "@/core/services/http";
import { fetchCharacter, flushSheet, levelUp } from "@/modules/sheet/services";
import {
  AUTOSAVE_DEBOUNCE_MS,
  PING_FEEDBACK_MS,
  SHEET_ART_HINT_KEY,
  SHEET_TAGS_HINT_KEY,
  SHEET_TABS,
  SAVE_STATUS_LABELS,
} from "@/modules/sheet/sheet.constants";
import type { SheetMutator, SheetTab } from "@/modules/sheet/sheet.types";
import { EMPTY_SHEET_ENTRY } from "@/modules/sheet/store";
import { useSkeletonHintActions } from "@/modules/shell/providers";
import { useApp, useAppStoreApi } from "@/modules/shell/store";
import { useTableSocket } from "@/modules/table/providers";
import { pingEntry, requestRoll } from "@/modules/table/services";
import { useStableCallback } from "@/shared/hooks";

import { SHEET_TABS_ID, sheetTabTitle, UNSAVED_ACTION_ERROR } from "./SheetPage.constants";
import type { SheetPageProps } from "./SheetPage.types";

/**
 * Loads a character, autosaves edits (debounced, one save at a time), applies remote updates and sends rolls.
 * Leaving the tab and reconnecting with unsaved edits are handled by `SheetDraftsProvider`.
 */
export function useSheetPage({ characterId, variant = "page" }: SheetPageProps) {
  const store = useAppStoreApi();
  const socket = useTableSocket();
  const listed = useApp((state) =>
    variant === "panel"
      ? state.library.characters.find((item) => item.id === characterId)
      : undefined,
  );
  const sheetState = useApp((state) => {
    const entry = state.sheets[characterId];
    return entry && entry.accountId === (state.session.data?.account.id ?? null)
      ? entry
      : EMPTY_SHEET_ENTRY;
  });
  const { setHint } = useSkeletonHintActions();
  const connection = useApp((state) => state.table.connection);
  const [rollError, setRollError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<SheetTab>("geral");
  const [activeRoll, setActiveRoll] = useState<IRollResult | null>(null);
  const [pingedId, setPingedId] = useState<string | null>(null);
  const [levelUpOpen, setLevelUpOpen] = useState(false);
  const [levelUpLoading, setLevelUpLoading] = useState(false);
  const [levelUpError, setLevelUpError] = useState<string | null>(null);
  const isGm = useApp((state) => state.session.data?.account.role === "GM");

  const load = useCallback(() => {
    const { startSheetLoad, finishSheetLoad, failSheetLoad } = store.getState();
    const accountId = store.getState().session.data?.account.id ?? null;
    startSheetLoad(characterId);
    void fetchCharacter(characterId).then((result) => {
      if ((store.getState().session.data?.account.id ?? null) !== accountId) return;
      if (isErrorResult(result)) failSheetLoad(characterId, result.error);
      else finishSheetLoad(result.payload);
    });
  }, [characterId, store]);

  useEffect(() => load(), [load]);

  const flush = useCallback(() => flushSheet(store, characterId), [store, characterId]);

  useEffect(() => {
    if (sheetState.revision === sheetState.savedRevision) return;
    const timer = window.setTimeout(() => void flush(), AUTOSAVE_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [sheetState.revision, sheetState.savedRevision, flush]);

  useEffect(
    () => () => {
      void flush();
      store.getState().releaseSheet(characterId);
    },
    [flush, store, characterId],
  );

  useEffect(() => {
    if (!socket) return;
    const onUpdated = ({ character, origin }: ICharacterUpdatedEvent) => {
      if (origin !== CLIENT_ID) store.getState().applyRemoteCharacter(character);
    };
    const refetch = () =>
      void fetchCharacter(characterId).then((result) => {
        if (!isErrorResult(result)) store.getState().applyRemoteCharacter(result.payload);
      });
    const onResources = (event: ICharacterResourcesEvent) => {
      if (event.id === characterId && !store.getState().applyRemoteResources(event)) refetch();
    };
    let connectedBefore = socket.connected;
    const onReconnect = () => {
      if (connectedBefore) refetch();
      connectedBefore = true;
    };
    socket.on("character:updated", onUpdated);
    socket.on("character:resources", onResources);
    socket.on("connect", onReconnect);
    return () => {
      socket.off("character:updated", onUpdated);
      socket.off("character:resources", onResources);
      socket.off("connect", onReconnect);
    };
  }, [socket, store, characterId]);

  const character = sheetState.character?.id === characterId ? sheetState.character : null;
  const hasArt = character ? Boolean(character.artUrl) : null;

  useEffect(() => {
    if (hasArt !== null && variant !== "panel") setHint(SHEET_ART_HINT_KEY, hasArt ? 1 : 0);
  }, [hasArt, setHint, variant]);

  const hasTags = character ? character.features.length > 0 : null;

  useEffect(() => {
    if (hasTags !== null && variant !== "panel") setHint(SHEET_TAGS_HINT_KEY, hasTags ? 1 : 0);
  }, [hasTags, setHint, variant]);

  const tabName = variant === "panel" ? undefined : character?.name;
  useEffect(() => {
    if (tabName) document.title = sheetTabTitle(tabName);
  }, [tabName]);
  const sheet = character?.sheet;
  const features = character?.features;
  const derived = useMemo(
    () => (sheet && features ? deriveSheet(sheet, { features }) : null),
    [sheet, features],
  );

  const onEdit = useCallback(
    (mutator: SheetMutator) => store.getState().editSheet(characterId, mutator),
    [store, characterId],
  );

  const onRoll = useStableCallback(async (roll: IRollKind) => {
    if (!(await flush())) {
      setRollError(UNSAVED_ACTION_ERROR);
      return;
    }
    const result = await requestRoll({ socket, request: { characterId, roll } });
    if (result.ok) {
      setRollError(null);
      setActiveRoll(result.roll);
      return;
    }
    setRollError(result.error);
  });

  const onPing = useStableCallback(async (entry: IPingEntry) => {
    if (!(await flush())) {
      setRollError(UNSAVED_ACTION_ERROR);
      return;
    }
    const result = await pingEntry({ socket, request: { characterId, entry } });
    if (!result.ok) {
      setRollError(result.error);
      return;
    }
    setRollError(null);
    setPingedId(entry.id);
  });

  useEffect(() => {
    if (pingedId === null) return;
    const timer = window.setTimeout(() => setPingedId(null), PING_FEEDBACK_MS);
    return () => window.clearTimeout(timer);
  }, [pingedId]);

  const onLevelUp = useCallback(
    async (addToCurrent: boolean) => {
      setLevelUpLoading(true);
      setLevelUpError(null);
      if (!(await flush())) {
        setLevelUpLoading(false);
        setLevelUpError(UNSAVED_ACTION_ERROR);
        return;
      }
      const result = await levelUp(characterId, addToCurrent);
      setLevelUpLoading(false);
      if (isErrorResult(result)) {
        setLevelUpError(result.error);
        return;
      }
      store.getState().replaceCharacter(result.payload.character);
      setLevelUpOpen(false);
      setActiveRoll(result.payload.roll);
    },
    [characterId, flush, store],
  );

  const panel = variant === "panel";

  return {
    panel,
    skeleton: listed && { art: Boolean(listed.artUrl), tagged: listed.features.length > 0 },
    tabItems: panel ? SHEET_TABS.filter((item) => item.key !== "rolagens") : SHEET_TABS,
    tabsIdPrefix: panel ? `${SHEET_TABS_ID}-${characterId}` : SHEET_TABS_ID,
    status: sheetState.status === "idle" ? "loading" : sheetState.status,
    loadError: sheetState.error,
    character,
    derived,
    saveStatus: sheetState.saveStatus,
    saveError:
      sheetState.saveStatus === "error" ? (sheetState.saveError ?? SAVE_STATUS_LABELS.error) : null,
    connection,
    rollError,
    activeTab,
    activeRoll,
    isGm,
    levelUpOpen,
    levelUpLoading,
    levelUpError,
    onOpenLevelUp: () => {
      setLevelUpError(null);
      setLevelUpOpen(true);
    },
    onCloseLevelUp: () => setLevelUpOpen(false),
    onLevelUp: (addToCurrent: boolean) => void onLevelUp(addToCurrent),
    onCloseRoll: () => setActiveRoll(null),
    onTabChange: setActiveTab,
    onEdit,
    onRoll,
    onPing,
    pingedId,
    flush,
    onRetrySave: () => void flush(),
    onReload: load,
    onCloseWindow: () => window.close(),
    onDismissRollError: () => setRollError(null),
  };
}
