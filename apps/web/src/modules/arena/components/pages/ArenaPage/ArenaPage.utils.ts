import type { WorldFogMode } from "@magista/shared";

import {
  ARENA_SELECTION_BAR_SLOT,
  ARENA_ZOOM_COLUMN_WIDTH,
  WORLD_TEXTS,
} from "@/modules/arena/arena.constants";
import type { useArenaTokenStatus } from "@/modules/arena/hooks";

type ArenaTokenStatus = ReturnType<typeof useArenaTokenStatus>;

/**
 * Where the bar at the bottom of the map goes (selection or fog tools): above the token tray or the GM's
 * showcase bar when one of them is there.
 */
export function selectionSlotOf({ tray, showcase }: { tray: boolean; showcase: boolean }): string {
  const { base, bottom } = ARENA_SELECTION_BAR_SLOT;
  return `${base} ${tray || showcase ? bottom.raised : bottom.free}`;
}

/**
 * Room of the GM's showcase bar: between the panels and clear of the zoom column.
 */
export function showcaseAreaOf(panels: { left: number; right: number }) {
  return { left: panels.left, right: panels.right + ARENA_ZOOM_COLUMN_WIDTH };
}

/**
 * Props of the "Dano ou cura" menu, or null while it is closed.
 */
export function changeMenuOf(tokenStatus: ArenaTokenStatus) {
  if (!tokenStatus.changeMenu) return null;
  const { target, targetImages, anchor } = tokenStatus.changeMenu;
  return {
    target,
    targetImages,
    anchor,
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
  };
}

/**
 * Props of the effect picker opened from "Dano ou cura", or null while it is closed.
 */
export function effectPickerOf(tokenStatus: ArenaTokenStatus) {
  if (!tokenStatus.changeMenu || !tokenStatus.effectPickerOpen) return null;
  const { kind, resource, effect } = tokenStatus.changePreference;
  return {
    kind,
    resource,
    value: effect,
    autoStyle: tokenStatus.autoStyle,
    onChoose: tokenStatus.chooseEffect,
    onClose: tokenStatus.closeEffectPicker,
  };
}

/**
 * Props of the token settings dialog of the GM, or null while it is closed.
 */
export function tokenSettingsOf(
  tokenStatus: ArenaTokenStatus,
  onOpenSheet: (characterId: string) => void,
) {
  if (!tokenStatus.settings) return null;
  return {
    target: tokenStatus.settings,
    accounts: tokenStatus.accounts,
    accountsStatus: tokenStatus.accountsStatus,
    onRetryAccounts: tokenStatus.retryAccounts,
    onSubmit: tokenStatus.saveSettings,
    onOpenSheet,
    onClose: tokenStatus.closeSettings,
  };
}

/**
 * What the confirmation to cover or reveal the whole world map says, or null when nothing was asked.
 */
export function fillConfirmOf(mode: WorldFogMode | null) {
  if (!mode) return null;
  return mode === "hide"
    ? {
        title: WORLD_TEXTS.confirmHideTitle,
        message: WORLD_TEXTS.confirmHideMessage,
        icon: "eye-off" as const,
        confirmLabel: WORLD_TEXTS.hideAll,
      }
    : {
        title: WORLD_TEXTS.confirmRevealTitle,
        message: WORLD_TEXTS.confirmRevealMessage,
        icon: "eye" as const,
        confirmLabel: WORLD_TEXTS.revealAll,
      };
}
