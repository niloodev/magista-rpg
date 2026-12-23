import Link from "next/link";

import { SAVE_STATUS_LABELS } from "@/modules/sheet/sheet.constants";
import { PopoutButton } from "@/modules/shell/components";
import { LatencyBadge } from "@/modules/table/components/molecules";
import { CONNECTION_LABELS } from "@/modules/table/table.constants";
import { Icon } from "@/shared/components/atoms";

import type { SheetStatusBarProps } from "./SheetStatusBar.types";

export function SheetStatusBar({
  variant,
  characterId,
  characterName,
  saveStatus,
  saveError,
  connection,
  rollError,
  onRetrySave,
}: SheetStatusBarProps) {
  return (
    <div className="mb-4 flex min-h-9 flex-wrap items-center gap-x-6 gap-y-2 font-sans text-sm text-muted-strong">
      {variant === "page" && (
        <Link
          href="/mesa"
          className="flex min-h-9 items-center gap-1.5 transition-colors hover:text-accent-text"
        >
          <Icon name="arrow-left" size={16} /> Voltar para a mesa
        </Link>
      )}
      {variant === "window" && <span className="sr-only">Ficha de {characterName} em janela</span>}
      <span className="flex items-center gap-2">
        <span className={`h-2 w-2 rounded-full ${CONNECTION_LABELS[connection].dot}`} />
        <span aria-live="polite">{CONNECTION_LABELS[connection].label}</span>
        <LatencyBadge connected={connection === "connected"} />
      </span>
      <span aria-live="polite" className={saveStatus === "error" ? "text-error" : ""}>
        {saveStatus === "error"
          ? (saveError ?? SAVE_STATUS_LABELS.error)
          : SAVE_STATUS_LABELS[saveStatus]}
        {saveStatus === "error" && (
          <button
            type="button"
            onClick={onRetrySave}
            className="ml-2 inline-flex min-h-8 cursor-pointer items-center text-accent-text underline"
          >
            Tentar de novo
          </button>
        )}
      </span>
      {rollError && (
        <span role="alert" className="text-error">
          {rollError}
        </span>
      )}
      {variant === "page" && (
        <span className="ml-auto">
          <PopoutButton
            variant="button"
            target={{ kind: "sheet", id: characterId }}
            label={`Abrir ficha de ${characterName} em janela`}
          />
        </span>
      )}
    </div>
  );
}
