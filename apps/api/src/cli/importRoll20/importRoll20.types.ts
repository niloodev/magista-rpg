/** The command line of the Roll20 importer. */
export interface IImportArgs {
  folder: string;
  force: boolean;
  only: string[];
  account: string | null;
  /** File with one "login,email" line per account that may be created. */
  emailsFile: string | null;
}
