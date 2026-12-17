import type { Metadata } from "next";

import { ForgotPasswordPage } from "@/modules/auth/components/pages";

export const metadata: Metadata = { title: "Recuperar senha · Magista" };

export default function Page() {
  return <ForgotPasswordPage />;
}
