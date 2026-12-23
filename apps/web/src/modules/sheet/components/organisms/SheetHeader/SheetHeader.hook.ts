"use client";

import type { ISheetEffects } from "@magista/shared";
import { useRef, useState } from "react";

import type { IdentityDraft } from "@/modules/sheet/components/molecules";
import { SHEET_ART_BUTTON_TEXT } from "@/modules/sheet/sheet.constants";
import { useAppStoreApi } from "@/modules/shell/store";
import type { ActionMenuItem } from "@/shared/components/molecules";

import type { SheetHeaderProps } from "./SheetHeader.types";
import { SHEET_EFFECTS_TEXTS } from "./subcomponents";

/**
 * Draft-based identity editing in a modal, the sheet animations dialog, the GM images dialog and the full art; the
 * same actions as a menu for the narrow header.
 */
export function useSheetHeader({ character, onEdit, isGm, onLevelUp }: SheetHeaderProps) {
  const artRef = useRef<HTMLDialogElement | null>(null);
  const [draft, setDraft] = useState<IdentityDraft | null>(null);
  const [imagesOpen, setImagesOpen] = useState(false);
  const [effectsOpen, setEffectsOpen] = useState(false);
  const store = useAppStoreApi();
  const open = () => setDraft({ ...character.sheet.identity });
  const close = () => setDraft(null);
  const change = (patch: Partial<IdentityDraft>) =>
    setDraft((current) => (current ? { ...current, ...patch } : current));
  const save = () => {
    if (!draft) return;
    onEdit((sheet) => void (sheet.identity = draft));
    close();
  };
  const openEffects = () => setEffectsOpen(true);
  const openImages = () => setImagesOpen(true);
  const openArt = () => artRef.current?.showModal();
  const menuItems: ActionMenuItem[] = [
    { label: "Editar identidade", icon: "pen-line", onSelect: open },
    { label: SHEET_EFFECTS_TEXTS.button, icon: "wand-sparkles", onSelect: openEffects },
    ...(character.artUrl
      ? [{ label: SHEET_ART_BUTTON_TEXT, icon: "image" as const, onSelect: openArt }]
      : []),
    ...(isGm
      ? [
          { label: "Imagens", icon: "images" as const, onSelect: openImages },
          { label: "Subir de nível", icon: "chevrons-up" as const, onSelect: onLevelUp },
        ]
      : []),
  ];
  return {
    draft,
    open,
    close,
    change,
    save,
    effectsOpen,
    openEffects,
    closeEffects: () => setEffectsOpen(false),
    saveEffects: (effects: ISheetEffects) => {
      onEdit((sheet) => void (sheet.effects = effects));
      store.getState().applyLibraryEffects(character.id, effects);
    },
    imagesOpen,
    openImages,
    closeImages: () => setImagesOpen(false),
    artRef,
    openArt,
    menuItems,
  };
}
