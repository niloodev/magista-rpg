import { journalErrors, type JournalError } from "@/core/controllers/journal";

export const JOURNAL_ERROR_STATUS: Record<JournalError, number> = {
  [journalErrors.gmOnly]: 403,
  [journalErrors.documentNotFound]: 404,
  [journalErrors.folderNotFound]: 404,
  [journalErrors.invalidName]: 400,
  [journalErrors.invalidFolderName]: 400,
  [journalErrors.invalidDocument]: 400,
  [journalErrors.invalidAccess]: 400,
  [journalErrors.invalidReveal]: 400,
  [journalErrors.invalidMove]: 400,
  [journalErrors.invalidFolderMove]: 400,
  [journalErrors.imageNotFound]: 404,
  [journalErrors.imageTooBig]: 400,
  [journalErrors.unexpected]: 500,
};
