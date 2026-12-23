import type { Metadata } from "next";

import { TablePage } from "@/modules/table/components/pages";

export const metadata: Metadata = { title: "Mesa · Magista" };

export default function Page() {
  return <TablePage />;
}
