import { memo } from "react";

import { ResourceMax, RollBar } from "@/modules/sheet/components/molecules";
import type { SheetSectionProps } from "@/modules/sheet/sheet.types";
import { Checkbox } from "@/shared/components/atoms";
import { Panel, SectionHeader } from "@/shared/components/molecules";

export const VitalsPanel = memo(function VitalsPanel({
  sheet,
  derived,
  onEdit,
  onRoll,
  isGm,
}: SheetSectionProps) {
  return (
    <Panel variant="inner" className="p-5">
      <SectionHeader title="Principal" icon="shield" />
      <div className="grid gap-2 @min-[37rem]:grid-cols-2">
        <ResourceMax
          label="Vida máxima"
          tone="health"
          locked={!isGm}
          value={sheet.resources.health.max}
          onChange={(max) => onEdit((draft) => void (draft.resources.health.max = max))}
        />
        <ResourceMax
          label="Sanidade máxima"
          tone="sanity"
          locked={!isGm}
          value={sheet.resources.sanity.max}
          onChange={(max) => onEdit((draft) => void (draft.resources.sanity.max = max))}
        />
      </div>
      <div className="mt-2 grid gap-2 @min-[37rem]:grid-cols-2">
        <RollBar
          label="Iniciativa"
          expression={derived.initiative}
          onRoll={() => onRoll({ kind: "initiative" })}
        />
        <RollBar
          label="Dano Base"
          tone="teal"
          expression={derived.baseDamage}
          onRoll={() => onRoll({ kind: "baseDamage" })}
        />
        <RollBar
          label="Dado de Vida"
          expression={derived.lifeDie}
          onRoll={() => onRoll({ kind: "lifeDie" })}
        />
        <RollBar
          label="Dado de Sanidade"
          tone="teal"
          expression={derived.sanityDie}
          onRoll={() => onRoll({ kind: "sanityDie" })}
        />
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 font-sans text-sm text-muted-strong">
        <span>
          CA dos itens: <span className="text-foreground">+{derived.armorBonus}</span>
        </span>
        <Checkbox
          checked={sheet.combat.movementBonus}
          onCheckedChange={(checked) =>
            onEdit((draft) => void (draft.combat.movementBonus = checked))
          }
          label="Deslocamento bônus"
        />
      </div>
    </Panel>
  );
});
