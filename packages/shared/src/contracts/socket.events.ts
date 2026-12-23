import type { ICharacterFeaturesEvent } from "../game/features/features.types";
import type {
  IMarkedAnswerInput,
  IMarkedCancelInput,
  IMarkedProposal,
  IMarkedProposeInput,
  IMarkedResolution,
  IMarkedShare,
  IMarkedStopInput,
} from "../game/marked/marked.types";
import type {
  IPingRequest,
  IRollPending,
  IRollRequest,
  IRollResult,
} from "../game/rolls/rolls.types";
import type { AccountRole } from "../schemas/account";
import type { ICharacterSheet } from "../schemas/character";
import type {
  IJournalChangedEvent,
  IJournalRevealed,
  IJournalRevealRequest,
} from "../schemas/journal";
import type {
  IShowcase,
  IShowcaseClosed,
  IShowcaseRequest,
  IShowcaseStop,
} from "../schemas/showcase";
import type {
  IApplyArenaChangeInput,
  IArenaChangeResult,
  IArenaCharacterStatusEvent,
  IArenaEffectEvent,
  IArenaStatusEvent,
  IArenaSceneEvent,
  IArenaToken,
  IArenaTokenRemovedEvent,
  IArenaMoveResult,
  IArenaTurnCommand,
  IArenaTurnOrder,
  IArenaTurnPendingEvent,
  IMoveArenaTokensInput,
  IArenaWorldFogEvent,
  IMoveWorldPartyInput,
  IPaintWorldFogInput,
  IWorldPoint,
} from "../schemas/arena";
import type { ICharacter, ICharacterImages } from "../schemas/character";
import type { ControllerResult } from "./envelope";

export const TABLE_ROOM = "table:main";

/** How often a client measures its round trip to the server (`presence:ping`). */
export const LATENCY_PING_INTERVAL_MS = 5000;

/** Pings closer than this on the same socket are not answered. */
export const LATENCY_PING_MIN_GAP_MS = 1000;

export const GM_ROOM = "table:gm";

export const CLIENT_ID_HEADER = "x-magista-client";

export const ROLL_HISTORY_LIMIT = 50;

export interface IPresenceMember {
  accountId: string;
  login: string;
  role: AccountRole;
}

export interface ICharacterUpdatedEvent {
  character: ICharacter;
  origin: string | null;
}

/** Damage or healing on a sheet: only what changed, with the version it applies to and the one it becomes. */
export interface ICharacterResourcesEvent {
  id: string;
  resources: ICharacterSheet["resources"];
  previousUpdatedAt: string;
  updatedAt: string;
}

export interface ServerToClientEvents {
  "presence:update": (members: IPresenceMember[]) => void;
  "character:updated": (event: ICharacterUpdatedEvent) => void;
  /** Health and sanity changed from the Arena (the rest of the sheet is the same). */
  "character:resources": (event: ICharacterResourcesEvent) => void;
  "roll:pending": (pending: IRollPending) => void;
  "roll:result": (result: IRollResult) => void;
  "roll:history": (results: IRollResult[]) => void;
  "library:changed": () => void;
  /** The image library changed (an upload, a move, a rename...): the GM tabs fetch it again. */
  "images:changed": () => void;
  "character:images": (images: ICharacterImages) => void;
  "character:features": (event: ICharacterFeaturesEvent) => void;
  "marked:proposal": (proposal: IMarkedProposal) => void;
  "marked:resolved": (resolution: IMarkedResolution) => void;
  "marked:share": (share: IMarkedShare | null) => void;
  "arena:scene": (event: IArenaSceneEvent) => void;
  "arena:token": (token: IArenaToken) => void;
  "arena:token-removed": (event: IArenaTokenRemovedEvent) => void;
  /** Several tokens changed at once (a group move or a batch edit), sent as one event. */
  "arena:tokens": (tokens: IArenaToken[]) => void;
  /** Several tokens removed at once (or hidden from the players), sent as one event. */
  "arena:tokens-removed": (events: IArenaTokenRemovedEvent[]) => void;
  /** Token statuses for the viewers allowed to see them (`status` null hides it). */
  "arena:status": (event: IArenaStatusEvent) => void;
  /** New status of a character for the accounts that see it only through a token permission. */
  "arena:character-status": (event: IArenaCharacterStatusEvent) => void;
  /** Damage or healing applied to tokens, for the animation. */
  "arena:effect": (event: IArenaEffectEvent) => void;
  /** New turn order of a scene (without the tokens the receivers cannot see). */
  "arena:turns": (order: IArenaTurnOrder) => void;
  /** Initiatives being rolled (their lines in the turn order spin until the values show). */
  "arena:turn-pending": (event: IArenaTurnPendingEvent) => void;
  /** New position of the party token on the world map. */
  "arena:world-party": (party: IWorldPoint) => void;
  /** The world map fog after a change (the whole mask, so a lost event fixes itself on the next one). */
  "arena:world-fog": (event: IArenaWorldFogEvent) => void;
  /** The GM shows an image in a full screen viewer (each one closes their own). */
  "showcase:open": (showcase: IShowcase) => void;
  /** The GM stopped showing an image: the viewers close it. */
  "showcase:close": (event: IShowcaseClosed) => void;
  /** Showcase being shown right now (GM only, also sent on connect); null when none. */
  "showcase:active": (showcase: IShowcase | null) => void;
  /** The GM revealed a journal document to this account: it opens in the spotlight. */
  "journal:open": (revealed: IJournalRevealed) => void;
  /** The journal changed for this account (a document, its access or a folder): fetch what is shown again. */
  "journal:changed": (event: IJournalChangedEvent) => void;
}

export interface ClientToServerEvents {
  "presence:ping": (ack: () => void) => void;
  "roll:request": (
    request: IRollRequest,
    ack: (result: ControllerResult<IRollResult>) => void,
  ) => void;
  "sheet:ping": (
    request: IPingRequest,
    ack: (result: ControllerResult<IRollResult>) => void,
  ) => void;
  "marked:propose": (
    request: IMarkedProposeInput,
    ack: (result: ControllerResult<IMarkedProposal>) => void,
  ) => void;
  "marked:answer": (
    request: IMarkedAnswerInput,
    ack: (result: ControllerResult<IMarkedProposal>) => void,
  ) => void;
  "marked:cancel": (
    request: IMarkedCancelInput,
    ack: (result: ControllerResult<null>) => void,
  ) => void;
  "marked:stop": (request: IMarkedStopInput, ack: (result: ControllerResult<null>) => void) => void;
  "arena:move": (
    request: IMoveArenaTokensInput,
    ack: (result: ControllerResult<IArenaMoveResult>) => void,
  ) => void;
  "arena:apply": (
    request: IApplyArenaChangeInput,
    ack: (result: ControllerResult<IArenaChangeResult>) => void,
  ) => void;
  "arena:turn": (
    request: IArenaTurnCommand,
    ack: (result: ControllerResult<IArenaTurnOrder>) => void,
  ) => void;
  "arena:world-move": (
    request: IMoveWorldPartyInput,
    ack: (result: ControllerResult<IWorldPoint>) => void,
  ) => void;
  "arena:world-paint": (
    request: IPaintWorldFogInput,
    ack: (result: ControllerResult<IArenaWorldFogEvent>) => void,
  ) => void;
  "showcase:show": (
    request: IShowcaseRequest,
    ack: (result: ControllerResult<IShowcase>) => void,
  ) => void;
  "showcase:stop": (request: IShowcaseStop, ack: (result: ControllerResult<null>) => void) => void;
  "journal:reveal": (
    request: IJournalRevealRequest,
    ack: (result: ControllerResult<IJournalRevealed>) => void,
  ) => void;
}

export interface SocketData {
  member: IPresenceMember;
}
