import type { Metadata } from "next";

import { JournalPage } from "@/modules/journal/components/pages";

export const metadata: Metadata = { title: "Jornal · Magista" };

export default function Page() {
  return <JournalPage />;
}
