import { describe, expect, it } from "vitest";

import { disposableDatabaseName } from "./database.utils";

describe("disposableDatabaseName", () => {
  it("accepts only a local database named for tests", () => {
    expect(disposableDatabaseName("postgresql://u:p@127.0.0.1:5434/magista_test")).toBe(
      "magista_test",
    );
    for (const url of [
      "postgresql://u:p@127.0.0.1:5434/magista",
      "postgresql://u:p@db:5432/magista_test",
      'postgresql://u:p@localhost:5434/a"b_test',
    ])
      expect(() => disposableDatabaseName(url)).toThrow();
  });
});
