import { contextImageName, emailSchema, LOGIN_MAX_LENGTH } from "@magista/shared";

import { accountEmailController, type IEmailAssignment } from "@/core/controllers/accountEmail";
import { accountModels, toLoginKey } from "@/core/models/account";
import { characterModels } from "@/core/models/character";
import { imageAssets } from "@/core/controllers/mediaAsset";
import { generatePassword, hashPassword } from "@/core/services/auth";
import { fromRoll20Export, type IRoll20Character } from "@/core/services/roll20";

import { importerErrors } from "./importer.errors";
import type { IImporterController, IImporterControllerDeps } from "./importer.types";

function emailOf(login: string, emails: IEmailAssignment[] = []): string | undefined {
  return emails.find((entry) => toLoginKey(entry.login) === toLoginKey(login))?.email;
}

/**
 * Builds the Roll20 importer. The character goes to a player account (by default the login is the character
 * name; `login` picks another, like the player's own name), created with a generated password and its email from `emails`
 * when missing, with access to the imported character; a character with the same name already granted to that account is only
 * overwritten when force is set.
 */
export function createImporterController(deps: IImporterControllerDeps): IImporterController {
  const importCharacter: IImporterController["importCharacter"] = async (input) => {
    let parsed: IRoll20Character;
    try {
      parsed = fromRoll20Export(input.raw);
    } catch {
      return { error: importerErrors.invalidExport };
    }
    const login = input.login?.trim() || parsed.name;
    if (login.length > LOGIN_MAX_LENGTH) return { error: importerErrors.nameTooLong };
    try {
      const existing = await deps.accounts.findCredentialsByLogin(login);
      if (existing?.account.role === "GM") return { error: importerErrors.loginTaken };
      const current = existing
        ? await deps.characters.findByAccountAndName(existing.account.id, parsed.name)
        : null;
      if (current && !input.force) {
        return {
          message: "Personagem já existe",
          payload: {
            characterId: current.id,
            name: parsed.name,
            status: "skipped",
            password: null,
            mediaWarning: null,
            confirmationSent: null,
          },
        };
      }
      const password = existing ? null : deps.generatePassword();
      const email = existing ? null : emailSchema.safeParse(emailOf(login, input.emails));
      if (email && !email.success) return { error: importerErrors.emailRequired };
      const account = !email
        ? existing?.account
        : await deps.accounts.createAccount({
            login,
            email: email.data,
            passwordHash: await deps.hashPassword(password ?? ""),
            role: "PLAYER",
          });
      if (!account) return { error: importerErrors.emailTaken };
      const character = await deps.characters.upsertCharacter({
        id: current?.id,
        accountIds: [account.id],
        name: parsed.name,
        sheet: parsed.sheet,
        legacy: input.raw,
      });
      let mediaWarning: string | null = null;
      try {
        const images = [
          ["avatar", input.avatar],
          ["art", input.art],
        ] as const;
        for (const [kind, body] of images) {
          if (!body) continue;
          const stored = await deps.assets.ingest(body, {
            name: contextImageName(parsed.name, kind === "avatar" ? "avatar" : "arte"),
            folderId: null,
            linked: true,
          });
          if (!stored) {
            mediaWarning = importerErrors.mediaFailed;
            continue;
          }
          const { previousKey } = await deps.characters
            .setImageKey(character.id, kind, stored.key)
            .catch(async (error: unknown) => {
              await deps.assets.release(stored.key).catch(() => undefined);
              throw error;
            });
          if (previousKey && previousKey !== stored.key)
            await deps.assets.release(previousKey).catch(() => undefined);
        }
      } catch (error) {
        console.error("import media failed:", error);
        mediaWarning = importerErrors.mediaFailed;
      }
      const confirmationSent = email && (await deps.sendConfirmation(account, email.data));
      return {
        message: "Personagem importado",
        payload: {
          characterId: character.id,
          name: parsed.name,
          status: current ? "updated" : "created",
          password,
          mediaWarning,
          confirmationSent,
        },
      };
    } catch (error) {
      console.error("importCharacter failed:", error);
      return { error: importerErrors.unexpected };
    }
  };

  return { importCharacter };
}

export const importerController = createImporterController({
  accounts: accountModels,
  characters: characterModels,
  hashPassword,
  generatePassword,
  sendConfirmation: accountEmailController.sendConfirmation,
  assets: imageAssets,
});
