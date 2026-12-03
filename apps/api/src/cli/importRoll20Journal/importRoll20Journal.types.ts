/** A handout of the export: its folder, order, name and who saw it in Roll20. */
export interface IRoll20Handout {
  dir: string;
  index: number;
  name: string;
  /** Every player (`all`) or the Roll20 player ids. */
  audience: "all" | string[];
}

/** A folder of the export (Roll20 journal folder) with what it holds, in Roll20 order. */
export interface IRoll20JournalFolder {
  dir: string;
  index: number;
  name: string;
  handouts: IRoll20Handout[];
  folders: IRoll20JournalFolder[];
}

export interface IRoll20JournalOptions {
  root: string;
  /** Roll20 player id → account login. */
  players: Map<string, string>;
  imageFolder: string;
  force: boolean;
}

/** Access of an imported document, and the Roll20 players no account matched. */
export interface IHandoutAccess {
  all: boolean;
  logins: string[];
  unmapped: string[];
}
