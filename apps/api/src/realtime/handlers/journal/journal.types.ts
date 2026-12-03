import type { IJournalReveal } from "@/core/controllers/journal";

export interface IJournalHandlerDeps {
  onRevealed: (reveal: IJournalReveal) => void;
}
