import { ARENA_TURN_TEXTS, ARENA_WINDOW_ICON_BUTTON } from "@/modules/arena/arena.constants";
import { Button, Icon } from "@/shared/components/atoms";
import { IconButton } from "@/shared/components/molecules";

import type { ArenaYourTurnProps } from "./ArenaYourTurn.types";

/** Golden band over the map while it is the player's turn and the turn window, which says the same, is closed. */
export function ArenaYourTurn({ name, onEndTurn, onDismiss }: ArenaYourTurnProps) {
  return (
    <section
      aria-label={ARENA_TURN_TEXTS.yourTurnTitle}
      className="pointer-events-auto flex max-w-full animate-menu-in items-center gap-3 border border-gold-400/70 bg-void-900/95 py-1.5 pr-1.5 pl-4 shadow-[0_0_24px_rgba(212,175,55,0.25)] lite:shadow-none"
    >
      <p className="min-w-0 truncate font-serif text-base text-gold-200">
        {ARENA_TURN_TEXTS.yourTurnTitle}: {name}
      </p>
      <Button
        variant="primary"
        size="sm"
        onClick={onEndTurn}
        icon={<Icon name="skip-forward" size={12} />}
        className="shrink-0"
      >
        {ARENA_TURN_TEXTS.endTurn}
      </Button>
      <IconButton
        icon="x"
        label={ARENA_TURN_TEXTS.dismissYourTurn}
        onClick={onDismiss}
        className={ARENA_WINDOW_ICON_BUTTON}
      />
    </section>
  );
}
