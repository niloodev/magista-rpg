import { redirect } from "next/navigation";

import { TABLE_ROUTE } from "@/shared/routes";

export default function Page() {
  redirect(TABLE_ROUTE);
}
