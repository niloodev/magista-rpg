import type { Metadata } from "next";

import { ImageLibraryPage } from "@/modules/images/components/pages";

export const metadata: Metadata = { title: "Imagens · Magista" };

export default function Page() {
  return <ImageLibraryPage />;
}
