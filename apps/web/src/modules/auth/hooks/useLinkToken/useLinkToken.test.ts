import { describe, expect, it } from "vitest";

import { readLinkToken } from "./useLinkToken.utils";

describe("readLinkToken", () => {
  it("reads only a well-formed token from the fragment", () => {
    const token = "aB3_-".repeat(8) + "xyz";
    expect(readLinkToken(`#token=${token}`)).toBe(token);
    expect(readLinkToken("#token=curto")).toBe("");
    expect(readLinkToken(`#outro=${token}`)).toBe("");
    expect(readLinkToken("")).toBe("");
  });
});
