import type { Metadata } from "next";

import { LoginPage } from "@/modules/auth/components/pages";

export const metadata: Metadata = { title: "Entrar · Magista" };

export default function Page() {
  return <LoginPage />;
}
