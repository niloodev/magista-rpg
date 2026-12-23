import { GM_ROOM, TABLE_ROOM, type IArenaToken, type IRollResult } from "@magista/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { setRealtimeServer } from "../emitter";
import type { RealtimeServer } from "../realtime.types";
import { accountRoom } from "../realtime.utils";
import { broadcastArenaChange, broadcastArenaTokens, historyFor, publishToTable } from "./index";

vi.mock("@/core/controllers/arena", () => ({
  arenaController: { characterStatusDeliveries: vi.fn(async () => []) },
}));
vi.mock("@/core/controllers/arenaTurn", () => ({
  arenaTurnController: { delivery: vi.fn(async () => null) },
}));
vi.mock("@/core/controllers/character", () => ({ characterController: {} }));
vi.mock("@/core/controllers/marked", () => ({ buildMarkedController: () => ({}) }));

interface ISent {
  to: string[];
  except: string[];
  event: string;
  data: unknown;
}

let sent: ISent[] = [];

function emitterFor(to: string[], except: string[] = []) {
  return {
    except: (rooms: string | string[]) => emitterFor(to, [rooms].flat()),
    emit: (event: string, data: unknown) => sent.push({ to, except, event, data }),
  };
}

const token = (id: string, patch: Partial<IArenaToken> = {}) =>
  ({ id, sceneId: "s1", name: "Orc", showName: false, hidden: false, ...patch }) as IArenaToken;

const roll = (id: string) => ({ id, kind: "ping", rows: [], notes: [] }) as unknown as IRollResult;

describe("broadcasts", () => {
  beforeEach(() => {
    sent = [];
    setRealtimeServer({
      to: (rooms: string | string[]) => emitterFor([rooms].flat()),
    } as unknown as RealtimeServer);
  });

  it("sends the tokens whole to the GM and without the hidden name to the players", () => {
    broadcastArenaTokens(
      ["a", "b"].map((id) => ({
        token: token(id),
        audience: "table" as const,
        previousAudience: "table" as const,
      })),
    );
    const players = sent.find(({ to }) => to.includes(TABLE_ROOM));
    const gm = sent.find(({ to }) => to.includes(GM_ROOM));
    expect(players).toMatchObject({ event: "arena:tokens", except: [GM_ROOM] });
    expect(JSON.stringify(players?.data)).not.toContain("Orc");
    expect(JSON.stringify(gm?.data)).toContain("Orc");
  });

  it("takes a token that was hidden off the players' map, never sending its data", () => {
    broadcastArenaTokens([
      { token: token("a", { hidden: true }), audience: "gm", previousAudience: "table" },
    ]);
    expect(sent.filter(({ to }) => to.includes(TABLE_ROOM))).toEqual([
      {
        to: [TABLE_ROOM],
        except: [GM_ROOM],
        event: "arena:token-removed",
        data: { id: "a", sceneId: "s1" },
      },
    ]);
  });

  it("asks the tabs to load the Arena again when the new statuses could not be read", () => {
    broadcastArenaChange({
      result: { applied: ["a"], refused: [] },
      effects: [],
      statuses: null,
      sheets: [],
    });
    expect(sent.map(({ event }) => event)).toEqual(["arena:scene"]);
  });

  it("keeps a card shown to some accounts out of the history of the others", () => {
    publishToTable(roll("open"));
    publishToTable(roll("restricted"), ["p1"]);
    expect(sent.at(-1)?.to).toEqual([GM_ROOM, accountRoom("p1")]);
    const ids = (accountId: string, isGm: boolean) =>
      historyFor(accountId, isGm).map((entry) => entry.id);
    expect(ids("p1", false)).toEqual(["restricted", "open"]);
    expect(ids("p2", false)).toEqual(["open"]);
    expect(ids("gm", true)).toEqual(["restricted", "open"]);
  });
});
