import { createEmptySheet, type ICharacter } from "@magista/shared";
import { describe, expect, it, vi } from "vitest";

import { SAVE_CONFLICT_ERROR } from "./flushSheet.constants";
import type { SheetSaveDeps, SheetSaveSnapshot } from "./flushSheet.types";
import { saveExclusively, saveWithReconcile } from "./flushSheet.utils";

const base: ICharacter = {
  id: "c1",
  name: "Zarkov",
  avatarUrl: null,
  artUrl: null,
  avatarThumbUrl: null,
  artThumbUrl: null,
  figureUrl: null,
  figureThumbUrl: null,
  tokenStyle: "portrait",
  showTokenName: true,
  sheet: createEmptySheet(),
  sheetVersion: 1,
  features: [],
  updatedAt: "v1",
};

function buildDeps(overrides: Partial<SheetSaveDeps> = {}) {
  const snapshot: SheetSaveSnapshot = { character: base, revision: 1, savedRevision: 0 };
  const deps: SheetSaveDeps = {
    read: () => snapshot,
    save: vi.fn().mockResolvedValue({ message: "ok", payload: { ...base, updatedAt: "v2" } }),
    fetchLatest: vi.fn().mockResolvedValue({ message: "ok", payload: base }),
    markSaving: vi.fn(),
    markSaved: vi.fn(),
    markFailed: vi.fn(),
    drop: vi.fn(),
    applyRemote: vi.fn((latest: ICharacter) => {
      snapshot.character = { ...snapshot.character!, updatedAt: latest.updatedAt };
    }),
    ...overrides,
  };
  return { deps, snapshot };
}

describe("saveWithReconcile", () => {
  it("does nothing when there is no pending revision", async () => {
    const { deps, snapshot } = buildDeps();
    snapshot.savedRevision = 1;
    await saveWithReconcile(deps);
    expect(deps.save).not.toHaveBeenCalled();
  });

  it("saves against the base version and records the new one", async () => {
    const { deps } = buildDeps();
    await saveWithReconcile(deps);
    expect(deps.save).toHaveBeenCalledWith("c1", base.sheet, "v1");
    expect(deps.markSaved).toHaveBeenCalledWith("c1", 1, "v2");
  });

  it("tells whether the pending draft reached the server", async () => {
    await expect(saveWithReconcile(buildDeps().deps)).resolves.toBe(true);
    const { deps: broken } = buildDeps({ save: vi.fn().mockResolvedValue({ error: "erro" }) });
    await expect(saveWithReconcile(broken)).resolves.toBe(false);
  });

  it("loads the sheet again when a newer version arrived before the answer of the save", async () => {
    const latest = { ...base, name: "Remoto", updatedAt: "v3" };
    const { deps, snapshot } = buildDeps({
      fetchLatest: vi.fn().mockResolvedValue({ message: "ok", payload: latest }),
    });
    deps.save = vi.fn(async () => {
      snapshot.character = { ...base, updatedAt: "v3" };
      return { message: "ok", payload: { ...base, updatedAt: "v2" } };
    });
    await expect(saveWithReconcile(deps)).resolves.toBe(true);
    expect(deps.applyRemote).toHaveBeenCalledExactlyOnceWith(latest);
  });

  it("reconciles a newer server version and retries once against it", async () => {
    const save = vi
      .fn()
      .mockResolvedValueOnce({ error: "conflito" })
      .mockResolvedValueOnce({ message: "ok", payload: { ...base, updatedAt: "v3" } });
    const fetchLatest = vi
      .fn()
      .mockResolvedValue({ message: "ok", payload: { ...base, updatedAt: "v2" } });
    const { deps } = buildDeps({ save, fetchLatest });
    await saveWithReconcile(deps);
    expect(deps.applyRemote).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenLastCalledWith("c1", base.sheet, "v2");
    expect(deps.markSaved).toHaveBeenCalledWith("c1", 1, "v3");
    expect(deps.markFailed).not.toHaveBeenCalled();
  });

  it("gives up with a conflict error when the version keeps changing", async () => {
    let version = 1;
    const save = vi.fn().mockResolvedValue({ error: "conflito" });
    const fetchLatest = vi.fn(async () => {
      version += 1;
      return { message: "ok", payload: { ...base, updatedAt: `v${version}` } };
    });
    const { deps } = buildDeps({ save, fetchLatest });
    await saveWithReconcile(deps);
    expect(save).toHaveBeenCalledTimes(2);
    expect(deps.markFailed).toHaveBeenCalledWith("c1", SAVE_CONFLICT_ERROR);
  });

  it.each([403, 404])("drops the draft of a sheet the account lost (%s)", async (status) => {
    const { deps } = buildDeps({
      save: vi.fn().mockResolvedValue({ error: "sem acesso", status }),
      fetchLatest: vi.fn().mockResolvedValue({ error: "sem acesso", status }),
    });
    await expect(saveWithReconcile(deps)).resolves.toBe(false);
    expect(deps.drop).toHaveBeenCalledExactlyOnceWith("c1", "sem acesso");
    expect(deps.markFailed).not.toHaveBeenCalled();
  });

  it("keeps the draft when the server is only unavailable", async () => {
    const failure = { error: "fora do ar", status: 503 };
    const { deps } = buildDeps({
      save: vi.fn().mockResolvedValue(failure),
      fetchLatest: vi.fn().mockResolvedValue(failure),
    });
    await saveWithReconcile(deps);
    expect(deps.drop).not.toHaveBeenCalled();
    expect(deps.markFailed).toHaveBeenCalledWith("c1", "fora do ar");
  });

  it("shows the server error when the failure is not a version conflict", async () => {
    const save = vi.fn().mockResolvedValue({ error: "Somente o Mestre altera classe." });
    const { deps } = buildDeps({ save });
    await saveWithReconcile(deps);
    expect(deps.applyRemote).not.toHaveBeenCalled();
    expect(deps.markFailed).toHaveBeenCalledWith("c1", "Somente o Mestre altera classe.");
  });
});

function deferred() {
  let resolve: () => void = () => undefined;
  let reject: (error: Error) => void = () => undefined;
  const promise = new Promise<void>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}

describe("saveExclusively", () => {
  it("runs saves of the same sheet one at a time and of other sheets in parallel", async () => {
    const order: string[] = [];
    const first = deferred();
    const second = deferred();
    const a1 = saveExclusively("a", async () => {
      order.push("a1:start");
      await first.promise;
      order.push("a1:end");
    });
    const a2 = saveExclusively("a", async () => {
      order.push("a2:start");
      await second.promise;
    });
    const b = saveExclusively("b", async () => void order.push("b"));
    await b;
    expect(order).toEqual(["a1:start", "b"]);
    first.resolve();
    await a1;
    await Promise.resolve();
    expect(order).toEqual(["a1:start", "b", "a1:end", "a2:start"]);
    second.resolve();
    await a2;
  });

  it("keeps going after a failed save", async () => {
    const failing = deferred();
    const broken = saveExclusively("c", () => failing.promise);
    const next = saveExclusively("c", async () => undefined);
    failing.reject(new Error("falhou"));
    await expect(broken).rejects.toThrow("falhou");
    await expect(next).resolves.toBeUndefined();
  });
});
