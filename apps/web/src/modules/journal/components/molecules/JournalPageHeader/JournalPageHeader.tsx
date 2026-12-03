import Link from "next/link";

import { JOURNAL_TEXTS } from "@/modules/journal/journal.constants";
import { Icon, Text } from "@/shared/components/atoms";

import { BACK_LINK_CLASSES, JOURNAL_PAGE_TEXTS, TABLE_PATH } from "./JournalPageHeader.constants";
import type { JournalPageHeaderProps } from "./JournalPageHeader.types";

/**
 * Header of the Jornal page: the title, what it holds and the way back to the table.
 */
export function JournalPageHeader({ inert = false }: JournalPageHeaderProps) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
      <div className="min-w-0 max-w-3xl">
        <Text variant="micro">{JOURNAL_PAGE_TEXTS.micro}</Text>
        <Text variant="h2" as={inert ? "div" : "h1"}>
          {JOURNAL_TEXTS.title}
        </Text>
        <Text variant="body" className="mt-1 text-muted-strong">
          {JOURNAL_PAGE_TEXTS.description}
        </Text>
      </div>
      {inert ? (
        <span aria-hidden="true" className={`${BACK_LINK_CLASSES} pointer-events-none`}>
          <Icon name="arrow-left" size={12} />
          {JOURNAL_PAGE_TEXTS.backToTable}
        </span>
      ) : (
        <Link href={TABLE_PATH} className={BACK_LINK_CLASSES}>
          <Icon name="arrow-left" size={12} />
          {JOURNAL_PAGE_TEXTS.backToTable}
        </Link>
      )}
    </header>
  );
}
