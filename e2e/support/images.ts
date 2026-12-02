import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { crc32, deflateSync } from "node:zlib";

import { expect, type APIRequestContext, type Locator } from "@playwright/test";

import { payloadOf } from "./api";

export interface LibraryImage {
  id: string;
  name: string;
  folderId: string | null;
  url: string;
  usageCount: number;
}

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

/**
 * A small opaque PNG of a random color: new bytes every call, so the library never takes it for an image it
 * already has.
 */
export function uniquePng(side = 48): Buffer {
  const [r, g, b] = [0, 0, 0].map(() => Math.floor(Math.random() * 256));
  const row = Buffer.alloc(1 + side * 3);
  for (let x = 0; x < side; x += 1) row.set([r ?? 0, g ?? 0, b ?? 0], 1 + x * 3);
  const raw = Buffer.concat(Array.from({ length: side }, () => row));
  const header = Buffer.alloc(13);
  header.writeUInt32BE(side, 0);
  header.writeUInt32BE(side, 4);
  header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/**
 * Sends a new image straight to the library (GM API) under a file name.
 */
export async function uploadImage(gm: APIRequestContext, fileName: string): Promise<LibraryImage> {
  const result = await payloadOf<{ image: LibraryImage }>(
    await gm.put("/images", {
      multipart: { file: { name: fileName, mimeType: "image/png", buffer: uniquePng() } },
    }),
  );
  return result.image;
}

/**
 * Deletes the library images and folders whose names start with a prefix (images in use are skipped).
 */
export async function cleanImages(gm: APIRequestContext, prefix: string): Promise<void> {
  const library = await payloadOf<{
    images: LibraryImage[];
    folders: { id: string; name: string }[];
  }>(await gm.get("/images"));
  for (const image of library.images.filter((item) => item.name.startsWith(prefix)))
    await gm.delete(`/images/${image.id}`);
  for (const folder of library.folders.filter((item) => item.name.startsWith(prefix)))
    await gm.delete(`/images/folders/${folder.id}`);
}

/**
 * Drops a file from the computer on an image field (the field sends it to the library and chooses it) and
 * waits for the field to show the new image.
 */
export async function dropImageFile(field: Locator, file: string): Promise<void> {
  const preview = field.locator("img").first();
  const before = (await preview.count()) > 0 ? await preview.getAttribute("src") : null;
  const data = await field.page().evaluateHandle(
    ({ b64, name }) => {
      const bytes = Uint8Array.from(atob(b64), (char) => char.charCodeAt(0));
      const transfer = new DataTransfer();
      transfer.items.add(new File([bytes], name, { type: "image/png" }));
      return transfer;
    },
    { b64: readFileSync(file).toString("base64"), name: basename(file) },
  );
  await field.dispatchEvent("dragenter", { dataTransfer: data });
  await field.dispatchEvent("dragover", { dataTransfer: data });
  await field.dispatchEvent("drop", { dataTransfer: data });
  await expect(field.getByRole("status")).toHaveCount(0);
  await expect
    .poll(async () => ((await preview.count()) > 0 ? await preview.getAttribute("src") : null))
    .not.toBe(before);
}

/**
 * The library image field of a form, by its label.
 */
export function imageField(scope: Locator, label: string): Locator {
  return scope.getByRole("group", { name: label, exact: true });
}
