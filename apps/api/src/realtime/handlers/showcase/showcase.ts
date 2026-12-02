import { isErrorResult } from "@magista/shared";

import { showcaseController } from "@/core/controllers/showcase";

import { ROLL_THROTTLED_ERROR } from "../../realtime.constants";
import type { RealtimeSocket } from "../../realtime.types";
import { gateFor } from "../../realtime.utils";
import type { IShowcaseHandlerDeps } from "./showcase.types";

/**
 * Showcase: the GM shows a library image in a full screen viewer to the table (or some players) and can close
 * it for everyone. Both share the per-account table throttle.
 */
export function registerShowcaseHandlers(
  socket: RealtimeSocket,
  { onShown, onStopped }: IShowcaseHandlerDeps,
): void {
  const viewer = () => {
    const { accountId, role } = socket.data.member;
    return { accountId, role };
  };
  const throttled = () => !gateFor(socket.data.member.accountId)();

  socket.on("showcase:show", async (request, ack) => {
    if (typeof ack !== "function") return;
    if (throttled()) return ack({ error: ROLL_THROTTLED_ERROR });
    const result = await showcaseController.show(viewer(), request);
    if (isErrorResult(result)) return ack(result);
    ack({ message: result.message, payload: result.payload.showcase });
    onShown(result.payload);
  });

  socket.on("showcase:stop", async (request, ack) => {
    if (typeof ack !== "function") return;
    if (throttled()) return ack({ error: ROLL_THROTTLED_ERROR });
    const result = await showcaseController.stop(viewer(), request);
    if (isErrorResult(result)) return ack(result);
    ack({ message: result.message, payload: null });
    onStopped(result.payload);
  });
}
