import { memo } from "react";

import { ATTRIBUTE_LABELS, SKILLS } from "@magista/shared";

import type { SheetSectionProps } from "@/modules/sheet/sheet.types";
import { bonusNote } from "@/modules/sheet/sheet.utils";
import { Panel, SectionHeader } from "@/shared/components/molecules";

import { SkillRow } from "./subcomponents";

export const SkillsPanel = memo(function SkillsPanel({
  sheet,
  derived,
  onEdit,
  onRoll,
}: SheetSectionProps) {
  return (
    <Panel variant="inner" className="p-5">
      <SectionHeader title="Perícias" icon="search" />
      <p className="mb-2 font-sans text-sm text-muted-strong">
        Marque a proficiência e clique na perícia para rolar.
        {bonusNote(derived.d20BonusTerms)}
      </p>
      <ul>
        {SKILLS.map((skill) => (
          <SkillRow
            key={skill.key}
            name={skill.name}
            attribute={ATTRIBUTE_LABELS[skill.attribute].short}
            value={derived.skillTests[skill.key]}
            proficient={sheet.skills[skill.key].proficient}
            onProficientChange={(proficient) =>
              onEdit((draft) => void (draft.skills[skill.key].proficient = proficient))
            }
            onRoll={() => onRoll({ kind: "skill", key: skill.key })}
          />
        ))}
      </ul>
    </Panel>
  );
});
