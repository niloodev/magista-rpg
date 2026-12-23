import { ARENA_HELP_TEXTS } from "@/modules/arena/arena.constants";
import { helpGroups } from "@/modules/arena/arena.utils";
import { Button } from "@/shared/components/atoms";
import { Modal } from "@/shared/components/molecules";

import type { ArenaHelpDialogProps } from "./ArenaHelpDialog.types";

/** The gestures and keys of the map, for who sees: the stage only tells them to screen readers. */
export function ArenaHelpDialog({ isGm, onClose }: ArenaHelpDialogProps) {
  return (
    <Modal
      open
      onClose={onClose}
      title={ARENA_HELP_TEXTS.open}
      description={ARENA_HELP_TEXTS.description}
      size="md"
      footer={
        <Button variant="secondary" size="sm" onClick={onClose} data-autofocus>
          {ARENA_HELP_TEXTS.close}
        </Button>
      }
    >
      <div className="grid gap-6">
        {helpGroups(isGm).map((group) => (
          <section key={group.title} aria-label={group.title}>
            <h3 className="mb-2 font-serif text-sm tracking-[0.15em] text-accent-text uppercase">
              {group.title}
            </h3>
            <dl className="divide-y divide-white/5">
              {group.entries.map((entry) => (
                <div
                  key={entry.text}
                  className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-2"
                >
                  <dt className="flex flex-wrap gap-1.5">
                    {entry.keys.map((key) => (
                      <kbd
                        key={key}
                        className="border border-white/15 bg-black/50 px-2 py-0.5 font-sans text-xs text-foreground"
                      >
                        {key}
                      </kbd>
                    ))}
                  </dt>
                  <dd className="font-sans text-sm text-muted-strong">{entry.text}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Modal>
  );
}
