import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { arenaController } from "@/core/controllers/arena";
import { arenaWorldController } from "@/core/controllers/arenaWorld";
import { journalController } from "@/core/controllers/journal";
import { rollController } from "@/core/controllers/roll";
import { showcaseController } from "@/core/controllers/showcase";

import type { RealtimeSocket } from "../realtime.types";
import { registerArenaHandlers } from "./arena";
import { registerArenaWorldHandlers } from "./arenaWorld";
import { registerJournalHandlers } from "./journal";
import { registerMarkedHandlers } from "./marked";
import type { IMarkedHandlerDeps } from "./marked";
import { registerRollHandlers } from "./rolls";
import { registerShowcaseHandlers } from "./showcase";

vi.mock("@/core/controllers/arena", () => ({
  arenaController: { applyChange: vi.fn(), move: vi.fn() },
}));
vi.mock("@/core/controllers/arenaWorld", () => ({
  arenaWorldController: { moveParty: vi.fn(), paintFog: vi.fn() },
}));
vi.mock("@/core/controllers/journal", () => ({ journalController: { reveal: vi.fn() } }));
vi.mock("@/core/controllers/roll", () => ({ rollController: { roll: vi.fn(), ping: vi.fn() } }));
vi.mock("@/core/controllers/showcase", () => ({
  showcaseController: { show: vi.fn(), stop: vi.fn() },
}));

type Listener = (request: unknown, ack: unknown) => Promise<void>;

const marked = {
  propose: vi.fn(),
  answer: vi.fn(),
  cancel: vi.fn(),
  stop: vi.fn(),
  expire: vi.fn(),
};

const heard = {
  onChanged: vi.fn(),
  onMoved: vi.fn(),
  onPartyMoved: vi.fn(),
  onFogChanged: vi.fn(),
  onRevealed: vi.fn(),
  onRolled: vi.fn(),
  onPinged: vi.fn(),
  onShown: vi.fn(),
  onStopped: vi.fn(),
  onProposal: vi.fn(),
  onResolved: vi.fn(),
  onShare: vi.fn(),
};

/** Registers every handler on a fake socket of a fresh account (so no rate limit is shared between tests). */
function connect(role: "GM" | "PLAYER" = "GM") {
  const listeners = new Map<string, Listener>();
  const accountId = crypto.randomUUID();
  const socket = {
    data: { member: { accountId, role } },
    on: (event: string, listener: Listener) => listeners.set(event, listener),
  } as unknown as RealtimeSocket;
  registerArenaHandlers(socket, heard);
  registerArenaWorldHandlers(socket, heard);
  registerJournalHandlers(socket, heard);
  registerRollHandlers(socket, heard);
  registerShowcaseHandlers(socket, heard);
  registerMarkedHandlers(socket, {
    ...heard,
    controller: marked as unknown as IMarkedHandlerDeps["controller"],
  });
  const send = async (event: string, request: unknown, ack: unknown) =>
    listeners.get(event)?.(request, ack);
  return { accountId, send };
}

const proposal = { id: "p", expiresAt: new Date(0).toISOString() };

const CASES = [
  {
    event: "arena:apply",
    controller: vi.mocked(arenaController.applyChange),
    payload: { result: "resultado", tokens: [] },
    acked: "resultado",
    callback: heard.onChanged,
  },
  {
    event: "arena:move",
    controller: vi.mocked(arenaController.move),
    payload: { changes: [{ token: { id: "t" } }], refused: [] },
    acked: { tokens: [{ id: "t" }], refused: [] },
    callback: heard.onMoved,
  },
  {
    event: "arena:world-move",
    controller: vi.mocked(arenaWorldController.moveParty),
    payload: { value: "posição" },
    acked: "posição",
    callback: heard.onPartyMoved,
  },
  {
    event: "arena:world-paint",
    controller: vi.mocked(arenaWorldController.paintFog),
    payload: { value: "névoa" },
    acked: "névoa",
    callback: heard.onFogChanged,
  },
  {
    event: "journal:reveal",
    controller: vi.mocked(journalController.reveal),
    payload: { revealed: "documento", accountIds: [] },
    acked: "documento",
    callback: heard.onRevealed,
  },
  {
    event: "roll:request",
    controller: vi.mocked(rollController.roll),
    payload: { id: "r" },
    acked: { id: "r" },
    callback: heard.onRolled,
  },
  {
    event: "sheet:ping",
    controller: vi.mocked(rollController.ping),
    payload: { id: "i" },
    acked: { id: "i" },
    callback: heard.onPinged,
  },
  {
    event: "showcase:show",
    controller: vi.mocked(showcaseController.show),
    payload: { showcase: "imagem" },
    acked: "imagem",
    callback: heard.onShown,
  },
  {
    event: "showcase:stop",
    controller: vi.mocked(showcaseController.stop),
    payload: { id: "s" },
    acked: null,
    callback: heard.onStopped,
  },
  {
    event: "marked:propose",
    controller: marked.propose,
    payload: { proposal, characterIds: [] },
    acked: proposal,
    callback: heard.onProposal,
  },
  {
    event: "marked:answer",
    controller: marked.answer,
    payload: { proposal, resolution: null, share: null, characterIds: [] },
    acked: proposal,
    callback: heard.onProposal,
  },
  {
    event: "marked:cancel",
    controller: marked.cancel,
    payload: { id: "c" },
    acked: null,
    callback: heard.onResolved,
  },
  {
    event: "marked:stop",
    controller: marked.stop,
    payload: { characterIds: [] },
    acked: null,
    callback: heard.onShare,
  },
];

describe("handlers de socket", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    marked.expire.mockResolvedValue(null);
  });
  afterEach(() => vi.useRealTimers());

  it.each(CASES)(
    "$event asks the controller as the account, answers and tells the table",
    async ({ event, controller, payload, acked, callback }) => {
      controller.mockResolvedValue({ message: "ok", payload } as never);
      const { accountId, send } = connect();
      const ack = vi.fn();
      const request = { pedido: event };
      await send(event, request, ack);
      expect(controller).toHaveBeenCalledWith({ accountId, role: "GM" }, request);
      expect(ack).toHaveBeenCalledExactlyOnceWith({ message: "ok", payload: acked });
      expect(callback).toHaveBeenCalledTimes(1);
    },
  );

  it.each(CASES)(
    "$event refused goes back to who asked and nobody else hears it",
    async ({ event, controller, callback }) => {
      controller.mockResolvedValue({ error: "não" } as never);
      const { send } = connect("PLAYER");
      const ack = vi.fn();
      await send(event, {}, ack);
      expect(ack).toHaveBeenCalledExactlyOnceWith({ error: "não" });
      expect(callback).not.toHaveBeenCalled();
    },
  );

  it.each(CASES)("$event without an ack is ignored", async ({ event, controller }) => {
    await connect().send(event, {}, undefined);
    expect(controller).not.toHaveBeenCalled();
  });

  it.each(CASES.filter(({ event }) => event !== "marked:answer"))(
    "$event stops at the rate limit of the account",
    async ({ event, controller }) => {
      vi.useFakeTimers({ toFake: ["Date"] });
      controller.mockResolvedValue({ error: "não" } as never);
      const { send } = connect();
      const ack = vi.fn();
      for (let sent = 0; sent < 30; sent += 1) await send(event, {}, ack);
      expect(controller.mock.calls.length).toBeLessThan(30);
      expect(ack).toHaveBeenCalledTimes(30);
      expect(ack).toHaveBeenLastCalledWith({ error: expect.stringContaining("Calma!") });
    },
  );

  it("a player never gets the hidden name of a token back when moving it", async () => {
    vi.mocked(arenaController.move).mockResolvedValue({
      message: "ok",
      payload: { changes: [{ token: { id: "t", name: "Espião", showName: false } }], refused: [] },
    } as never);
    const ack = vi.fn();
    await connect("PLAYER").send("arena:move", {}, ack);
    expect(JSON.stringify(ack.mock.calls)).not.toContain("Espião");
    await connect("GM").send("arena:move", {}, ack);
    expect(JSON.stringify(ack.mock.calls)).toContain("Espião");
  });

  it("a Marca proposal expires on its own deadline", async () => {
    vi.useFakeTimers();
    const expiresAt = new Date(Date.now() + 1000).toISOString();
    marked.propose.mockResolvedValue({
      message: "ok",
      payload: { proposal: { id: "p", expiresAt }, characterIds: [] },
    });
    marked.expire.mockResolvedValue("vencido");
    await connect().send("marked:propose", {}, vi.fn());
    await vi.advanceTimersByTimeAsync(999);
    expect(marked.expire).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(heard.onResolved).toHaveBeenCalledWith("vencido");
  });
});
