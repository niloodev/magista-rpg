import type {
  ControllerResult,
  IFolder,
  IJournalDocument,
  IJournalLibrary,
  IJournalRevealed,
  IRollResult,
} from "@magista/shared";

import type { IImageAssets } from "@/core/controllers/mediaAsset";
import type { IAccountModels } from "@/core/models/account";
import type { IJournalDocumentModels } from "@/core/models/journalDocument";
import type { IJournalFolderModels } from "@/core/models/journalFolder";

import type { IViewer } from "../controllers.types";
import type { JournalError } from "./journal.errors";

export interface IJournalControllerDeps {
  documents: IJournalDocumentModels;
  folders: IJournalFolderModels;
  accounts: Pick<IAccountModels, "countPlayersByIds">;
  assets: Pick<IImageAssets, "link" | "release">;
  createId: () => string;
  now: () => Date;
}

/** Accounts that must refetch the journal after a change (the GM always does); `all`: every player. */
export interface IJournalChange {
  all: boolean;
  accountIds: string[];
  /** Documents whose content, image or access changed. */
  documentIds: string[];
  /** Whether the tree (names, images, places, access or folders) changed. */
  tree: boolean;
}

/** Result of a change: what the route answers plus who must hear about it. */
export interface IJournalMutation<T> {
  value: T;
  change: IJournalChange;
}

export interface IJournalReveal {
  revealed: IJournalRevealed;
  /** Players it was revealed to; null: the whole table. */
  accountIds: string[] | null;
  card: IRollResult;
  change: IJournalChange;
}

type Result<T> = Promise<ControllerResult<T, JournalError>>;

export interface IJournalController {
  /** The GM gets everything; a player only the documents they see and the folders that hold them. */
  list: (viewer: IViewer) => Result<IJournalLibrary>;
  get: (viewer: IViewer, id: string) => Result<IJournalDocument>;
  create: (viewer: IViewer, input: unknown) => Result<IJournalMutation<IJournalDocument>>;
  update: (
    viewer: IViewer,
    id: string,
    input: unknown,
  ) => Result<IJournalMutation<IJournalDocument>>;
  setImageFromAsset: (
    viewer: IViewer,
    id: string,
    input: unknown,
  ) => Result<IJournalMutation<IJournalDocument>>;
  removeImage: (viewer: IViewer, id: string) => Result<IJournalMutation<IJournalDocument>>;
  setAccess: (
    viewer: IViewer,
    id: string,
    input: unknown,
  ) => Result<IJournalMutation<IJournalDocument>>;
  remove: (viewer: IViewer, id: string) => Result<IJournalMutation<{ id: string }>>;
  move: (viewer: IViewer, input: unknown) => Result<IJournalMutation<null>>;
  createFolder: (viewer: IViewer, input: unknown) => Result<IJournalMutation<IFolder>>;
  renameFolder: (viewer: IViewer, id: string, input: unknown) => Result<IJournalMutation<IFolder>>;
  deleteFolder: (viewer: IViewer, id: string) => Result<IJournalMutation<{ id: string }>>;
  /** Reveals a document to the table or to some players, granting them access first. */
  reveal: (viewer: IViewer, input: unknown) => Result<IJournalReveal>;
}
