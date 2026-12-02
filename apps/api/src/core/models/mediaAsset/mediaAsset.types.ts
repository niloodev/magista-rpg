import type { IImageUsage, ILibraryImage, ImageUsageKind } from "@magista/shared";

/** A stored image shared by every scene, sheet or token that uses the same bytes. */
export interface IMediaAsset {
  id: string;
  hash: string;
  key: string;
  thumbKey: string | null;
  displayKey: string | null;
  width: number;
  height: number;
  bytes: number;
  contentType: string;
}

/** Where a new asset lands in the image library. */
export interface IMediaAssetPlacement {
  name: string;
  folderId: string | null;
  /** Something links it right away (a sheet, scene or token upload); false for a plain library upload. */
  linked: boolean;
}

export interface LibraryImageRow {
  id: string;
  name: string;
  folderId: string | null;
  position: number;
  key: string;
  displayKey: string | null;
  width: number;
  height: number;
  bytes: number;
  contentType: string;
  createdAt: Date;
  usageCount: number | bigint;
}

export interface ImageUsageRow {
  kind: ImageUsageKind;
  owner: string | null;
  scene: string | null;
}

export interface IMediaAssetModels {
  findByKey: (key: string) => Promise<IMediaAsset | null>;
  findById: (id: string) => Promise<IMediaAsset | null>;
  /** The asset, marked as just linked (so the library cannot delete it while it is being pointed to). */
  link: (id: string) => Promise<IMediaAsset | null>;
  /**
   * Creates the row at the top of its library folder; returns null when another upload of the same bytes won
   * the race.
   */
  create: (asset: IMediaAsset, placement: IMediaAssetPlacement) => Promise<IMediaAsset | null>;
  /** How many scenes, sheets and tokens point to this key. */
  countReferences: (key: string) => Promise<number>;
  /** The asset of these bytes (marked as just linked). */
  linkByHash: (hash: string) => Promise<IMediaAsset | null>;
  /** Every image of the library with its use count, in folder order. */
  listLibrary: () => Promise<ILibraryImage[]>;
  /** One image of the library with its use count, or null. */
  findImage: (id: string) => Promise<ILibraryImage | null>;
  rename: (id: string, name: string) => Promise<boolean>;
  /** The sheets, scenes and tokens that use the key (at most a few dozen). */
  listUsages: (key: string) => Promise<IImageUsage[]>;
  /**
   * Deletes the row in one statement only when nothing points to it and nothing linked it in the last seconds;
   * true when it was deleted.
   */
  removeUnused: (id: string, key: string) => Promise<boolean>;
  /** Assets larger than `minSide` still without a display version (stored before those existed). */
  listMissingDisplay: (minSide: number) => Promise<IMediaAsset[]>;
  setDisplayKey: (id: string, key: string) => Promise<void>;
  /** Image keys still stored outside the assets (written before they existed), each listed once. */
  listLegacyKeys: () => Promise<string[]>;
  /** Points every scene, sheet and token using `from` to `to`. */
  replaceKey: (from: string, to: string) => Promise<void>;
}
