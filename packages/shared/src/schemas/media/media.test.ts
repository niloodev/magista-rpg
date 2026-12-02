import { describe, expect, it } from "vitest";

import { contextImageName, imageFitsUse, imageNameFromFile, imageUseIssue } from "./media.utils";

describe("image use limits", () => {
  it("accepts an image within the limits of each use", () => {
    expect(imageFitsUse({ width: 4096, height: 2048 }, "token")).toBe(true);
    expect(imageFitsUse({ width: 8192, height: 8192 }, "avatar")).toBe(true);
    expect(imageFitsUse({ width: 16_384, height: 3000 }, "map")).toBe(true);
  });

  it("refuses sides and pixel counts beyond the use, saying why", () => {
    expect(imageUseIssue({ width: 4097, height: 10 }, "token")).toMatch(/token/);
    expect(imageFitsUse({ width: 9000, height: 10 }, "art")).toBe(false);
    expect(imageUseIssue({ width: 10_000, height: 10_000 }, "map")).toMatch(/megapixels/);
  });
});

describe("image names", () => {
  it("uses the file name without extension or underscores", () => {
    expect(imageNameFromFile("C:\\mapas\\cripta_do_rei.final.webp")).toBe("cripta do rei.final");
    expect(imageNameFromFile("  .png")).toBe("Imagem");
    expect(imageNameFromFile(undefined)).toBe("Imagem");
    expect(imageNameFromFile(`${"a".repeat(120)}.png`)).toHaveLength(80);
  });

  it("names images of sheets, scenes and tokens by their owner", () => {
    expect(contextImageName("Talis", "avatar")).toBe("Talis · avatar");
    expect(contextImageName(" ", "mapa")).toBe("Imagem · mapa");
  });
});
