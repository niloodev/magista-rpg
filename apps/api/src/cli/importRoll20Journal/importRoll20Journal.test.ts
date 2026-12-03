import { describe, expect, it } from "vitest";

import {
  accessOf,
  parseHandout,
  parseJournalArgs,
  splitDirName,
} from "./importRoll20Journal.utils";

const resolvePath = (...parts: string[]) => parts.join("/");

describe("importRoll20Journal utils", () => {
  it("splits the order and name of an export folder", () => {
    expect(splitDirName("012 - Carta de Amor - Parte 2")).toEqual({
      index: 12,
      name: "Carta de Amor - Parte 2",
    });
    expect(splitDirName("Solta").index).toBe(Number.MAX_SAFE_INTEGER);
  });

  it("reads a handout and who saw it", () => {
    expect(
      parseHandout("003 - Carta", { name: "Carta para Marcados", inplayerjournals: ["all"] }),
    ).toEqual({ dir: "003 - Carta", index: 3, name: "Carta para Marcados", audience: "all" });
    expect(
      parseHandout("004 - Mapa", { name: "", inplayerjournals: ["-a", "", "-b"] })?.audience,
    ).toEqual(["-a", "-b"]);
    expect(parseHandout("005 - X", { name: "x".repeat(200) })?.name).toHaveLength(80);
    expect(parseHandout("006 - Y", null)).toBeNull();
  });

  it("maps Roll20 players to accounts and reports the ones without a mapping", () => {
    const players = new Map([["-a", "Ruby"]]);
    expect(accessOf("all", players)).toEqual({ all: true, logins: [], unmapped: [] });
    expect(accessOf(["-a", "-b"], players)).toEqual({
      all: false,
      logins: ["Ruby"],
      unmapped: ["-b"],
    });
  });

  it("reads the command line", () => {
    const options = parseJournalArgs(
      ["--player", "-a=Ruby", "pasta", "--player", "-b = Vini", "--force"],
      "/raiz",
      resolvePath,
    );
    expect(options.root).toBe("/raiz/pasta");
    expect([...options.players]).toEqual([
      ["-a", "Ruby"],
      ["-b", "Vini"],
    ]);
    expect(options.force).toBe(true);
    expect(options.imageFolder).toBe("Jornal");
    expect(() => parseJournalArgs(["--player", "semigual", "pasta"], "/", resolvePath)).toThrow();
    expect(() => parseJournalArgs([], "/", resolvePath)).toThrow();
  });
});
