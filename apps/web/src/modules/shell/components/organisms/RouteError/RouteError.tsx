"use client";

import { Button } from "@/shared/components/atoms";
import { PageNotice } from "@/shared/components/molecules";
import { TABLE_ROUTE } from "@/shared/routes";

import { ROUTE_ERROR_TEXTS } from "./RouteError.constants";
import type { RouteErrorProps } from "./RouteError.types";

/**
 * Shown in place of a page that broke. The way back to the table is a full page load on purpose: it starts clean,
 * whatever state broke the page.
 */
export function RouteError({ retry }: RouteErrorProps) {
  return (
    <PageNotice alert title={ROUTE_ERROR_TEXTS.title} description={ROUTE_ERROR_TEXTS.description}>
      <Button onClick={retry}>{ROUTE_ERROR_TEXTS.retry}</Button>
      <a
        href={TABLE_ROUTE}
        className="inline-flex min-h-11 items-center font-sans text-sm text-accent-text underline-offset-4 hover:underline"
      >
        {ROUTE_ERROR_TEXTS.home}
      </a>
    </PageNotice>
  );
}
