import { Button, Icon } from "@/shared/components/atoms";

import { OPENING_ACTION_TEXTS } from "./OpeningAction.constants";
import type { OpeningActionProps } from "./OpeningAction.types";

export function OpeningAction({
  name,
  effect,
  cost,
  rolls,
  available,
  sent = false,
  onSpend,
}: OpeningActionProps) {
  const label = rolls ? OPENING_ACTION_TEXTS.spendAndRoll : OPENING_ACTION_TEXTS.spend;
  return (
    <li className="flex flex-wrap items-center gap-3 border-b border-white/5 py-3 last:border-b-0">
      <span
        aria-label={OPENING_ACTION_TEXTS.cost(cost)}
        className="flex h-9 w-9 shrink-0 items-center justify-center border border-teal-500/50 bg-teal-900/30 font-serif text-lg text-teal-200"
      >
        {cost}
      </span>
      <div className="min-w-0 grow basis-40">
        <p className="font-sans text-[15px] font-semibold text-foreground">{name}</p>
        <p className="font-sans text-[13px] leading-snug text-muted-strong">{effect}</p>
      </div>
      <Button
        variant="mystic"
        size="sm"
        disabled={!available}
        onClick={onSpend}
        icon={<Icon name={sent ? "check" : rolls ? "dices" : "zap"} size={14} />}
        aria-label={
          sent ? OPENING_ACTION_TEXTS.sentAria(name) : OPENING_ACTION_TEXTS.aria(label, name)
        }
        title={available ? undefined : OPENING_ACTION_TEXTS.needs(cost)}
      >
        <span className="grid whitespace-nowrap">
          <span className={`col-start-1 row-start-1 ${sent ? "invisible" : ""}`}>{label}</span>
          <span className={`col-start-1 row-start-1 ${sent ? "" : "invisible"}`}>
            {OPENING_ACTION_TEXTS.sent}
          </span>
        </span>
      </Button>
      <span role="status" className="sr-only">
        {sent ? OPENING_ACTION_TEXTS.sentAria(name) : ""}
      </span>
    </li>
  );
}
