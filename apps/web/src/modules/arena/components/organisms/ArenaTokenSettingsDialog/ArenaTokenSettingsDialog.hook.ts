"use client";

import {
  type ILibraryImage,
  type ISheetResource,
  type IUpdateArenaTokenInput,
  type TokenStyle,
} from "@magista/shared";
import { useId, useState, type FormEvent } from "react";

import { toMediaUrl } from "@/core/services/http";
import { ARENA_PLACEMENT_TEXTS } from "@/modules/arena/arena.constants";
import type { ArenaTokenImageChange } from "@/modules/arena/arena.types";
import { useBusyFields } from "@/modules/images/hooks";
import { pickedPreview } from "@/modules/images/images.utils";

import { EMPTY_RESOURCE } from "./ArenaTokenSettingsDialog.constants";
import type { ArenaTokenSettingsDialogProps } from "./ArenaTokenSettingsDialog.types";

/**
 * Draft of the token settings: own name, image, style, health and sanity (NPC only), whether the name shows
 * on the map and who sees the status. Nothing is saved until "Salvar", and only the resources the GM touched
 * are sent (damage applied meanwhile is not undone).
 */
export function useArenaTokenSettingsDialog({
  target,
  onSubmit,
  onOpenSheet,
}: Pick<ArenaTokenSettingsDialogProps, "target" | "onSubmit" | "onOpenSheet">) {
  const formId = useId();
  const { busy, busyHandler } = useBusyFields();
  const npc = target.token.characterId === null;
  const [health, setHealth] = useState<ISheetResource>(target.status?.health ?? EMPTY_RESOURCE);
  const [sanity, setSanity] = useState<ISheetResource>(target.status?.sanity ?? EMPTY_RESOURCE);
  const [name, setName] = useState(target.token.name);
  const [nameError, setNameError] = useState<string | null>(null);
  const [showName, setShowName] = useState(target.token.showName);
  const [initiativeBonus, setInitiativeBonus] = useState<number | null>(
    target.token.initiativeBonus,
  );
  const [picked, setPicked] = useState<ILibraryImage | null>(null);
  const [imageRemoved, setImageRemoved] = useState(false);
  const pickedView = pickedPreview(picked);
  const hasImage = Boolean(picked) || (target.token.imageUrl !== null && !imageRemoved);
  const canPickStyle = npc && hasImage;
  const [style, setStyle] = useState<TokenStyle>(target.token.style);

  const onNameChange = (value: string) => {
    setName(value);
    setNameError(null);
  };

  const onImageChange = (image: ILibraryImage | null) => {
    setPicked(image);
    setImageRemoved(false);
  };

  const onRemoveImage = () => {
    setPicked(null);
    setImageRemoved(true);
  };
  const [everyone, setEveryone] = useState(target.access.public);
  const [viewerIds, setViewerIds] = useState<string[]>(target.access.accountIds);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const toggleViewer = (accountId: string, checked: boolean) =>
    setViewerIds((current) =>
      checked ? [...current, accountId] : current.filter((id) => id !== accountId),
    );

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending || busy) return;
    const trimmed = name.trim();
    if (npc && !trimmed) {
      setNameError(ARENA_PLACEMENT_TEXTS.nameRequired);
      document.getElementById(`${formId}-name`)?.focus();
      return;
    }
    const initial = target.status ?? { health: EMPTY_RESOURCE, sanity: EMPTY_RESOURCE };
    const changed = (now: ISheetResource, before: ISheetResource) =>
      now.current !== before.current || now.max !== before.max;
    const status = {
      ...(changed(health, initial.health) ? { health } : {}),
      ...(changed(sanity, initial.sanity) ? { sanity } : {}),
    };
    const input: IUpdateArenaTokenInput = {
      statusPublic: everyone,
      statusViewerIds: viewerIds,
      ...(npc && Object.keys(status).length > 0 ? { status } : {}),
      ...(npc && trimmed !== target.token.name ? { name: trimmed } : {}),
      ...(showName !== target.token.showName ? { showName } : {}),
      ...(npc && (initiativeBonus ?? 0) !== target.token.initiativeBonus
        ? { initiativeBonus: initiativeBonus ?? 0 }
        : {}),
      ...(npc && (canPickStyle ? style : "portrait") !== target.token.style
        ? { style: canPickStyle ? style : "portrait" }
        : {}),
    };
    const image: ArenaTokenImageChange = !npc
      ? null
      : picked
        ? { action: "asset", assetId: picked.id }
        : imageRemoved && target.token.imageUrl
          ? { action: "remove" }
          : null;
    setPending(true);
    const failure = await onSubmit(input, image);
    setPending(false);
    setError(failure);
  };

  const characterId = target.token.characterId;
  const openSheet = () => {
    if (characterId) onOpenSheet(characterId);
  };

  return {
    formId,
    openSheet,
    npc,
    canPickStyle,
    style: canPickStyle ? style : ("portrait" as const),
    name,
    nameError,
    onNameChange,
    showName,
    setShowName,
    initiativeBonus,
    setInitiativeBonus,
    picked,
    imageRemoved,
    styleImageUrl: picked
      ? (pickedView?.url ?? null)
      : imageRemoved
        ? null
        : toMediaUrl(target.token.imageUrl),
    onImageChange,
    onRemoveImage,
    onUndoRemoveImage: () => setImageRemoved(false),
    setStyle,
    health,
    setHealth,
    sanity,
    setSanity,
    everyone,
    setEveryone,
    viewerIds,
    toggleViewer,
    error,
    pending,
    busy,
    busyHandler,
    submit,
  };
}
