import { describe, expect, it } from "vitest";

import { parseEmailList } from "./cli.utils";

describe("email list", () => {
  it("splits on the last separator, skipping blank lines and comments", () => {
    expect(
      parseEmailList(
        "\uFEFF# jogadores\r\nHeylel, de Lux, ana@mesa.com\r\n\r\nTalis;bia@mesa.com\n",
      ),
    ).toEqual([
      { login: "Heylel, de Lux", email: "ana@mesa.com" },
      { login: "Talis", email: "bia@mesa.com" },
    ]);
  });

  it("points to the malformed line", () => {
    expect(() => parseEmailList("Talis,bia@mesa.com\nZarkov")).toThrow("Linha 2");
    expect(() => parseEmailList(",bia@mesa.com")).toThrow("Linha 1");
  });
});
