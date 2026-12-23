import { beforeEach, describe, expect, it, vi } from "vitest";

import { fetchLibrary } from "@/modules/library/services/fetchLibrary";
import { createAppStore } from "@/modules/shell/store/appSlice/appSlice";

import { loadLibrary } from "./loadLibrary";

vi.mock("@/modules/library/services/fetchLibrary", () => ({ fetchLibrary: vi.fn() }));

const answers: ((name: string) => void)[] = [];

beforeEach(() => {
  answers.length = 0;
  vi.mocked(fetchLibrary).mockImplementation(
    () =>
      new Promise((resolve) => {
        answers.push((name) =>
          resolve({
            message: "",
            payload: { characters: [{ id: name, name }], folders: [], accounts: [] },
          } as never),
        );
      }),
  );
});

function signedIn(accountId: string) {
  return { account: { id: accountId, login: accountId, role: "PLAYER" } } as never;
}

describe("loadLibrary", () => {
  it("ignores an older answer that arrives last, whoever asked for it", async () => {
    const store = createAppStore();
    store.getState().setSession(signedIn("ana"));
    const older = loadLibrary(store);
    const newer = loadLibrary(store);
    answers[1]?.("nova");
    await newer;
    answers[0]?.("velha");
    await older;
    expect(store.getState().library.characters.map((entry) => entry.name)).toEqual(["nova"]);
  });

  it("ignores the answer of an account that left", async () => {
    const store = createAppStore();
    store.getState().setSession(signedIn("ana"));
    const load = loadLibrary(store);
    store.getState().setSession(signedIn("bruno"));
    answers[0]?.("de-ana");
    await load;
    expect(store.getState().library.characters).toEqual([]);
  });
});
