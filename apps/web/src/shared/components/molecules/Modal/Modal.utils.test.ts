import { describe, expect, it } from "vitest";

import { closeRequest } from "./Modal.utils";

describe("closeRequest", () => {
  it("closes a modal with nothing to lose", () => {
    expect(closeRequest({ locked: false, keepsDraft: false, edited: true })).toBe("close");
    expect(closeRequest({ locked: false, keepsDraft: true, edited: false })).toBe("close");
  });

  it("asks before throwing a draft away", () => {
    expect(closeRequest({ locked: false, keepsDraft: true, edited: true })).toBe("ask");
  });

  it("stays while locked, whatever was edited", () => {
    expect(closeRequest({ locked: true, keepsDraft: true, edited: true })).toBe("ignore");
    expect(closeRequest({ locked: true, keepsDraft: false, edited: false })).toBe("ignore");
  });
});
