export const USAGE =
  'Uso: npm run import:roll20-journal -- <pasta do journal> [--player "<id do Roll20>=<login>"]... [--image-folder "Jornal"] [--force]';

/** Image library folder that receives the handout images. */
export const DEFAULT_IMAGE_FOLDER = "Jornal";

/** Roll20 marker of a handout shown in every player's journal. */
export const ROLL20_ALL_PLAYERS = "all";

/** Each handout folder of the export holds this file and the image beside it. */
export const HANDOUT_FILE = "handout.json";

export const HANDOUT_IMAGE_BASE = "avatar";

/** Deepest folder nesting read from the export (a folder of folders of handouts). */
export const MAX_DEPTH = 4;

/** The GM the command acts as (it runs on the server, with database access). */
export const CLI_VIEWER = { accountId: "cli", role: "GM" as const };
