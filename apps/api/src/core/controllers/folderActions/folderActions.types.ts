import type { ControllerResult, IFolder } from "@magista/shared";
import type { z } from "zod";

import type { IFolderTreeModels } from "@/core/models/folderTree";

import type { IViewer } from "../controllers.types";

/** The messages each library uses for the same refusals. */
export interface IFolderActionErrors<E extends string> {
  gmOnly: E;
  folderNotFound: E;
  invalidName: E;
  invalidMove: E;
  invalidFolderMove: E;
}

export interface IFolderMoveInput {
  kind: string;
  id: string;
  parentId: string | null;
  index: number;
}

export interface IFolderActionsConfig<E extends string> {
  folders: IFolderTreeModels;
  errors: IFolderActionErrors<E>;
  moveSchema: z.ZodType<IFolderMoveInput>;
  /** Moves what is not a folder; the error when it does not exist, null when it moved. */
  moveLeaf: (id: string, parentId: string | null, index: number) => Promise<E | null>;
  failed: (action: string, error: unknown) => { error: E };
}

type Result<T, E extends string> = Promise<ControllerResult<T, E>>;

export interface IFolderActions<E extends string> {
  createFolder: (viewer: IViewer, input: unknown) => Result<IFolder, E>;
  renameFolder: (viewer: IViewer, id: string, input: unknown) => Result<IFolder, E>;
  deleteFolder: (viewer: IViewer, id: string) => Result<{ id: string }, E>;
  moveItem: (viewer: IViewer, input: unknown) => Result<null, E>;
}
