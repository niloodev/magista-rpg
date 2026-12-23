import { toMediaUrl } from "@/core/services/http";
import { QuickResource, SummaryStat } from "@/modules/sheet/components/molecules";
import { SHEET_SUMMARY_CLASSES, SHEET_SUMMARY_ROW_CLASSES } from "@/modules/sheet/sheet.constants";
import { formatSigned } from "@/modules/sheet/sheet.utils";
import { Avatar } from "@/shared/components/atoms";
import { Stepper } from "@/shared/components/molecules";
import { characterPortrait } from "@magista/shared";

import type { SheetSummaryBarProps } from "./SheetSummaryBar.types";

/**
 * What is needed in every scene, stuck to the top: health and sanity always; in a wide sheet also armor class,
 * proficiency, movement and openings (in a narrow one the stats scroll and the openings stay in "Combate").
 */
export function SheetSummaryBar({ character, derived, onEdit }: SheetSummaryBarProps) {
  const { sheet } = character;
  const stats = (
    <>
      <SummaryStat
        label="CA"
        value={derived.armorClass}
        title={`CA ${derived.armorClass}: Classe de Armadura`}
      />
      <SummaryStat
        label="BP"
        value={formatSigned(derived.proficiency)}
        title={`BP ${formatSigned(derived.proficiency)}: Bônus de Proficiência`}
      />
      <SummaryStat
        label="Desl."
        value={`${derived.movementMeters}m`}
        title={`Desl. ${derived.movementMeters}m: Deslocamento em metros`}
      />
    </>
  );
  return (
    <>
      <section aria-label={`Resumo de ${character.name}`} className={SHEET_SUMMARY_CLASSES}>
        <div className={SHEET_SUMMARY_ROW_CLASSES}>
          <div className="hidden items-center gap-3 @min-[61rem]:flex">
            <Avatar
              src={toMediaUrl(characterPortrait(character))}
              name={character.name}
              size="sm"
              decorative
            />
            <span className="font-serif text-lg text-foreground">{character.name}</span>
          </div>
          <QuickResource
            label="Vida"
            tone="health"
            resource={sheet.resources.health}
            onCurrentChange={(current) =>
              onEdit((draft) => void (draft.resources.health.current = current))
            }
          />
          <QuickResource
            label="Sanidade"
            tone="sanity"
            resource={sheet.resources.sanity}
            onCurrentChange={(current) =>
              onEdit((draft) => void (draft.resources.sanity.current = current))
            }
          />
          <div className="hidden items-center gap-2 @min-[45rem]:flex">{stats}</div>
          <div className="hidden items-center gap-2 border border-teal-700/50 bg-black/40 px-2 py-1 @min-[45rem]:flex">
            <span className="font-sans text-xs font-bold tracking-wide text-teal-300 uppercase">
              Aberturas
            </span>
            <Stepper
              tone="teal"
              label="Aberturas"
              value={sheet.combat.openings}
              min={0}
              max={999}
              onValueChange={(value) =>
                onEdit((draft) => void (draft.combat.openings = Math.max(0, value ?? 0)))
              }
            />
          </div>
        </div>
      </section>
      <div className="mt-3 flex items-center gap-2 @min-[45rem]:hidden">{stats}</div>
    </>
  );
}
