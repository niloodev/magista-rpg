import type { ControllerResult, IAccount } from "@magista/shared";

import type { IEmailAssignment } from "@/core/controllers/accountEmail";
import type { IAccountModels } from "@/core/models/account";
import type { IImageAssets } from "@/core/controllers/mediaAsset";
import type { ICharacterModels } from "@/core/models/character";

import type { ImporterError } from "./importer.errors";

export interface IImportCharacterInput {
  raw: unknown;
  /** Face token (Roll20 "token"), shown in small portraits. */
  avatar: Buffer | null;
  /** Full-body artwork (Roll20 "avatar"). */
  art: Buffer | null;
  force: boolean;
  /** Login of the player account that owns the character (created if missing); defaults to the character name. */
  login?: string;
  /** Emails by login, for the accounts that have to be created. */
  emails?: IEmailAssignment[];
}

export interface IImportCharacterPayload {
  characterId: string | null;
  name: string;
  status: "created" | "updated" | "skipped";
  password: string | null;
  mediaWarning: string | null;
  /** Whether the new account got its confirmation email (null when no account was created). */
  confirmationSent: boolean | null;
}

export interface IImporterControllerDeps {
  accounts: Pick<IAccountModels, "findCredentialsByLogin" | "createAccount">;
  characters: Pick<ICharacterModels, "upsertCharacter" | "findByAccountAndName" | "setImageKey">;
  hashPassword: (password: string) => Promise<string>;
  generatePassword: () => string;
  sendConfirmation: (account: IAccount, email: string) => Promise<boolean>;
  assets: Pick<IImageAssets, "ingest" | "release">;
}

export interface IImporterController {
  importCharacter: (
    input: IImportCharacterInput,
  ) => Promise<ControllerResult<IImportCharacterPayload, ImporterError>>;
}
