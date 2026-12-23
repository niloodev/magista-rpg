import { createElement, isValidElement } from "react";
import { describe, expect, it } from "vitest";

import { describeField } from "./FormField.utils";

const describedBy = (field: unknown) =>
  isValidElement<{ "aria-describedby"?: string }>(field) ? field.props["aria-describedby"] : null;

describe("describeField", () => {
  it("points the field to its note", () => {
    const input = createElement("input", { id: "name" });
    expect(describedBy(describeField(input, "name", "name-error"))).toBe("name-error");
  });

  it("leaves alone what is not the field, has no note or already has a description", () => {
    const other = createElement("div", { id: "wrapper" });
    const own = createElement("input", { id: "name", "aria-describedby": "mine" });
    const input = createElement("input", { id: "name" });
    expect(describeField(other, "name", "name-hint")).toBe(other);
    expect(describeField(own, "name", "name-hint")).toBe(own);
    expect(describeField(input, "name", null)).toBe(input);
  });
});
