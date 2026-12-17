import type { Metadata } from "next";

import { ConfirmEmailPage } from "@/modules/auth/components/pages";

export const metadata: Metadata = { title: "Confirmar e-mail · Magista" };

export default function Page() {
  return <ConfirmEmailPage />;
}
