import type { Metadata } from "next";
import Link from "next/link";

import { PageNotice } from "@/shared/components/molecules";
import { TABLE_ROUTE } from "@/shared/routes";

export const metadata: Metadata = { title: "Página não encontrada · Magista" };

export default function NotFound() {
  return (
    <PageNotice
      title="Página não encontrada"
      description="O endereço mudou ou nunca existiu. Confira o link ou volte para a mesa."
    >
      <Link
        href={TABLE_ROUTE}
        className="inline-flex min-h-11 items-center font-sans text-sm text-accent-text underline-offset-4 hover:underline"
      >
        Ir para a mesa
      </Link>
    </PageNotice>
  );
}
