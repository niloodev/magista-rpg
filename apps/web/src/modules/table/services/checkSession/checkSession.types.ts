import type { ISession } from "@magista/shared";

/** `unknown`: the API could not tell (restarting, network). */
export type SessionCheck =
  { status: "active"; session: ISession } | { status: "expired" } | { status: "unknown" };
