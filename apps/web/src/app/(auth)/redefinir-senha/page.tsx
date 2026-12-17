import type { Metadata } from "next";

import { ResetPasswordPage } from "@/modules/auth/components/pages";

export const metadata: Metadata = { title: "Criar nova senha · Magista" };

export default function Page() {
  return <ResetPasswordPage />;
}
