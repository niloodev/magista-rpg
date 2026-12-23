import { describe, expect, it } from "vitest";

import { resourceText } from "./QuickResource.utils";

describe("resourceText", () => {
  it("shows current over maximum, with a dash for what is not set", () => {
    expect(resourceText({ current: 0, max: 30 })).toBe("0/30");
    expect(resourceText({ current: null, max: null })).toBe("-/-");
  });
});
