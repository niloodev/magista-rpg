"use client";

import "@/core/assets/global.css";
import { RouteError, type RouteErrorProps } from "@/modules/shell/components/organisms/RouteError";

export default function GlobalError({ retry }: RouteErrorProps) {
  return (
    <html lang="pt-BR">
      <body>
        <title>Magista</title>
        <RouteError retry={retry} />
      </body>
    </html>
  );
}
