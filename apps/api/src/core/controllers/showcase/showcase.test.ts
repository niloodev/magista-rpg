import type { ILibraryImage } from "@magista/shared";
import { describe, expect, it, vi } from "vitest";

import { createShowcaseController } from "./showcase";
import { showcaseErrors } from "./showcase.errors";

const GM = { accountId: "gm", role: "GM" as const };
const PLAYER = { accountId: "p1", role: "PLAYER" as const };
const ASSET = "6f1c0b2e-8a43-4c4e-9b8d-2f3a1c5d7e90";
const ALICE = "0b6d1d4e-1f6c-4b8a-9b3a-1c2d3e4f5a6b";
const BOB = "1c7e2e5f-2a7d-4c9b-8c4b-2d3e4f5a6b7c";

const IMAGE: ILibraryImage = {
  id: ASSET,
  name: "segredo_final",
  folderId: null,
  position: 0,
  url: `/media/media/${ASSET}/full.webp`,
  thumbUrl: `/media/media/${ASSET}/thumb.webp`,
  displayUrl: null,
  width: 800,
  height: 600,
  bytes: 10,
  contentType: "image/webp",
  createdAt: "2026-12-01T00:00:00.000Z",
  usageCount: 0,
};

function build() {
  let next = 0;
  const ids = ["a1b2c3d4-0000-4000-8000-000000000001", "a1b2c3d4-0000-4000-8000-000000000002"];
  return createShowcaseController({
    images: { findImage: vi.fn(async (id: string) => (id === ASSET ? IMAGE : null)) },
    accounts: {
      countPlayersByIds: vi.fn(
        async (list: string[]) => list.filter((id) => [ALICE, BOB].includes(id)).length,
      ),
    },
    createId: () => ids[next++] ?? "x",
    now: () => new Date("2026-12-01T12:00:00.000Z"),
  });
}

describe("showcase", () => {
  it("is only for the GM", async () => {
    const controller = build();
    expect(await controller.show(PLAYER, { assetId: ASSET })).toEqual({
      error: showcaseErrors.gmOnly,
    });
    expect(controller.current(PLAYER)).toBeNull();
  });

  it("shows an image to the whole table with a feed card that does not leak the file name", async () => {
    const controller = build();
    const result = await controller.show(GM, { assetId: ASSET });
    expect(result).toMatchObject({
      payload: {
        accountIds: null,
        showcase: { audience: "table", imageUrl: IMAGE.url, title: "" },
        card: { kind: "showcase", title: "Imagem do Mestre", image: { url: IMAGE.url } },
        replaced: null,
      },
    });
    expect(controller.current(GM)).toMatchObject({ assetId: ASSET });
    expect(controller.isShowing(ASSET)).toBe(true);
  });

  it("shows to chosen players only, refusing unknown accounts", async () => {
    const controller = build();
    expect(
      await controller.show(GM, {
        assetId: ASSET,
        accountIds: [ALICE, "9e9e9e9e-0000-4000-8000-000000000000"],
      }),
    ).toEqual({ error: showcaseErrors.accountNotFound });
    const result = await controller.show(GM, {
      assetId: ASSET,
      title: "Pista",
      accountIds: [ALICE, ALICE],
    });
    expect(result).toMatchObject({
      payload: {
        accountIds: [ALICE],
        showcase: { audience: "some" },
        card: { restricted: true, title: "Pista" },
      },
    });
  });

  it("replaces the image being shown and stops it for everyone", async () => {
    const controller = build();
    await controller.show(GM, { assetId: ASSET, accountIds: [BOB] });
    const second = await controller.show(GM, { assetId: ASSET });
    expect(second).toMatchObject({ payload: { replaced: { accountIds: [BOB] } } });
    expect(await controller.stop(GM, { id: "a1b2c3d4-0000-4000-8000-000000000001" })).toEqual({
      error: showcaseErrors.notActive,
    });
    expect(await controller.stop(GM, { id: "a1b2c3d4-0000-4000-8000-000000000002" })).toMatchObject(
      {
        payload: { accountIds: null },
      },
    );
    expect(controller.current(GM)).toBeNull();
  });

  it("refuses unknown images", async () => {
    const controller = build();
    expect(await controller.show(GM, { assetId: ALICE })).toEqual({
      error: showcaseErrors.imageNotFound,
    });
  });
});
