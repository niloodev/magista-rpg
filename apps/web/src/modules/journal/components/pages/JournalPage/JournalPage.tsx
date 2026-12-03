"use client";

import { JOURNAL_TEXTS } from "@/modules/journal/journal.constants";
import { Button, Icon } from "@/shared/components/atoms";

import { JournalPageHeader } from "../../molecules";
import { JournalReader, JournalTree } from "../../organisms";
import { JOURNAL_READER_LABEL, JOURNAL_READER_TREE_TITLE } from "./JournalPage.constants";
import { useJournalPage } from "./JournalPage.hook";

/**
 * The Jornal page (`/mesa/jornal`): the documents the account sees, in folders, and the one being read.
 */
export function JournalPage() {
  const { selectedId, open, back } = useJournalPage();
  return (
    <main className="min-h-screen bg-void-900 px-4 py-10">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8">
        <JournalPageHeader />
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
          <section
            aria-label={JOURNAL_TEXTS.title}
            className={selectedId ? "max-lg:hidden" : undefined}
          >
            <h2 className="sr-only">{JOURNAL_READER_TREE_TITLE}</h2>
            <JournalTree onOpen={open} selectedId={selectedId} />
          </section>
          <section
            aria-label={JOURNAL_READER_LABEL}
            className={`border border-white/5 bg-black/40 p-5 lg:sticky lg:top-6 ${selectedId ? "" : "max-lg:hidden"}`}
          >
            {selectedId ? (
              <div className="flex flex-col gap-4">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={back}
                  icon={<Icon name="arrow-left" size={14} />}
                  className="self-start lg:hidden"
                >
                  {JOURNAL_TEXTS.back}
                </Button>
                <JournalReader key={selectedId} documentId={selectedId} withTitle />
              </div>
            ) : (
              <p className="flex min-h-40 items-center justify-center gap-2 font-sans text-[15px] text-muted-strong">
                <Icon name="book-open-text" size={18} aria-hidden="true" />
                {JOURNAL_TEXTS.pickDocument}
              </p>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
