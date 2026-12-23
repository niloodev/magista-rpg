import Link from "next/link";

import { Icon } from "@/shared/components/atoms";
import { TABLE_ROUTE } from "@/shared/routes";

import { TABLE_BACK_CLASSES, TABLE_BACK_LABEL } from "./TableBackLink.constants";
import type { TableBackLinkProps } from "./TableBackLink.types";

/** "Voltar para a mesa" in the header of a page: a link drawn as a secondary small button. */
export function TableBackLink({ inert = false }: TableBackLinkProps) {
  const content = (
    <>
      <Icon name="arrow-left" size={12} />
      {TABLE_BACK_LABEL}
    </>
  );
  if (inert)
    return (
      <span aria-hidden="true" className={`${TABLE_BACK_CLASSES} pointer-events-none`}>
        {content}
      </span>
    );
  return (
    <Link href={TABLE_ROUTE} className={TABLE_BACK_CLASSES}>
      {content}
    </Link>
  );
}
