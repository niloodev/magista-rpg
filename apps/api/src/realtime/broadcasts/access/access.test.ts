import { beforeEach, describe, expect, it, vi } from "vitest";

import { characterController } from "@/core/controllers/character";

import { setRealtimeServer } from "../../emitter";
import { ACCESS_RETRY_DELAYS_MS } from "../../realtime.constants";
import type { RealtimeServer, RealtimeSocket } from "../../realtime.types";
import { accountRoom, characterRoom } from "../../realtime.utils";
import { joinCharacterRooms, syncCharacterAccess } from "./access";

vi.mock("node:timers/promises", () => ({ setTimeout: vi.fn(async () => undefined) }));
vi.mock("@/core/controllers/character", () => ({
  characterController: { listAccessibleIds: vi.fn(), getCharacter: vi.fn() },
}));

const listIds = vi.mocked(characterController.listAccessibleIds);
const getCharacter = vi.mocked(characterController.getCharacter);

const granted = (...ids: string[]) => ({ message: "ok", payload: ids });
const failed = { error: "Falhou" } as unknown as Awaited<ReturnType<typeof listIds>>;

function fakeSocket() {
  const rooms = new Set<string>();
  const socket = {
    connected: true,
    data: { member: { accountId: "p1", role: "PLAYER" } },
    join: vi.fn(async (names: string[]) => names.forEach((name) => rooms.add(name))),
    leave: vi.fn(async (name: string) => rooms.delete(name)),
    emit: vi.fn(),
    conn: { close: vi.fn() },
  };
  return { rooms, socket, asSocket: socket as unknown as RealtimeSocket };
}

describe("joinCharacterRooms", () => {
  beforeEach(() => {
    listIds.mockReset();
    getCharacter.mockReset();
  });

  it("enters the rooms of the characters the account can open", async () => {
    listIds.mockResolvedValue(granted("a", "b"));
    const { rooms, socket, asSocket } = fakeSocket();
    await joinCharacterRooms(asSocket);
    expect([...rooms]).toEqual([characterRoom("a"), characterRoom("b")]);
    expect(socket.emit).not.toHaveBeenCalled();
  });

  it("leaves the room of a character revoked while it was entering", async () => {
    listIds.mockResolvedValueOnce(granted("a", "b")).mockResolvedValueOnce(granted("a"));
    const { rooms, asSocket } = fakeSocket();
    await joinCharacterRooms(asSocket);
    expect([...rooms]).toEqual([characterRoom("a")]);
  });

  it("stays out of every room while the access cannot be confirmed", async () => {
    listIds.mockResolvedValueOnce(granted("a")).mockResolvedValue(failed);
    const { rooms, socket, asSocket } = fakeSocket();
    await joinCharacterRooms(asSocket);
    expect(rooms.size).toBe(0);
    expect(socket.conn.close).toHaveBeenCalledOnce();
  });

  it("tries again after a failure and sends the sheets it may have missed", async () => {
    listIds.mockResolvedValueOnce(failed).mockResolvedValue(granted("a"));
    getCharacter.mockResolvedValue({ message: "ok", payload: { id: "a" } } as never);
    const { rooms, socket, asSocket } = fakeSocket();
    await joinCharacterRooms(asSocket);
    expect([...rooms]).toEqual([characterRoom("a")]);
    expect(socket.emit).toHaveBeenCalledWith("character:updated", {
      character: { id: "a" },
      origin: null,
    });
    expect(socket.conn.close).not.toHaveBeenCalled();
  });

  it("closes the connection when every try fails", async () => {
    listIds.mockResolvedValue(failed);
    const { socket, asSocket } = fakeSocket();
    await joinCharacterRooms(asSocket);
    expect(listIds).toHaveBeenCalledTimes(ACCESS_RETRY_DELAYS_MS.length + 1);
    expect(socket.join).not.toHaveBeenCalled();
    expect(socket.conn.close).toHaveBeenCalledOnce();
  });
});

describe("syncCharacterAccess", () => {
  it("moves only the accounts whose access changed", () => {
    const calls: [string, string[], string][] = [];
    setRealtimeServer({
      in: (rooms: string[]) => ({
        socketsLeave: (room: string) => calls.push(["leave", rooms, room]),
        socketsJoin: (room: string) => calls.push(["join", rooms, room]),
      }),
    } as unknown as RealtimeServer);
    syncCharacterAccess("a", ["old", "kept"], ["kept", "new"]);
    expect(calls).toEqual([
      ["leave", [accountRoom("old")], characterRoom("a")],
      ["join", [accountRoom("new")], characterRoom("a")],
    ]);
  });
});
