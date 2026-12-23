"use client";

import {
  resolveAutoEffect,
  canControlToken,
  isErrorResult,
  type IAccount,
  type IArenaCharacterStatusEvent,
  type IArenaEffectEvent,
  type ICharacterResourcesEvent,
  type ICharacterUpdatedEvent,
} from "@magista/shared";
import { useCallback, useEffect, useMemo, useState } from "react";

import { toMediaUrl } from "@/core/services/http";

import {
  ARENA_CHANGE_TEXTS,
  ARENA_EFFECT_TEXTS,
  ARENA_STATUS_TEXTS,
} from "@/modules/arena/arena.constants";
import type { IArenaChangeMenuState, IArenaChangePreference } from "@/modules/arena/arena.types";
import {
  changeTargets,
  pickAttacker,
  readChangePreference,
  saveChangePreference,
  statusReadout,
  tokenDisplayName,
} from "@/modules/arena/arena.utils";
import {
  applyArenaChange,
  fetchArenaAccounts,
  removeArenaTokenImage,
  setArenaTokenImageFromAsset,
  updateArenaToken,
} from "@/modules/arena/services";
import { useApp, useAppStoreApi } from "@/modules/shell/store";
import { ARENA_EFFECT_CATALOG } from "@/shared/arenaEffects";
import type { LoadStatus } from "@/shared/types";
import { useTableSocket } from "@/modules/shell/realtime";

import type {
  IArenaTokenStatusControls,
  UseArenaTokenStatusProps,
} from "./useArenaTokenStatus.types";

const CLOSED_ACCESS = { public: false, accountIds: [] };

/**
 * Health and sanity of the tokens: follows the statuses sent to this tab (token permissions, sheet saves) and
 * plays the damage and healing animations; drives "Dano ou cura" (anyone, any visible token) and the token
 * settings dialog of the GM (own status of an NPC and who may see it).
 */
export function useArenaTokenStatus({
  isGm,
  controlsRef,
  onAnnounce,
}: UseArenaTokenStatusProps): IArenaTokenStatusControls {
  const socket = useTableSocket();
  const store = useAppStoreApi();
  const view = useApp((state) => state.arena.view);
  const selectedTokenIds = useApp((state) => state.arena.selectedTokenIds);
  const libraryStatus = useApp((state) => state.library.status);
  const libraryAccounts = useApp((state) => state.library.accounts);
  const libraryCharacters = useApp((state) => state.library.characters);
  const [changeMenu, setChangeMenu] = useState<IArenaChangeMenuState | null>(null);
  const [changePreference, setChangePreference] =
    useState<IArenaChangePreference>(readChangePreference);
  const [changeError, setChangeError] = useState<string | null>(null);
  const [changePending, setChangePending] = useState(false);
  const [settingsTokenId, setSettingsTokenId] = useState<string | null>(null);
  const [chosenAttacker, setAttackerId] = useState<string | null>(null);
  const [effectPickerOpen, setEffectPickerOpen] = useState(false);
  const [fetchedAccounts, setFetchedAccounts] = useState<IAccount[] | null>(null);
  const [accountsFailed, setAccountsFailed] = useState(false);
  const [accountsAttempt, setAccountsAttempt] = useState(0);

  useEffect(() => {
    if (!socket) return;
    const { applyArenaStatus, applyCharacterStatus, applyLibraryEffects } = store.getState();
    const onCharacterStatus = ({ characterId, status }: IArenaCharacterStatusEvent) =>
      applyCharacterStatus(characterId, status);
    const versions = new Map<string, string>();
    const effectVersions = new Map<string, string>();
    const isLate = (seen: Map<string, string>, id: string, updatedAt: string) => {
      if ((seen.get(id) ?? "") > updatedAt) return true;
      seen.set(id, updatedAt);
      return false;
    };
    const onCharacterUpdated = ({ character }: ICharacterUpdatedEvent) => {
      const { health, sanity } = character.sheet.resources;
      if (!isLate(versions, character.id, character.updatedAt))
        applyCharacterStatus(character.id, { health, sanity });
      if (!isLate(effectVersions, character.id, character.updatedAt))
        applyLibraryEffects(character.id, character.sheet.effects);
    };
    const onCharacterResources = ({ id, resources, updatedAt }: ICharacterResourcesEvent) => {
      if (isLate(versions, id, updatedAt)) return;
      applyCharacterStatus(id, { health: resources.health, sanity: resources.sanity });
    };
    const onEffect = ({ sceneId, effects }: IArenaEffectEvent) => {
      if (store.getState().arena.view?.scene?.id === sceneId)
        controlsRef.current?.playEffects(effects);
    };
    socket.on("arena:status", applyArenaStatus);
    socket.on("arena:character-status", onCharacterStatus);
    socket.on("character:updated", onCharacterUpdated);
    socket.on("character:resources", onCharacterResources);
    socket.on("arena:effect", onEffect);
    return () => {
      socket.off("arena:status", applyArenaStatus);
      socket.off("arena:character-status", onCharacterStatus);
      socket.off("character:updated", onCharacterUpdated);
      socket.off("character:resources", onCharacterResources);
      socket.off("arena:effect", onEffect);
    };
  }, [socket, store, controlsRef]);

  const tokenName = useCallback(
    (tokenId: string) => {
      const token = view?.tokens.find((entry) => entry.id === tokenId);
      return token ? tokenDisplayName(token, isGm) : "";
    },
    [view, isGm],
  );

  const tokenImage = useCallback(
    (tokenId: string) => {
      const token = view?.tokens.find((entry) => entry.id === tokenId);
      return {
        url: token ? toMediaUrl(token.imageThumbUrl ?? token.imageUrl) : null,
        style: token?.style ?? ("portrait" as const),
      };
    },
    [view],
  );

  const openChangeMenu = useCallback(
    (tokenId: string | null, anchor: { x: number; y: number } | null) => {
      const tokenIds = tokenId ? changeTargets(selectedTokenIds, tokenId) : [...selectedTokenIds];
      const first = tokenIds[0];
      if (!first) return;
      setChangeError(null);
      setAttackerId(null);
      setChangeMenu({
        tokenIds,
        target: ARENA_CHANGE_TEXTS.target(tokenName(first), tokenIds.length),
        targetImages: tokenIds.slice(0, 3).map(tokenImage),
        anchor,
      });
    },
    [selectedTokenIds, tokenName, tokenImage],
  );

  const closeChangeMenu = useCallback(() => {
    setChangeMenu(null);
    setChangeError(null);
    setEffectPickerOpen(false);
  }, []);

  const attackerOptions = useMemo(() => {
    if (!changeMenu || !view) return [];
    const viewer = { role: isGm ? ("GM" as const) : ("PLAYER" as const) };
    return view.tokens
      .filter(
        (token) =>
          !changeMenu.tokenIds.includes(token.id) &&
          canControlToken(viewer, token, view.controllableCharacterIds),
      )
      .map((token) => ({
        id: token.id,
        name: tokenDisplayName(token, isGm),
        imageUrl: toMediaUrl(token.imageThumbUrl ?? token.imageUrl),
        style: token.style,
      }));
  }, [changeMenu, view, isGm]);

  const attackerId = pickAttacker(attackerOptions, chosenAttacker, isGm);

  const updateChange: IArenaTokenStatusControls["updateChange"] = useCallback((patch) => {
    setChangePreference((current) => {
      const next = { ...current, ...patch };
      saveChangePreference(next);
      return next;
    });
  }, []);

  const openEffectPicker = useCallback(() => setEffectPickerOpen(true), []);
  const chooseEffect = useCallback(
    (effect: IArenaChangePreference["effect"]) => {
      updateChange({ effect });
      setEffectPickerOpen(false);
    },
    [updateChange],
  );
  const attackerCharacterId =
    view?.tokens.find((token) => token.id === attackerId)?.characterId ?? null;
  const attackerEffects = attackerCharacterId
    ? libraryCharacters.find((character) => character.id === attackerCharacterId)?.effects
    : undefined;
  const autoStyle = resolveAutoEffect(
    changePreference.kind,
    changePreference.resource,
    attackerEffects,
  );
  const effectLabel =
    changePreference.effect === "auto"
      ? ARENA_EFFECT_TEXTS.autoShort(ARENA_EFFECT_CATALOG[autoStyle].name)
      : ARENA_EFFECT_CATALOG[changePreference.effect].name;
  const closeEffectPicker = useCallback(() => setEffectPickerOpen(false), []);

  const applyChange: IArenaTokenStatusControls["applyChange"] = async (amount) => {
    if (!changeMenu || changePending) return false;
    const { kind, resource, effect } = changePreference;
    setChangePending(true);
    const result = await applyArenaChange(socket, {
      tokenIds: changeMenu.tokenIds,
      kind,
      resource,
      amount,
      ...(attackerId ? { attackerTokenId: attackerId } : {}),
      ...(effect === "auto" ? {} : { effect }),
    });
    setChangePending(false);
    if (!result.ok) {
      setChangeError(result.error);
      return false;
    }
    const preference = { ...changePreference, amount };
    setChangePreference(preference);
    saveChangePreference(preference);
    setChangeError(null);
    onAnnounce(
      ARENA_CHANGE_TEXTS.applied(
        ARENA_CHANGE_TEXTS.submit(kind, resource, amount),
        changeMenu.target,
      ),
    );
    return true;
  };

  const selectedId = selectedTokenIds.length === 1 ? selectedTokenIds[0] : undefined;
  const selectedStatus = selectedId ? view?.statuses[selectedId] : undefined;
  const selectedLabel = statusReadout(selectedStatus);
  const selectionStatus =
    selectedStatus && selectedLabel ? { status: selectedStatus, label: selectedLabel } : null;

  const settingsToken = settingsTokenId
    ? (view?.tokens.find((token) => token.id === settingsTokenId) ?? null)
    : null;

  const accountsReady = libraryStatus === "ready" ? libraryAccounts : fetchedAccounts;

  useEffect(() => {
    if (!settingsTokenId || !isGm || libraryStatus === "ready" || fetchedAccounts || accountsFailed)
      return;
    let active = true;
    void fetchArenaAccounts().then((result) => {
      if (!active) return;
      if (isErrorResult(result)) setAccountsFailed(true);
      else setFetchedAccounts(result.payload);
    });
    return () => {
      active = false;
    };
  }, [settingsTokenId, isGm, libraryStatus, fetchedAccounts, accountsFailed, accountsAttempt]);

  const retryAccounts = useCallback(() => {
    setAccountsFailed(false);
    setAccountsAttempt((attempt) => attempt + 1);
  }, []);

  const accountsStatus: LoadStatus = accountsReady ? "ready" : accountsFailed ? "error" : "loading";
  const accounts = useMemo(
    () => (accountsReady ?? []).filter((account) => account.role === "PLAYER"),
    [accountsReady],
  );

  const settings = useMemo(() => {
    if (!settingsToken || !view) return null;
    const character = settingsToken.characterId
      ? libraryCharacters.find((entry) => entry.id === settingsToken.characterId)
      : undefined;
    const loginOf = new Map((accountsReady ?? []).map((account) => [account.id, account.login]));
    return {
      token: settingsToken,
      status: view.statuses[settingsToken.id] ?? null,
      access: view.statusAccess?.[settingsToken.id] ?? CLOSED_ACCESS,
      sheetLogins: (character?.accountIds ?? []).flatMap((id) => loginOf.get(id) ?? []),
    };
  }, [settingsToken, view, libraryCharacters, accountsReady]);

  const openSettings = useCallback(() => {
    if (isGm && selectedId) setSettingsTokenId(selectedId);
  }, [isGm, selectedId]);

  const closeSettings = useCallback(() => setSettingsTokenId(null), []);

  const saveSettings: IArenaTokenStatusControls["saveSettings"] = async (input, image) => {
    if (!settingsTokenId) return null;
    const result = await updateArenaToken(settingsTokenId, input);
    if (isErrorResult(result)) return result.error;
    if (image) {
      const changed =
        image.action === "asset"
          ? await setArenaTokenImageFromAsset(settingsTokenId, image.assetId)
          : await removeArenaTokenImage(settingsTokenId);
      if (isErrorResult(changed)) return `${ARENA_STATUS_TEXTS.imageFailed} ${changed.error}`;
    }
    onAnnounce(ARENA_STATUS_TEXTS.saved);
    setSettingsTokenId(null);
    return null;
  };

  return {
    changeMenu,
    changePreference,
    updateChange,
    effectLabel,
    autoStyle,
    chooseEffect,
    effectPickerOpen,
    openEffectPicker,
    closeEffectPicker,
    changeError,
    changePending,
    openChangeMenu,
    closeChangeMenu,
    applyChange,
    attackerOptions,
    attackerId,
    setAttackerId,
    selectionStatus,
    settings,
    openSettings,
    closeSettings,
    accounts,
    accountsStatus,
    retryAccounts,
    saveSettings,
  };
}
